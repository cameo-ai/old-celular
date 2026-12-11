#!/usr/bin/env bash
# Actualización acotada de SmartPanel. No toca la red, el APK, ni otros servicios.
set -euo pipefail
if [[ ${EUID} != 0 || ! ${1:-} =~ ^[a-f0-9]{40}$ ]]; then
  echo 'Usa: sudo bash install-systemcheck.sh <revisión de SmartPanel>' >&2; exit 1
fi
cd /opt/smartpanel
systemctl is-active --quiet smartpanel || { echo 'SmartPanel no está activo; no se hicieron cambios.' >&2; exit 1; }
url="https://raw.githubusercontent.com/cameo-ai/old-celular/$1"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
files=(server/api/pc.py dashboard/screens/systemcheck.js dashboard/screens/pending.js dashboard/js/app.js dashboard/index.html)
all=("${files[@]}" server/main.py)
for f in "${files[@]}"; do
  mkdir -p "$tmp/$(dirname "$f")"
  curl -fsSL --max-time 90 --retry 2 "$url/$f" -o "$tmp/$f"
done
python3 - "$tmp/server/main.py" <<'PY'
from pathlib import Path
import re
import sys
old = Path("server/main.py").read_text()
imp = "from api.pc import router as pc_router"
incl = "app.include_router(pc_router)"
for code, anchor in [(imp, "from api.routes import router"), (incl, "app.include_router(router)")]:
    if code not in old.splitlines():
        if old.splitlines().count(anchor) != 1:
            raise SystemExit("El arranque local no coincide; se detuvo sin modificar archivos.")
        old = re.sub(r"^"+re.escape(anchor)+r"$", lambda _: anchor+"\n"+code, old, flags=re.M)
compile(old, "server/main.py", "exec")
Path(sys.argv[1]).write_text(old)
PY
python3 -m py_compile "$tmp/server/api/pc.py"
port=$(sed -nE 's/^SMARTPANEL_PORT=["\x27]?([0-9]+)["\x27]?[[:space:]]*$/\1/p' /etc/smartpanel/smartpanel.env | tail -1)
port=${port:-8765}
[[ "$port" =~ ^[0-9]+$ && "$port" -le 65535 && "$port" -gt 0 ]]
secret=/etc/smartpanel/windows-telemetry.key
if [[ -e "$secret" ]]; then
  grep -Eq '^[a-f0-9]{64}$' "$secret" || { echo 'La clave local existente no tiene el formato esperado.' >&2; exit 1; }
else
  (umask 077; openssl rand -hex 32 > "$tmp/key")
fi
backup=$(mktemp -d /var/backups/smartpanel-mi-pc.XXXXXX)
for f in "${all[@]}"; do if [[ -e "$f" ]]; then cp -a --parents "$f" "$backup/"; fi; done
new_key=no
rollback() {
  local f
  for f in "${all[@]}"; do
    if [[ -e "$backup/$f" ]]; then cp -a "$backup/$f" "$f"; else rm -f "$f"; fi
  done
  if [[ "$new_key" == yes ]]; then rm -f "$secret"; fi
  systemctl restart smartpanel
}
for f in "${all[@]}"; do
  if ! install -m644 "$tmp/$f" "$f"; then rollback; exit 1; fi
done
if [[ -f "$tmp/key" ]]; then
  new_key=yes
  if ! install -m640 -o root -g smartpanel "$tmp/key" "$secret"; then rollback; exit 1; fi
fi
if ! systemctl restart smartpanel; then rollback; exit 1; fi
ready=no
for i in {1..15}; do
  http=$(curl -s --max-time 2 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/api/pc" || true)
  if [[ "$http" == 401 ]]; then ready=yes; break; fi
  sleep 1
done
if [[ "$ready" != yes ]]; then
  rollback; echo 'No respondió la nueva ruta protegida. Se restauró la versión previa.' >&2; exit 1
fi
printf 'LISTO-OK: Mi PC Windows listo para enlazar\n'
printf 'Puerto: %s. IPv4 locales de la Orange Pi:\n' "$port"
hostname -I || true
printf 'Para ver la clave exclusiva del agente, aquí mismo: sudo cat %s\n' "$secret"
printf 'No compartas la clave en el chat. Pégala solo en el agente del PC.\n'
