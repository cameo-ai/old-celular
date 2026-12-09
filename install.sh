#!/usr/bin/env bash
# Instala SmartPanel Server en la Orange Pi (Debian/Ubuntu, ARM64 o x86_64).
# Uso:  sudo ./install.sh [--lat 40.4168 --lon -3.7038 --place "Madrid, España"] [--port 8765]
# No modifica Nginx, Docker, UFW ni ningún otro servicio existente.
set -euo pipefail

PREFIX=/opt/smartpanel
CONF_DIR=/etc/smartpanel
CONF=$CONF_DIR/smartpanel.env
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LAT="" LON="" PLACE="" PORT=""

while [ $# -gt 0 ]; do
  case "$1" in
    --lat) LAT="$2"; shift 2 ;;
    --lon) LON="$2"; shift 2 ;;
    --place) PLACE="$2"; shift 2 ;;
    --port) PORT="$2"; shift 2 ;;
    -h|--help) sed -n '2,5p' "$0"; exit 0 ;;
    *) echo "Opción desconocida: $1"; exit 1 ;;
  esac
done

[ "$(id -u)" -eq 0 ] || { echo "Ejecuta con sudo: sudo ./install.sh"; exit 1; }

echo "==> Comprobando dependencias"
need=()
command -v python3 >/dev/null || need+=(python3)
python3 -c "import venv" 2>/dev/null || need+=(python3-venv)
command -v openssl >/dev/null || need+=(openssl)
if [ ${#need[@]} -gt 0 ]; then
  apt-get update -qq && apt-get install -y -qq "${need[@]}"
fi
PYV=$(python3 -c 'import sys;print("%d%02d"%sys.version_info[:2])')
[ "$PYV" -ge 309 ] || { echo "Se necesita Python 3.9 o superior"; exit 1; }

echo "==> Usuario de servicio sin privilegios"
id smartpanel >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin smartpanel

echo "==> Copiando archivos a $PREFIX"
mkdir -p "$PREFIX"
for d in server dashboard assets; do
  rm -rf "${PREFIX:?}/$d"
  cp -r "$SRC/$d" "$PREFIX/$d"
done
rm -rf "$PREFIX/server/tests"
chown -R root:root "$PREFIX"
chmod -R a+rX "$PREFIX"

echo "==> Entorno Python"
[ -d "$PREFIX/venv" ] || python3 -m venv "$PREFIX/venv"
"$PREFIX/venv/bin/pip" install -q --upgrade pip
"$PREFIX/venv/bin/pip" install -q -r "$PREFIX/server/requirements.txt"

echo "==> Configuración"
mkdir -p "$CONF_DIR"
if [ ! -f "$CONF" ]; then
  cp "$SRC/config/smartpanel.env.example" "$CONF"
  sed -i "s/^SMARTPANEL_TOKEN=.*/SMARTPANEL_TOKEN=$(openssl rand -hex 16)/" "$CONF"
  NEW_CONF=1
else
  NEW_CONF=0
  echo "    Se conserva la configuración existente en $CONF"
fi
[ -n "$LAT" ]   && sed -i "s|^SMARTPANEL_WEATHER_LAT=.*|SMARTPANEL_WEATHER_LAT=$LAT|" "$CONF"
[ -n "$LON" ]   && sed -i "s|^SMARTPANEL_WEATHER_LON=.*|SMARTPANEL_WEATHER_LON=$LON|" "$CONF"
[ -n "$PLACE" ] && sed -i "s|^SMARTPANEL_WEATHER_PLACE=.*|SMARTPANEL_WEATHER_PLACE=$PLACE|" "$CONF"
[ -n "$PORT" ]  && sed -i "s|^SMARTPANEL_PORT=.*|SMARTPANEL_PORT=$PORT|" "$CONF"
chown root:smartpanel "$CONF"
chmod 640 "$CONF"

echo "==> Servicio systemd"
cp "$SRC/config/smartpanel.service" /etc/systemd/system/smartpanel.service
systemctl daemon-reload
systemctl enable --now smartpanel >/dev/null
sleep 2
systemctl restart smartpanel

PORT_NOW=$(grep '^SMARTPANEL_PORT=' "$CONF" | cut -d= -f2)
TOKEN=$(grep '^SMARTPANEL_TOKEN=' "$CONF" | cut -d= -f2)
sleep 2
if curl -fsS -H "Authorization: Bearer $TOKEN" "http://127.0.0.1:$PORT_NOW/api/ping" >/dev/null 2>&1; then
  STATE="en marcha"
else
  STATE="NO responde (revisa: journalctl -u smartpanel -n 50)"
fi

LAN_IPS=$(hostname -I 2>/dev/null | tr ' ' '\n' | grep -E '^[0-9]+\.' | grep -v '^100\.' | tr '\n' ' ')
TS_IP=$(command -v tailscale >/dev/null && tailscale ip -4 2>/dev/null | head -1 || true)

cat <<MSG

==============================================================
 SmartPanel Server: $STATE
--------------------------------------------------------------
 Dirección para el teléfono (red local):  ${LAN_IPS:-?}  puerto $PORT_NOW
 Dirección por Tailscale:                 ${TS_IP:-no disponible}
 Código de acceso:                        $TOKEN
--------------------------------------------------------------
 Probar en un navegador de la red local:
   http://${LAN_IPS%% *}:$PORT_NOW/?token=$TOKEN
 Configuración:  $CONF   (tras editar: sudo systemctl restart smartpanel)
MSG
if command -v ufw >/dev/null && ufw status 2>/dev/null | grep -q "Status: active"; then
  cat <<MSG
 UFW está activo. Este instalador no cambia el cortafuegos. Para permitir
 el acceso desde la red local, si lo deseas:
   sudo ufw allow from 192.168.0.0/16 to any port $PORT_NOW proto tcp comment SmartPanel
   sudo ufw allow in on tailscale0 to any port $PORT_NOW proto tcp comment SmartPanel
MSG
fi
echo "=============================================================="
[ "$NEW_CONF" = 1 ] && echo " Recuerda ajustar tu ubicación en $CONF (SMARTPANEL_WEATHER_*)."
exit 0
