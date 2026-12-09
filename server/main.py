"""SmartPanel Server — API de monitorización + servidor de las interfaces.

Arranque manual:
    cd server && SMARTPANEL_TOKEN=xxxx uvicorn main:app --host 0.0.0.0 --port 8765
"""
from __future__ import annotations

import logging

from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from api.routes import router
from config import settings
from security.auth import client_allowed

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

app = FastAPI(title="SmartPanel Server", version="0.1.0", docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(router)


@app.middleware("http")
async def restrict_origin(request, call_next):
    # Las interfaces tampoco se sirven fuera de la red local / Tailscale.
    host = request.client.host if request.client else None
    if not client_allowed(host):
        return JSONResponse({"detail": "Origen no permitido"}, status_code=403)
    response = await call_next(request)
    # El HTML/JS se actualiza desde el servidor sin reinstalar el APK: no cachear de más.
    if request.url.path.startswith("/api"):
        response.headers["Cache-Control"] = "no-store"  # los datos nunca se sirven desde caché HTTP
    else:
        response.headers["Cache-Control"] = "no-cache"  # el HTML/JS se revalida en cada carga
    return response


@app.get("/health")
async def health():
    return {"ok": True}


@app.get("/")
async def index():
    return FileResponse(settings.dashboard_dir / "index.html")


PHOTO_DIR = settings.dashboard_dir.parent / "photos"
PHOTO_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif"}

@app.get("/photos-list")
def photos_list():
    if not PHOTO_DIR.is_dir():
        return {"photos": []}
    return {"photos": [p.name for p in sorted(PHOTO_DIR.iterdir()) if p.is_file() and not p.is_symlink() and p.suffix.lower() in PHOTO_EXT][:2000]}

@app.get("/photo/{name}")
def photo(name: str):
    p = PHOTO_DIR / name
    if p.parent != PHOTO_DIR or p.is_symlink() or not p.is_file() or p.suffix.lower() not in PHOTO_EXT:
        return JSONResponse({"detail": "Not found"}, status_code=404)
    return FileResponse(p)

app.mount("/assets", StaticFiles(directory=settings.dashboard_dir.parent / "assets"), name="assets")
app.mount("/", StaticFiles(directory=settings.dashboard_dir), name="dashboard")
