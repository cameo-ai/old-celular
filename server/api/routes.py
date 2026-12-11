"""Endpoints REST de solo lectura (todos bajo /api y protegidos por token)."""
from __future__ import annotations

import asyncio
from datetime import date
import json
import logging
import re
import time

from fastapi import APIRouter, Depends, HTTPException

from collectors import network_diagnostics, system, weather
from config import settings
from database.cache import Cache
from security.auth import require_token

log = logging.getLogger("smartpanel")
router = APIRouter(prefix="/api", dependencies=[Depends(require_token)])
cache = Cache(settings.db_path)
_weather_lock = asyncio.Lock()


def envelope(data, ts: float, stale: bool = False, error: str | None = None) -> dict:
    return {"ok": error is None or data is not None, "updated_at": ts, "stale": stale, "error": error, "data": data}


@router.get("/ping")
async def ping():
    return {"ok": True, "server_time": time.time(), "version": "0.1.0"}


@router.get("/weather")
async def get_weather():
    async with _weather_lock:  # evita peticiones duplicadas si varios paneles piden a la vez
        cached = cache.get("weather")
        if cached and time.time() - cached[0] < settings.weather_ttl:
            return envelope(cached[1], cached[0])
        try:
            data = await weather.fetch(settings.weather_lat, settings.weather_lon, settings.weather_place)
            ts = cache.set("weather", data)
            return envelope(data, ts)
        except Exception as exc:  # noqa: BLE001 — cualquier fallo externo -> último dato conocido
            log.warning("Open-Meteo no disponible: %s", exc)
            if cached:
                return envelope(cached[1], cached[0], stale=True, error="Open-Meteo no responde")
            return envelope(None, time.time(), error="Open-Meteo no responde y no hay datos previos")


@router.get("/system")
async def get_system():
    data = await asyncio.to_thread(system.collect, settings.services)
    data = await asyncio.to_thread(network_diagnostics.attach, data)
    ts = cache.set("system", data)
    return envelope(data, ts)

@router.get("/agenda/google")
def get_google_agenda():
    """Private read-only copy, outside all static file roots."""
    path = settings.db_path.with_name("google-calendar.json")
    try:
        with path.open("rb") as snapshot:
            raw = snapshot.read(262145)
        if len(raw) > 262144:
            raise ValueError("snapshot too large")
        doc = json.loads(raw)
        if not isinstance(doc, dict) or doc.get("version") != 1:
            raise ValueError("invalid snapshot")
        first = date.fromisoformat(doc["from"])
        stop = date.fromisoformat(doc["until"])
        captured = date.fromisoformat(doc["captured"])
        days = doc["days"]
        if not (0 < (stop - first).days <= 62) or not isinstance(days, dict) or len(days) > 62:
            raise ValueError("invalid date range")
        clean = {}
        total = 0
        for key, events in days.items():
            day = date.fromisoformat(key)
            if key != day.isoformat() or not first <= day < stop or not isinstance(events, list):
                raise ValueError("invalid event day")
            total += len(events)
            if total > 600:
                raise ValueError("too many events")
            clean[key] = []
            for event in events:
                title, at = event["title"], event.get("at")
                if not isinstance(title, str) or not title.strip() or len(title) > 300:
                    raise ValueError("invalid event title")
                if at is not None and (not isinstance(at, str) or not re.fullmatch(r"(?:[01][0-9]|2[0-3]):[0-5][0-9]", at)):
                    raise ValueError("invalid event time")
                clean[key].append({"title": title, "at": at})
    except FileNotFoundError:
        return {"configured": False, "days": {}}
    except (OSError, KeyError, TypeError, ValueError, AttributeError):
        log.warning("No se pudo leer la copia privada de Google Calendar")
        raise HTTPException(503, "Copia de Google Calendar no disponible") from None
    return {"configured": True, "from": first.isoformat(), "until": stop.isoformat(),
            "captured": captured.isoformat(), "days": clean}
