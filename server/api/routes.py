"""Endpoints REST de solo lectura (todos bajo /api y protegidos por token)."""
from __future__ import annotations

import asyncio
import logging
import time

from fastapi import APIRouter, Depends

from collectors import system, weather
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
    ts = cache.set("system", data)
    return envelope(data, ts)
