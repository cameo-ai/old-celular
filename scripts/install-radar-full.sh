#!/usr/bin/env bash
set -euo pipefail
[[ $EUID == 0 && ${1:-} =~ ^[a-f0-9]{40}$ ]] || { echo 'Falta la revisión (ejecutar con sudo).'; exit 1; }
cd /opt/smartpanel/dashboard
base="https://raw.githubusercontent.com/cameo-ai/old-celular/$1/dashboard"
files=(js/app.js css/oneui.css screens/weather.js index.html)
for f in "${files[@]}"; do [[ -f "$f" && ! -L "$f" ]] || { echo "Sin cambios: falta $f."; exit 1; }; done
hash(){ sha256sum -- "$1" | cut -d' ' -f1; }
a=$(hash js/app.js)
new=92ad205f04943fdf62efb658087a35343c6fd787b078332c7f5d80b5cfaa0f3c
wx=c49a057dcbdeb19361948d803d44eacf61b66bdcdab37c343eacfcf72a60de71
w=$(hash screens/weather.js)
[[ "$w" == "$wx" || "$w" == 1de2fc78bb7c708701e04ede2b5934e923ddf1d065449515eea7a45c3cfa5930 || "$w" == 47ed93b3e5eea00ab7d4d4179620df4074342ce67dd7a4c67ffbed5366202932 ]] || { echo "Sin cambios: weather.js tiene una versión local distinta."; exit 1; }
[[ "$a" == "$new" || "$a" == 258480f32d08c4498e308014944d90723d46718a27882a2f6100883afe26753a || "$a" == ac0c70592facb3faafcca68e4fbf137d94dd6df97a043f5a36eda13aee1f1dd2 || "$a" == 5780f64bf5f6af77241f0984e6b76a91dd6f90722096180921a317381e46d0cd ]] || { echo 'Sin cambios: js/app.js tiene otra versión local.'; exit 1; }
t=$(mktemp -d "$PWD/.calendario.XXXXXX")
trap 'rm -rf -- "$t"' EXIT
curl -fsSL --max-time 20 "$base/js/app.js" -o "$t/app"
curl -fsSL --max-time 20 "$base/css/oneui.css" -o "$t/style"
curl -fsSL --max-time 20 "$base/screens/weather.js" -o "$t/weather"
[[ "$(hash "$t/weather")" == "$wx" ]]
[[ "$(hash "$t/app")" == "$new" && "$(hash "$t/style")" == 6c92990f77347abc8e2166f6418d626ed9a74a171921242e9b52d30e2474dbef ]]
python3 - "$t" <<'PY'
from pathlib import Path
import re,sys
t=Path(sys.argv[1])
old=Path('css/oneui.css').read_bytes()
repo=(t/'style').read_bytes()
height='/* SmartPanel: calendario mensual a altura completa */'.encode()
head='/* SmartPanel: barra compacta del calendario */'.encode()
wx='/* SmartPanel: pronóstico amplio y controles a la derecha */'.encode()
radar='/* SmartPanel: abrir y cerrar radar ampliado */'.encode()
assert repo.count(height)==repo.count(head)==repo.count(wx)==repo.count(radar)==1
a,b,c,e=repo.index(height),repo.index(head),repo.index(wx),repo.index(radar)
assert a<b<c<e
for marker,block in [(height,repo[a:b]),(head,repo[b:c]),(wx,repo[c:e]),(radar,repo[e:])]:
    if marker not in old: old+=b'\n'+block
(t/'css').write_bytes(old)
index=Path('index.html').read_bytes()
for file in (b'css/oneui.css',b'js/app.js',b'screens/weather.js'):
    index,n=re.subn(re.escape(file)+rb'(?:\?[^"]*)?(?=")',file+b'?v=radar-pantalla',index)
    assert n==1,'Sin cambios: referencia local no reconocida.'
(t/'index').write_bytes(index)
PY
src=(app css weather index)
for i in 0 1 2 3; do
  f=${files[$i]}
  install -m "$(stat -c %a "$f")" -o "$(stat -c %u "$f")" -g "$(stat -c %g "$f")" "$t/${src[$i]}" "$t/new-$i"
done
backup=$(mktemp -d /var/backups/smartpanel-barra-calendario.XXXXXX)
cp -a --parents -- "${files[@]}" "$backup/"
rollback(){ for f in "${files[@]}"; do cp -a -- "$backup/$f" "$f"; done; echo 'Se restauró la interfaz anterior.'; }
trap rollback ERR
for i in 0 1 2 3; do mv -fT -- "$t/new-$i" "${files[$i]}"; done
[[ "$(hash js/app.js)" == "$new" ]]
grep -Fq 'SmartPanel: abrir y cerrar radar ampliado' css/oneui.css
trap - ERR
echo 'LISTO-OK: radar con vista ampliada'
