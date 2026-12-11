"""Read-only PC telemetry for SmartPanel. The write path accepts signed samples,
not panel credentials, actions, files, or shell access."""
from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
import math
import re
import time
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request

from security.auth import client_allowed, require_token

router = APIRouter(prefix="/api/pc")
KEY_FILE = Path("/etc/smartpanel/windows-telemetry.key")
MAX_BODY = 4096
MAX_SKEW = 90
FRESH_FOR = 75

_last: tuple[float, int, dict] | None = None
_lock = asyncio.Lock()

# value, min, max. Unknown and unavailable readings are never promoted to zero.
NUMBERS = {
    "cpu_pct": (0, 100), "gpu_pct": (0, 100), "cpu_c": (-30, 150),
    "gpu_c": (-30, 150), "ram_used_gib": (0, 8192), "ram_total_gib": (0.1, 8192),
    "disk_pct": (0, 100),
}
STRINGS = {"gpu_name": 72, "drive": 2}
HEALTH = {"healthy", "warning", "unhealthy"}


def _key() -> bytes:
    try:
        value = KEY_FILE.read_bytes().strip()
    except OSError:
        value = b""
    if not re.fullmatch(rb"[0-9a-f]{64}", value):
        raise HTTPException(503, "Agente Windows no habilitado")
    return value


def _clean_sample(data: dict) -> dict:
    if not isinstance(data, dict) or type(data.get("version")) is not int or data["version"] != 1:
        raise ValueError("version")
    if set(data) - ({"version", "disk_health"} | set(NUMBERS) | set(STRINGS)):
        raise ValueError("fields")
    out = {}
    for k, (lo, hi) in NUMBERS.items():
        value = data.get(k)
        if value is not None:
            if type(value) not in (int, float) or not lo <= value <= hi or not math.isfinite(value):
                raise ValueError(k)
            out[k] = value
    for k, limit in STRINGS.items():
        value = data.get(k)
        if value is not None:
            if not isinstance(value, str) or not value.strip() or len(value) > limit or not value.isprintable():
                raise ValueError(k)
            if k == "drive" and not re.fullmatch(r"[A-Z]:", value):
                raise ValueError(k)
            out[k] = value.strip()
    health = data.get("disk_health")
    if health is not None:
        if not isinstance(health, str) or health not in HEALTH:
            raise ValueError("disk health")
        out["disk_health"] = health
    if out.get("ram_used_gib", 0) > out.get("ram_total_gib", math.inf):
        raise ValueError("ram")
    if not any(k in out for k in NUMBERS) and "disk_health" not in out:
        raise ValueError("no measurement")
    return out


@router.post("/telemetry", status_code=202)
async def receive(request: Request):
    global _last
    if not client_allowed(request.client.host if request.client else None):
        raise HTTPException(403, "Origen no permitido")
    key = _key()
    stamp = request.headers.get("x-smartpanel-time", "")
    signature = request.headers.get("x-smartpanel-signature", "")
    if not re.fullmatch(r"[0-9]{1,12}", stamp) or not re.fullmatch(r"[0-9a-f]{64}", signature):
        raise HTTPException(401, "Firma no válida")
    if abs(time.time() - int(stamp)) > MAX_SKEW:
        raise HTTPException(401, "Hora del agente fuera de rango")
    body = bytearray()
    async for part in request.stream():
        if len(body) + len(part) > MAX_BODY:
            raise HTTPException(413, "Muestra demasiado grande")
        body.extend(part)
    expected = hmac.new(key, stamp.encode("ascii") + b"\n" + body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, signature):
        raise HTTPException(401, "Firma no válida")
    try:
        data = _clean_sample(json.loads(body))
    except (ValueError, TypeError, RecursionError, OverflowError):
        raise HTTPException(422, "Lecturas no válidas") from None
    async with _lock:
        if _last and int(stamp) <= _last[1]:
            raise HTTPException(409, "Muestra repetida o anterior")
        if _last and time.time() - _last[0] < 4:
            raise HTTPException(429, "Intervalo demasiado corto")
        _last = (time.time(), int(stamp), data)
    return {"ok": True}


@router.get("", dependencies=[Depends(require_token)])
async def read():
    latest = _last
    if latest is None:
        return {"ok": True, "updated_at": None, "stale": False, "data": {"state": "waiting"}}
    ts, _, values = latest
    state = "stale" if time.time() - ts > FRESH_FOR else "live"
    return {"ok": True, "updated_at": ts, "stale": state == "stale",
            "data": {"state": state, "metrics": values if state == "live" else {}}}
