#!/usr/bin/env bash
set -euo pipefail
[[ $EUID == 0 && ${1:-} =~ ^[a-f0-9]{40}$ ]] || { echo 'Falta la revisión (ejecutar con sudo).'; exit 1; }
cd /opt/smartpanel/dashboard
base="https://raw.githubusercontent.com/cameo-ai/old-celular/$1/dashboard"
files=(js/app.js css/oneui.css index.html)
for f in "${files[@]}"; do [[ -f "$f" && ! -L "$f" ]] || { echo "Sin cambios: falta $f."; exit 1; }; done
hash(){ sha256sum -- "$1" | cut -d' ' -f1; }
a=$(hash js/app.js)
new=29f62a59a19ffab3635d5e413b21c8cf4274cd4acd48912841239d08c4b86ccd
[[ "$a" == "$new" || "$a" == a7c40d3e213eb609b77156a0ed93b6eacf7f2879b0188c289e7ffe83bfdc8254 || "$a" == 92ad205f04943fdf62efb658087a35343c6fd787b078332c7f5d80b5cfaa0f3c ]] || { echo 'Sin cambios: js/app.js tiene otra versión local.'; exit 1; }
t=$(mktemp -d "$PWD/.calendario.XXXXXX")
trap 'rm -rf -- "$t"' EXIT
curl -fsSL --max-time 20 "$base/js/app.js" -o "$t/app"
curl -fsSL --max-time 20 "$base/css/oneui.css" -o "$t/style"
[[ "$(hash "$t/app")" == "$new" && "$(hash "$t/style")" == 5acb60a9891cfed828bf78274e73ef2c2e56cb7ad59f3d78ea3dd09b3438ce88 ]]
python3 - "$t" <<'PY'
from pathlib import Path
import re,sys
t=Path(sys.argv[1])
old=Path('css/oneui.css').read_bytes()
repo=(t/'style').read_bytes()
marker='/* SmartPanel: calendario con cuadrícula, próxima cita y formulario claro */'.encode()
detail='/* SmartPanel: detalle de agenda al estilo de la primera referencia */'.encode()
full='/* SmartPanel: agenda derecha de altura completa */'.encode()
assert repo.count(marker)==repo.count(detail)==repo.count(full)==1
a,b,c=repo.index(marker),repo.index(detail),repo.index(full)
assert a<b<c
for tag,block in [(marker,repo[a:b]),(detail,repo[b:c]),(full,repo[c:])]:
    if tag not in old: old+=b'\n'+block
(t/'css').write_bytes(old)
index=Path('index.html').read_bytes()
for file in (b'css/oneui.css',b'js/app.js'):
    index,n=re.subn(re.escape(file)+rb'(?:\?[^"]*)?(?=")',file+(b'?v=agenda-altura-derecha' if file.endswith(b'.css') else b'?v=agenda-detalle'),index)
    assert n==1,'Sin cambios: referencia local no reconocida.'
(t/'index').write_bytes(index)
PY
src=(app css index)
for i in 0 1 2; do
  f=${files[$i]}
  install -m "$(stat -c %a "$f")" -o "$(stat -c %u "$f")" -g "$(stat -c %g "$f")" "$t/${src[$i]}" "$t/new-$i"
done
backup=$(mktemp -d /var/backups/smartpanel-barra-calendario.XXXXXX)
cp -a --parents -- "${files[@]}" "$backup/"
rollback(){ for f in "${files[@]}"; do cp -a -- "$backup/$f" "$f"; done; echo 'Se restauró la interfaz anterior.'; }
trap rollback ERR
for i in 0 1 2; do mv -fT -- "$t/new-$i" "${files[$i]}"; done
[[ "$(hash js/app.js)" == "$new" ]]
grep -Fq 'SmartPanel: agenda derecha de altura completa' css/oneui.css
trap - ERR
echo 'LISTO-OK: agenda a altura completa'
