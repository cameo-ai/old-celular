#!/usr/bin/env python3
"""Link a dedicated Nextcloud account and import display copies to SmartPanel."""
import base64
from contextlib import closing
import grp
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path, PurePosixPath
import re
import sys
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.parse import quote, unquote, urlencode, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from xml.etree import ElementTree as ET

from PIL import Image, ImageOps

PHOTOS = Path("/opt/smartpanel/photos")
CFG = Path("/root/.config/smartpanel-nextcloud/album.json")
ALBUM = "Fotos SmartPanel"
USER = "smartpanel"
DAV = "{DAV:}"
OC = "{http://owncloud.org/ns}"
MIMES = {"JPEG", "PNG", "WEBP", "GIF"}
EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_FILE = 25 * 1024 * 1024


class Problem(Exception):
    pass


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


OPENER = build_opener(NoRedirect())


def https(url):
    p = urlsplit(url)
    if p.scheme != "https" or not p.hostname or p.username or p.password or p.fragment or p.query:
        raise Problem("Usa la dirección HTTPS de tu Nextcloud, sin parámetros.")
    return p


def server_base(url):
    raw = urlsplit(url.strip())
    # Se puede pegar la dirección visible de Archivos, no hace falta buscar WebDAV.
    path = re.split(r"/(?:index\.php(?:/|$)|apps/|login(?:/|$))", raw.path, maxsplit=1)[0]
    if raw.scheme != "https" or not raw.hostname or raw.username or raw.password:
        raise Problem("La dirección de Nextcloud debe empezar con https://.")
    return urlunsplit((raw.scheme, raw.netloc, path.rstrip("/"), "", ""))


def same_server(url, base):
    a, b = https(url), https(base)
    if (a.hostname, a.port or 443) != (b.hostname, b.port or 443):
        raise Problem("Nextcloud devolvió una dirección distinta. No se enviaron credenciales a ese sitio.")
    return url


def request(url, *, method="GET", data=None, headers=None, limit=1024 * 1024, expected=200):
    headers = {"User-Agent": "SmartPanel Orange Pi", "Accept-Language": "es", **(headers or {})}
    with OPENER.open(Request(url, data=data, headers=headers, method=method), timeout=20) as res:
        if res.status != expected:
            raise Problem(f"Respuesta inesperada de Nextcloud: HTTP {res.status}.")
        body = res.read(limit + 1)
        if len(body) > limit:
            raise Problem("Respuesta demasiado grande.")
        return body


def guard_gallery():
    cfg = Path("/etc/smartpanel/smartpanel.env")
    match = re.search(r"^SMARTPANEL_PORT\s*=\s*[\"']?(\d+)", cfg.read_text(), re.M) if cfg.exists() else None
    port = int(match.group(1)) if match else 8765
    for route in ("photos-list", "photo/comprobacion.jpg"):
        try:
            request(f"http://127.0.0.1:{port}/{route}", limit=4096)
        except HTTPError as err:
            with closing(err):
                if err.code == 401 and "no-store" in err.headers.get("Cache-Control", ""):
                    continue
        raise Problem("La galería sin código no está bloqueada. No se importó ninguna foto.")


def link(base):
    data = json.loads(request(base + "/index.php/login/v2", method="POST", data=b""))
    login = same_server(data["login"], base)
    endpoint = same_server(data["poll"]["endpoint"], base)
    body = urlencode({"token": data["poll"]["token"]}).encode()
    print("Abre este enlace en la ventana de incógnito donde usas smartpanel:", flush=True)
    print(login, flush=True)
    print("En Nextcloud, pulsa Conectar/Conceder acceso. Deja Tabby abierto.", flush=True)
    until = time.monotonic() + 300
    while time.monotonic() < until:
        try:
            info = json.loads(request(endpoint, method="POST", data=body))
        except HTTPError as err:
            with closing(err):
                if err.code != 404:
                    raise
            time.sleep(3)
            continue
        if info["loginName"] != USER:
            raise Problem("Se autorizó otra cuenta. Usa solo smartpanel y revoca el acceso de la otra cuenta en Seguridad.")
        server = server_base(info["server"])
        same_server(server, base)
        secret = info["appPassword"]
        if not isinstance(secret, str) or not secret or len(secret) > 4096:
            raise Problem("Nextcloud no entregó una contraseña válida para la aplicación.")
        return {"server": server, "appPassword": secret}
    raise Problem("Pasaron 5 minutos sin aprobación. Vuelve a ejecutar el comando.")


def atomic(directory, filename, write, mode=0o600, gid=None):
    fd, temp = tempfile.mkstemp(dir=directory, prefix=".smartpanel-")
    try:
        with os.fdopen(fd, "wb") as f:
            if gid is not None:
                os.fchown(f.fileno(), 0, gid)
            os.fchmod(f.fileno(), mode)
            write(f)
        os.replace(temp, directory / filename)
    finally:
        Path(temp).unlink(missing_ok=True)


def album_listing(url, auth):
    body = ('<d:propfind xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns"><d:prop>'
            '<d:resourcetype/><d:getcontentlength/><oc:permissions/>'
            '</d:prop></d:propfind>').encode()
    blob = request(url, method="PROPFIND", data=body, headers={
        "Authorization": auth, "Depth": "1", "Content-Type": "application/xml",
    }, expected=207, limit=4 * 1024 * 1024)
    listing = ET.fromstring(blob)
    if listing.tag != DAV + "multistatus":
        raise Problem("Nextcloud no entregó una lista WebDAV válida.")
    prefix = unquote(urlsplit(url).path).rstrip("/") + "/"
    confirmed = False
    photos = []
    for entry in listing.findall(DAV + "response"):
        path = unquote(urlsplit(entry.findtext(DAV + "href", "")).path)
        if not path.startswith(prefix) and path + "/" != prefix:
            continue
        props = next((item.find(DAV + "prop") for item in entry.findall(DAV + "propstat")
                      if re.search(r"\s200\s", item.findtext(DAV + "status", ""))), None)
        if props is None:
            continue
        if path.rstrip("/") == prefix.rstrip("/"):
            perm = props.findtext(OC + "permissions", "")
            if not ("G" in perm and not set(perm) & set("RCK")):
                raise Problem("La carpeta no figura como solo lectura. Revisa el permiso de smartpanel en Nextcloud.")
            confirmed = True
            continue
        name = path[len(prefix):]
        if not name or "/" in name or PurePosixPath(name).suffix.lower() not in EXTS:
            continue
        perm = props.findtext(OC + "permissions", "")
        if "G" not in perm or set(perm) & set("RDNVWCK"):
            raise Problem("Una foto todavía permite cambios. Revisa el permiso Solo lectura de la carpeta.")
        size = props.findtext(DAV + "getcontentlength", "")
        if size.isdigit() and 0 < int(size) <= MAX_FILE:
            photos.append(name)
    if not confirmed:
        raise Problem("No se pudo verificar el permiso de la carpeta.")
    return sorted(set(photos), key=str.casefold)[:100]


def copy_album(conf):
    base = server_base(conf["server"])
    url = base + "/remote.php/dav/files/" + USER + "/" + quote(ALBUM, safe="") + "/"
    auth = "Basic " + base64.b64encode((USER + ":" + conf["appPassword"]).encode()).decode()
    album = album_listing(url, auth)
    if not album:
        raise Problem("La carpeta no tiene JPG, PNG, WebP o GIF compatibles de hasta 25 MB.")
    gid = grp.getgrnam("smartpanel").gr_gid
    if PHOTOS.is_symlink() or (PHOTOS.exists() and not PHOTOS.is_dir()):
        raise Problem("La carpeta local de fotos no es un directorio normal.")
    if not PHOTOS.exists():
        PHOTOS.mkdir(mode=0o750)
        os.chown(PHOTOS, 0, gid)
    Image.MAX_IMAGE_PIXELS = 25_000_000
    count = failed = 0
    for name in album:
        try:
            blob = request(url + quote(name, safe=""), headers={"Authorization": auth}, limit=MAX_FILE)
            with Image.open(BytesIO(blob), formats=tuple(MIMES)) as src:
                if src.width * src.height > Image.MAX_IMAGE_PIXELS:
                    raise ValueError("imagen demasiado grande")
                im = ImageOps.exif_transpose(src)
                im.thumbnail((1920, 1080), Image.Resampling.LANCZOS)
                fresh = Image.new("RGB", im.size, "white")
                if im.mode in ("RGBA", "LA") or "transparency" in im.info:
                    rgba = im.convert("RGBA")
                    fresh.paste(rgba, mask=rgba.getchannel("A"))
                else:
                    fresh.paste(im.convert("RGB"))
                filename = "nc-" + sha256((base + "/" + name).encode()).hexdigest()[:32] + ".jpg"
                atomic(PHOTOS, filename, lambda f: fresh.save(f, "JPEG", quality=86), mode=0o640, gid=gid)
            count += 1
        except (Image.DecompressionBombError, HTTPError, URLError, OSError, ValueError, Problem):
            failed += 1
    if not count:
        raise Problem("No se pudo preparar ninguna foto compatible.")
    return count, failed


def main():
    os.umask(0o077)
    if os.geteuid() != 0:
        raise Problem("Ejecuta el comando con sudo.")
    guard_gallery()
    if "--actualizar" in sys.argv:
        if not CFG.is_file():
            raise Problem("Todavía no hay una conexión guardada.")
        conf = json.loads(CFG.read_text())
    else:
        print("Pega la dirección que ves al abrir Nextcloud: ", end="", flush=True)
        with open("/dev/tty") as tty:
            base = server_base(tty.readline())
        conf = link(base)
    count, failed = copy_album(conf)
    CFG.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
    CFG.parent.chmod(0o700)
    atomic(CFG.parent, CFG.name, lambda f: f.write(json.dumps(conf).encode()))
    extra = f" · {failed} omitidas" if failed else ""
    print(f"LISTO-OK: {count} fotos listas{extra}. En SmartPanel abre Fotografías y pulsa Actualizar.")


if __name__ == "__main__":
    try:
        main()
    except HTTPError as err:
        sys.exit(f"Error HTTP {err.code}. Verifica que la carpeta esté compartida y que uses smartpanel.")
    except (URLError, OSError, ET.ParseError, KeyError, ValueError, Problem) as err:
        sys.exit(f"No se completó la conexión: {err}")
