#!/usr/bin/env bash
set -euo pipefail
[[ $EUID == 0 && ${1:-} =~ ^[a-f0-9]{40}$ ]] || { echo 'Falta la revisión de SmartPanel (ejecutar con sudo).'; exit 1; }
cd /opt/smartpanel/dashboard
url="https://raw.githubusercontent.com/cameo-ai/old-celular/$1/dashboard"
files=(screens/nextcloud.js screens/pending.js js/app.js index.html)
old=(absent b08ae5159032894f0a3566d56b24f3d25759589c344c35e3e489fceb22689a0e 9887d5bbc3ec2d1fa742662f97df50624b370c40db624c6cb99c019b828c801e c4ed7e732d80f291dd2679d90748b1d03c083da24caeb508635b559fc5df1737)
new=(19ecd0fadd2712928fc0a7d2767acab7bd0dc98d8a7617bdb086f0e2bcc83ae0 f9679052aea1dbff1f5be4dcb0a6b76db1c9c81d024d13a7709e043b6da73c91 8f7ae880719eb9c132b90f3f5bd7fe2bab69673b9f8bca0d04d594994475b078 0f0e6fbf01e22eedf4740b600cc32f70964b53387491594729a0bd87bbc81ddf)
hash() { sha256sum -- "$1" | cut -d' ' -f1; }
change=()
for i in 0 1 2 3; do
    f=${files[$i]}
    if [[ -L "$f" ]] || [[ -e "$f" && ! -f "$f" ]]; then echo "Sin cambios: $f no es un archivo normal."; exit 1; fi
    digest=absent
    if [[ -f "$f" ]]; then digest=$(hash "$f"); fi
    [[ "$digest" == "${new[$i]}" ]] && continue
    [[ "$digest" == "${old[$i]}" ]] || { echo "Sin cambios: $f tiene una versión local distinta."; exit 1; }
    change+=("$i")
done
if (( ${#change[@]} )); then
    stage=$(mktemp -d "$PWD/.nextcloud.XXXXXX")
    trap 'rm -rf -- "$stage"' EXIT
    backup=$(mktemp -d /var/backups/smartpanel-nextcloud.XXXXXX)
    for i in "${change[@]}"; do
        f=${files[$i]}
        curl -fsSL --retry 2 --max-time 30 "$url/$f" -o "$stage/download-$i"
        [[ "$(hash "$stage/download-$i")" == "${new[$i]}" ]] || { echo "Sin cambios: descarga inválida ($f)."; exit 1; }
        if [[ -f "$f" ]]; then
            cp -a --parents -- "$f" "$backup/"
            install -m "$(stat -c %a "$f")" -o "$(stat -c %u "$f")" -g "$(stat -c %g "$f")" "$stage/download-$i" "$stage/ready-$i"
        else
            install -m0644 "$stage/download-$i" "$stage/ready-$i"
        fi
    done
    rollback() {
        for j in "${change[@]}"; do
            local path=${files[$j]}
            if [[ -f "$backup/$path" ]]; then cp -a -- "$backup/$path" "$path"; else rm -f -- "$path"; fi
        done
        echo 'Se restauró la interfaz anterior.'
    }
    trap rollback ERR
    for i in "${change[@]}"; do mv -fT -- "$stage/ready-$i" "${files[$i]}"; done
    for i in 0 1 2 3; do [[ "$(hash "${files[$i]}")" == "${new[$i]}" ]]; done
    trap - ERR
fi
echo 'LISTO-OK: pantalla Nextcloud actualizada'
