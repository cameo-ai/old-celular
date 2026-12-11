#!/usr/bin/env bash
set -euo pipefail
[[ $EUID == 0 && ${1:-} =~ ^[a-f0-9]{40}$ ]] || { echo 'Falta la revisión (ejecutar con sudo).'; exit 1; }
cd /opt/smartpanel/dashboard
base="https://raw.githubusercontent.com/cameo-ai/old-celular/$1/dashboard"
files=(js/app.js css/oneui.css index.html)
for f in "${files[@]}"; do [[ -f "$f" && ! -L "$f" ]] || { echo "Sin cambios: falta $f."; exit 1; }; done
hash(){ sha256sum -- "$1" | cut -d' ' -f1; }
a=$(hash js/app.js)
new=ac0c70592facb3faafcca68e4fbf137d94dd6df97a043f5a36eda13aee1f1dd2
[[ "$a" == "$new" || "$a" == 5780f64bf5f6af77241f0984e6b76a91dd6f90722096180921a317381e46d0cd ]] || { echo 'Sin cambios: js/app.js tiene otra versión local.'; exit 1; }
t=$(mktemp -d "$PWD/.calendario.XXXXXX")
trap 'rm -rf -- "$t"' EXIT
curl -fsSL --max-time 20 "$base/js/app.js" -o "$t/app"
curl -fsSL --max-time 20 "$base/css/oneui.css" -o "$t/style"
[[ "$(hash "$t/app")" == "$new" && "$(hash "$t/style")" == cd25fd96b0a2a507cbd394aff51ac11be4c75ddfb3aeaac8633643cba97abbdf ]]
python3 - "$t" <<'PY'
from pathlib import Path
import re,sys
t=Path(sys.argv[1])
old=Path('css/oneui.css').read_bytes()
repo=(t/'style').read_bytes()
height='/* SmartPanel: calendario mensual a altura completa */'.encode()
head='/* SmartPanel: barra compacta del calendario */'.encode()
assert repo.count(height)==repo.count(head)==1
a,b=repo.index(height),repo.index(head)
assert a<b
for marker,block in [(height,repo[a:b]),(head,repo[b:])]:
    if marker not in old: old+=b'\n'+block
(t/'css').write_bytes(old)
index=Path('index.html').read_bytes()
for file in (b'css/oneui.css',b'js/app.js'):
    index,n=re.subn(re.escape(file)+rb'(?:\?[^"]*)?(?=")',file+b'?v=calendario-barra',index)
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
grep -Fq 'SmartPanel: barra compacta del calendario' css/oneui.css
trap - ERR
echo 'LISTO-OK: barra compacta del calendario'
