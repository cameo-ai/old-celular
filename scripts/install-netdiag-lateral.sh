#!/usr/bin/env bash
# Instala solo diagnóstico de red; conserva el gráfico y los ajustes de otras pantallas.
set -euo pipefail
[[ $EUID == 0 && ${1:-} =~ ^[a-f0-9]{40}$ ]] || { echo 'Falta la revisión (ejecutar con sudo).'; exit 1; }
cd /opt/smartpanel
systemctl is-active --quiet smartpanel || { echo 'SmartPanel no está activo. No se cambió nada.'; exit 1; }
base="https://raw.githubusercontent.com/cameo-ai/old-celular/$1"
files=(server/collectors/network_diagnostics.py server/api/routes.py dashboard/screens/pending.js dashboard/index.html)
hash(){ sha256sum -- "$1" | cut -d' ' -f1; }
t=$(mktemp -d "$PWD/.diagnostico.XXXXXX")
trap 'rm -rf -- "$t"' EXIT
for f in "${files[@]:1}"; do [[ -f "$f" && ! -L "$f" ]] || { echo "Sin cambios: falta $f."; exit 1; }; done
[[ ! -L "${files[0]}" ]] || { echo 'Sin cambios: módulo local no reconocido.'; exit 1; }
curl -fsSL --max-time 25 "$base/server/collectors/network_diagnostics.py" -o "$t/module"
curl -fsSL --max-time 25 "$base/dashboard/screens/pending.js" -o "$t/pending-reference"
[[ "$(hash "$t/module")" == 3329dfaef9e614738397fd826ed810586cbc7f9b2ae1f23865f6c827177ef133 ]]
[[ "$(hash "$t/pending-reference")" == e2f8847a128465618f8b4ca7d2b290ac6140eb5934316ac0c02f4118c8ed2960 ]]
if [[ -e "${files[0]}" ]]; then
    [[ -f "${files[0]}" && "$(hash "${files[0]}")" == "$(hash "$t/module")" ]] || { echo 'Sin cambios: existe otro módulo de diagnóstico.'; exit 1; }
fi
python3 - "$t" <<'PY'
from pathlib import Path
import hashlib,re,sys
t=Path(sys.argv[1])
routes=Path("server/api/routes.py").read_bytes()
imp=b"from collectors import network_diagnostics\n"
anchor=b"from collectors import system, weather\n"
if b"from collectors import network_diagnostics, system, weather" not in routes and imp not in routes:
    assert routes.count(anchor)==1, "Sin cambios: importación local no reconocida."
    routes=routes.replace(anchor,anchor+imp)
old=b"    data = await asyncio.to_thread(system.collect, settings.services)\n"
new=b"    data = await asyncio.to_thread(network_diagnostics.attach, data)\n"
assert routes.count(old)==1,"Sin cambios: API local no reconocida."
if old+new not in routes:
    assert new not in routes,"Sin cambios: diagnóstico ya presente en otra ubicación."
    routes=routes.replace(old,old+new)
compile(routes,"routes.py","exec")
compile((t/"module").read_bytes(),"network_diagnostics.py","exec")
(t/"routes").write_bytes(routes)
def section(data):
    a=b"  var PERF_CSS"
    b=b'  SP.registerScreen({id:"netmonitor"'
    assert data.count(a)==data.count(b)==1, "Sin cambios: pantalla local no reconocida."
    x,y=data.index(a),data.index(b)
    assert x<y
    return x,y
ref=(t/"pending-reference").read_bytes()
a,b=section(ref)
p=Path("dashboard/screens/pending.js").read_bytes()
x,y=section(p)
digest=hashlib.sha256(p[x:y]).hexdigest()
assert digest in ("eb600efc6f27b20ba0168d56fda3d2c370376c3d5332d479cfda99f6f62a3e8f",
                  "526cb80f969ba05cff5e063252e8d06e7b13092233519ea422b303d23889c230",
                  "3c74ecccd8835a4c0541a0d9330f40093ce005ca23e6947da64bedc2187f3346"), "Sin cambios: diagnóstico local modificado."
(t/"pending").write_bytes(p[:x]+ref[a:b]+p[y:])
index=Path("dashboard/index.html").read_bytes()
index,n=re.subn(rb'(?<=src=")screens/pending\.js(?:\?[^"]*)?(?=")',b'screens/pending.js?v=diagnostico-lateral',index)
assert n==1,"Sin cambios: referencia local no reconocida."
(t/"index").write_bytes(index)
PY
port=$(awk -F= '$1=="SMARTPANEL_PORT"{gsub(/[^0-9]/,"",$2);print $2;exit}' /etc/smartpanel/smartpanel.env)
backend_changed=yes
if cmp -s "$t/module" server/collectors/network_diagnostics.py && cmp -s "$t/routes" server/api/routes.py; then backend_changed=no; fi
backup=$(mktemp -d /var/backups/smartpanel-netdiag.XXXXXX)
src=(module routes pending index)
for i in 0 1 2 3; do
    f=${files[$i]}
    if [[ -f "$f" ]]; then
        cp -a --parents -- "$f" "$backup/"
        install -m "$(stat -c %a "$f")" -o "$(stat -c %u "$f")" -g "$(stat -c %g "$f")" "$t/${src[$i]}" "$t/new-$i"
    else
        install -m0644 "$t/${src[$i]}" "$t/new-$i"
    fi
done
rollback(){
    for f in "${files[@]}"; do
        if [[ -f "$backup/$f" ]]; then cp -a -- "$backup/$f" "$f"; else rm -f -- "$f"; fi
    done
    if [[ "$backend_changed" == yes ]]; then systemctl restart smartpanel; fi
    echo 'Se restauró la versión anterior de SmartPanel.'
}
trap rollback ERR
for i in 0 1 2 3; do mv -fT -- "$t/new-$i" "${files[$i]}"; done
if [[ "$backend_changed" == yes ]]; then systemctl restart smartpanel; fi
ready=no
for i in {1..12}; do
    code=$(curl --noproxy '*' -s --max-time 2 -o /dev/null -w '%{http_code}' "http://127.0.0.1:${port:-8765}/api/system" || true)
    if [[ "$code" == 401 ]]; then ready=yes; break; fi
    sleep 1
done
if [[ "$ready" != yes ]]; then rollback; exit 1; fi
trap - ERR
echo 'LISTO-OK: diagnóstico a la derecha; API protegida'
