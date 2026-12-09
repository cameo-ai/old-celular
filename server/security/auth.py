"""Autenticación por token y restricción a red local / Tailscale."""
from __future__ import annotations

import hmac
import ipaddress

from fastapi import HTTPException, Request, status

from config import settings

_NETWORKS = [ipaddress.ip_network(n, strict=False) for n in settings.allowed_networks]


def client_allowed(host: str | None) -> bool:
    if not host:
        return False
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        return False
    return any(ip in net for net in _NETWORKS)


def require_token(request: Request) -> None:
    """Dependencia FastAPI: exige red permitida y token válido."""
    host = request.client.host if request.client else None
    if not client_allowed(host):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Origen no permitido")

    if not settings.token:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Servidor sin token configurado")

    supplied = ""
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        supplied = auth[7:].strip()
    if not supplied:
        supplied = request.headers.get("x-smartpanel-token", "")

    if not supplied or not hmac.compare_digest(supplied, settings.token):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Token no válido")
