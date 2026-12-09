"""Colector meteorológico basado en Open-Meteo (gratuito, sin clave de API).

Devuelve un JSON ya normalizado para la pantalla WeatherPanel, de modo que el teléfono
no tenga que hacer cálculos.
"""
from __future__ import annotations

import json
import os
from datetime import datetime
from typing import Any

import httpx

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
AIR_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"

CURRENT_VARS = [
    "temperature_2m", "relative_humidity_2m", "apparent_temperature", "is_day",
    "precipitation", "weather_code", "pressure_msl", "wind_speed_10m",
    "wind_direction_10m", "wind_gusts_10m",
]
HOURLY_VARS = [
    "temperature_2m", "weather_code", "precipitation_probability", "is_day",
    "uv_index", "visibility", "dew_point_2m", "pressure_msl",
]
DAILY_VARS = [
    "weather_code", "temperature_2m_max", "temperature_2m_min",
    "precipitation_probability_max", "uv_index_max", "sunrise", "sunset",
]

WMO_ES = {
    0: "Despejado", 1: "Mayormente despejado", 2: "Parcialmente nublado", 3: "Nublado",
    45: "Niebla", 48: "Niebla con escarcha",
    51: "Llovizna débil", 53: "Llovizna", 55: "Llovizna intensa",
    56: "Llovizna helada", 57: "Llovizna helada intensa",
    61: "Lluvia ligera", 63: "Lluvia", 65: "Lluvia intensa",
    66: "Lluvia helada", 67: "Lluvia helada intensa",
    71: "Nieve débil", 73: "Nieve", 75: "Nieve intensa", 77: "Granizo fino",
    80: "Chubascos débiles", 81: "Chubascos", 82: "Chubascos fuertes",
    85: "Chubascos de nieve", 86: "Chubascos de nieve fuertes",
    95: "Tormenta", 96: "Tormenta con granizo", 99: "Tormenta con granizo fuerte",
}

DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]
DIRS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"]


def describe(code: int | None) -> str:
    return WMO_ES.get(int(code), "—") if code is not None else "—"


def compass(deg: float | None) -> str:
    if deg is None:
        return ""
    return DIRS[int((deg % 360) / 45 + 0.5) % 8]


def aqi_label(v: float | None) -> str:
    # Escala European AQI
    if v is None:
        return ""
    for limit, label in ((20, "Buena"), (40, "Aceptable"), (60, "Moderada"), (80, "Mala"), (100, "Muy mala")):
        if v <= limit:
            return label
    return "Extremadamente mala"


def uv_label(v: float | None) -> str:
    if v is None:
        return ""
    for limit, label in ((2, "Bajo"), (5, "Moderado"), (7, "Alto"), (10, "Muy alto")):
        if v < limit + 1:
            return label
    return "Extremo"


def _nearest_hour_index(times: list[str], now_iso: str) -> int:
    key = now_iso[:13]  # 'YYYY-MM-DDTHH'
    for i, t in enumerate(times):
        if t[:13] == key:
            return i
    return 0


def summarize(fc: dict[str, Any], air: dict[str, Any] | None, place: str) -> dict[str, Any]:
    cur = fc["current"]
    hourly = fc["hourly"]
    daily = fc["daily"]
    idx = _nearest_hour_index(hourly["time"], cur["time"])

    def h(name: str, i: int):
        arr = hourly.get(name) or []
        return arr[i] if i < len(arr) else None

    hours = []
    for i in range(idx, min(idx + 48, len(hourly["time"]))):
        hours.append({
            "time": hourly["time"][i][11:16],
            "date": hourly["time"][i][:10],
            "temp": h("temperature_2m", i),
            "code": h("weather_code", i),
            "pop": h("precipitation_probability", i),
            "is_day": h("is_day", i),
        })

    days = []
    today_iso = cur["time"][:10]
    for i in range(len(daily["time"])):
        if daily["time"][i] < today_iso:  # past_days=1 añade el día de ayer
            continue
        d = datetime.fromisoformat(daily["time"][i])
        days.append({
            "date": daily["time"][i],
            "weekday": DIAS[d.weekday()],
            "code": daily["weather_code"][i],
            "desc": describe(daily["weather_code"][i]),
            "max": daily["temperature_2m_max"][i],
            "min": daily["temperature_2m_min"][i],
            "pop": (daily.get("precipitation_probability_max") or [None])[i],
            "uv_max": (daily.get("uv_index_max") or [None])[i],
            "sunrise": (daily.get("sunrise") or [""])[i][11:16],
            "sunset": (daily.get("sunset") or [""])[i][11:16],
        })

    # Tendencia de presión: compara con 3 h antes
    p_now, p_prev = h("pressure_msl", idx), h("pressure_msl", max(idx - 3, 0))
    trend = 0
    if p_now is not None and p_prev is not None:
        trend = 1 if p_now - p_prev > 0.5 else (-1 if p_prev - p_now > 0.5 else 0)

    aqi = None
    if air and air.get("current"):
        aqi = air["current"].get("european_aqi")

    uv = h("uv_index", idx)
    today = days[0] if days else {}
    return {
        "place": place,
        "latitude": fc.get("latitude"),
        "longitude": fc.get("longitude"),
        "timezone": fc.get("timezone"),
        "observed_at": cur["time"],
        "current": {
            "temp": cur.get("temperature_2m"),
            "feels_like": cur.get("apparent_temperature"),
            "code": cur.get("weather_code"),
            "desc": describe(cur.get("weather_code")),
            "is_day": cur.get("is_day"),
            "humidity": cur.get("relative_humidity_2m"),
            "dew_point": h("dew_point_2m", idx),
            "wind_speed": cur.get("wind_speed_10m"),
            "wind_gusts": cur.get("wind_gusts_10m"),
            "wind_dir_deg": cur.get("wind_direction_10m"),
            "wind_dir": compass(cur.get("wind_direction_10m")),
            "pressure": cur.get("pressure_msl"),
            "pressure_trend": trend,
            "precipitation": cur.get("precipitation"),
            "precip_prob": h("precipitation_probability", idx),
            "uv": uv,
            "uv_label": uv_label(uv),
            "visibility_km": round(h("visibility", idx) / 1000, 1) if h("visibility", idx) is not None else None,
            "aqi": aqi,
            "aqi_label": aqi_label(aqi),
            "max": today.get("max"),
            "min": today.get("min"),
        },
        "summary": build_summary(hours),
        "hourly": hours,
        "daily": days[1:8],
        "today": today,
        "attribution": "Datos meteorológicos: Open-Meteo.com (CC BY 4.0)",
    }


def build_summary(hours: list[dict[str, Any]]) -> str:
    """Frase corta para la barra lateral, deducida del pronóstico de las próximas horas."""
    if not hours:
        return ""
    rainy = [x for x in hours[:8] if (x.get("pop") or 0) >= 50]
    if not rainy:
        return "Sin lluvia prevista en las próximas horas."
    if rainy[0] is hours[0] and len(rainy) < 8:
        last = rainy[-1]["time"]
        return f"Probabilidad de lluvia alta hasta las {last} aprox., mejorando después."
    return f"Posibles precipitaciones a partir de las {rainy[0]['time']}."


async def fetch(lat: float, lon: float, place: str) -> dict[str, Any]:
    fixture = os.getenv("SMARTPANEL_WEATHER_FIXTURE")
    if fixture:  # solo para pruebas sin Internet
        with open(fixture, encoding="utf-8") as fh:
            raw = json.load(fh)
        return summarize(raw["forecast"], raw.get("air"), place)
    params = {
        "latitude": lat,
        "longitude": lon,
        "current": ",".join(CURRENT_VARS),
        "hourly": ",".join(HOURLY_VARS),
        "daily": ",".join(DAILY_VARS),
        "timezone": "auto",
        "forecast_days": 8,
        "past_days": 1,  # para la tendencia de presión a primera hora
        "wind_speed_unit": "kmh",
    }
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.get(FORECAST_URL, params=params)
        r.raise_for_status()
        fc = r.json()
        air = None
        try:
            ra = await client.get(AIR_URL, params={"latitude": lat, "longitude": lon, "current": "european_aqi"})
            if ra.status_code == 200:
                air = ra.json()
        except httpx.HTTPError:
            pass  # la calidad del aire es opcional
    return summarize(fc, air, place)
