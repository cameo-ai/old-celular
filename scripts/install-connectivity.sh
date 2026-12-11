#!/usr/bin/env bash
set -euo pipefail
[[ $EUID == 0 && ${1:-} =~ ^[a-f0-9]{40}$ ]] || { echo 'Falta la revisión (ejecutar con sudo).'; exit 1; }
cd /opt/smartpanel/dashboard
base="https://raw.githubusercontent.com/cameo-ai/old-celular/$1/dashboard"
files=(js/app.js screens/pending.js)
old=(8f7ae880719eb9c132b90f3f5bd7fe2bab69673b9f8bca0d04d594994475b078 f9679052aea1dbff1f5be4dcb0a6b76db1c9c81d024d13a7709e043b6da73c91)
new=(5780f64bf5f6af77241f0984e6b76a91dd6f90722096180921a317381e46d0cd 25661defbc3021741c441832dc0fb1442dd8e50a9917ba1b3aff8c97dd96ff6e)
hash(){ sha256sum -- "$1" | cut -d' ' -f1; }
t=$(mktemp -d "$PWD/.conectividad.XXXXXX")
trap 'rm -rf -- "$t"' EXIT
for i in 0 1; do
  f=${files[$i]}
  [[ -f "$f" && ! -L "$f" ]] || { echo "Sin cambios: falta $f."; exit 1; }
  current=$(hash "$f")
  [[ "$current" == "${old[$i]}" || "$current" == "${new[$i]}" ]] || { echo "Sin cambios: $f tiene una versión local distinta."; exit 1; }
  curl -fsSL --max-time 25 "$base/$f" -o "$t/raw-$i"
  [[ "$(hash "$t/raw-$i")" == "${new[$i]}" ]] || { echo "Sin cambios: descarga inválida ($f)."; exit 1; }
  install -m "$(stat -c %a "$f")" -o "$(stat -c %u "$f")" -g "$(stat -c %g "$f")" "$t/raw-$i" "$t/new-$i"
done
[[ -f index.html && ! -L index.html ]]
python3 - "$t/index" <<'PY'
from pathlib import Path
import re, sys
s=Path("index.html").read_bytes()
for p in (b"js/app.js",b"screens/pending.js"):
    s,n=re.subn(rb'(?<=src=")'+re.escape(p)+rb'(?:\?[^"]*)?(?=")',p+b'?v=conectividad',s)
    assert n==1, "Sin cambios: enlace no reconocido."
Path(sys.argv[1]).write_bytes(s)
PY
install -m "$(stat -c %a index.html)" -o "$(stat -c %u index.html)" -g "$(stat -c %g index.html)" "$t/index" "$t/new-index"
b=$(mktemp -d /var/backups/smartpanel-conectividad.XXXXXX)
cp -a --parents -- "${files[@]}" index.html "$b/"
rollback(){ for f in "${files[@]}" index.html; do cp -a -- "$b/$f" "$f"; done; echo 'Se restauró la interfaz anterior.'; }
trap rollback ERR
mv -fT -- "$t/new-0" js/app.js
mv -fT -- "$t/new-1" screens/pending.js
mv -fT -- "$t/new-index" index.html
for i in 0 1; do [[ "$(hash "${files[$i]}")" == "${new[$i]}" ]]; done
trap - ERR
echo 'LISTO-OK: pantalla de Conectividad actualizada'
