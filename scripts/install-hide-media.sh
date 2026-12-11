#!/usr/bin/env bash
# Updates only the two dashboard files. The service keeps running.
set -euo pipefail
[[ $EUID == 0 && ${1:-} =~ ^[a-f0-9]{40}$ ]] || { echo 'Falta la revisión de SmartPanel (ejecutar con sudo).'; exit 1; }
cd /opt/smartpanel/dashboard
url="https://raw.githubusercontent.com/cameo-ai/old-celular/$1/dashboard"
files=(js/app.js index.html)
old=(6ec3e89e873a1ae027bede833bef50ed6dfeed3bda8e4fb2cc0c231bccd91778 5f61d065d661eddf3244d3727da0c3e1bd5d438a2b001689d40ba1c199228e5c)
new=(9887d5bbc3ec2d1fa742662f97df50624b370c40db624c6cb99c019b828c801e c4ed7e732d80f291dd2679d90748b1d03c083da24caeb508635b559fc5df1737)
stage=$(mktemp -d "$PWD/.pantallas.XXXXXX")
trap 'rm -rf -- "$stage"' EXIT
hash() { sha256sum -- "$1" | cut -d' ' -f1; }
same=yes
for i in 0 1; do
    f=${files[$i]}
    [[ -f "$f" && ! -L "$f" ]] || { echo "No se cambió nada: falta $f."; exit 1; }
    digest=$(hash "$f")
    if [[ "$digest" != "${new[$i]}" ]]; then
        same=no
        [[ "$digest" == "${old[$i]}" ]] || { echo "No se cambió nada: $f tiene una versión local distinta."; exit 1; }
    fi
done
if [[ $same == no ]]; then
    for i in 0 1; do
        f=${files[$i]}
        curl -fsSL --retry 2 --max-time 30 "$url/$f" -o "$stage/download-$i"
        [[ "$(hash "$stage/download-$i")" == "${new[$i]}" ]] || { echo "No se cambió nada: descarga inválida ($f)."; exit 1; }
        install -m "$(stat -c %a "$f")" -o "$(stat -c %u "$f")" -g "$(stat -c %g "$f")" "$stage/download-$i" "$stage/ready-$i"
    done
    backup=$(mktemp -d /var/backups/smartpanel-pantallas.XXXXXX)
    cp -a --parents -- "${files[@]}" "$backup/"
    rollback() { cp -a -- "$backup/js/app.js" js/app.js; cp -a -- "$backup/index.html" index.html; echo 'Se restauraron ambos archivos.'; }
    trap rollback ERR
    mv -fT -- "$stage/ready-0" js/app.js
    mv -fT -- "$stage/ready-1" index.html
    [[ "$(hash js/app.js)" == "${new[0]}" && "$(hash index.html)" == "${new[1]}" ]]
    trap - ERR
fi
echo 'LISTO-OK: Radio, Música y Despertador retirados'
