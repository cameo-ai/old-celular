"""Configuración de SmartPanel Server.

Todo se lee de variables de entorno (normalmente desde /etc/smartpanel/smartpanel.env,
cargado por systemd). Ver config/smartpanel.env.example.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
REPO_DIR = BASE_DIR.parent


def _list(name: str, default: str = "") -> list[str]:
    raw = os.getenv(name, default)
    return [x.strip() for x in raw.split(",") if x.strip()]


@dataclass(frozen=True)
class Settings:
    # Seguridad
    token: str = os.getenv("SMARTPANEL_TOKEN", "")
    # Redes desde las que se acepta la API (red local + Tailscale por defecto)
    allowed_networks: list[str] = field(
        default_factory=lambda: _list(
            "SMARTPANEL_ALLOWED_NETWORKS",
            "127.0.0.0/8,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,100.64.0.0/10,::1/128,fd7a:115c:a1e0::/48",
        )
    )

    # Servidor
    host: str = os.getenv("SMARTPANEL_HOST", "0.0.0.0")
    port: int = int(os.getenv("SMARTPANEL_PORT", "8765"))
    dashboard_dir: Path = Path(os.getenv("SMARTPANEL_DASHBOARD_DIR", str(REPO_DIR / "dashboard")))
    db_path: Path = Path(os.getenv("SMARTPANEL_DB", str(REPO_DIR / "data" / "smartpanel.db")))

    # Meteorología (Open-Meteo, sin clave)
    weather_lat: float = float(os.getenv("SMARTPANEL_WEATHER_LAT", "40.4168"))
    weather_lon: float = float(os.getenv("SMARTPANEL_WEATHER_LON", "-3.7038"))
    weather_place: str = os.getenv("SMARTPANEL_WEATHER_PLACE", "Madrid, España")
    weather_ttl: int = int(os.getenv("SMARTPANEL_WEATHER_TTL", "600"))  # segundos

    # Orange Pi: servicios systemd a vigilar (solo lectura: systemctl is-active)
    services: list[str] = field(
        default_factory=lambda: _list("SMARTPANEL_SERVICES", "nginx,docker,tailscaled,smartpanel")
    )


settings = Settings()
