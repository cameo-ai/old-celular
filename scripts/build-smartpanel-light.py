from pathlib import Path
import base64, hashlib, textwrap
d=Path(__file__).resolve().parent.parent
assets=[]
for f in [d/'dashboard'/'light'/n for n in ('index.html','light.css','light.js')]:
 data=f.read_bytes()
 assets.append(repr(f.name)+': (\n'+'\n'.join(repr(line) for line in textwrap.wrap(base64.b64encode(data).decode('ascii'),100))+',\n'+repr(hashlib.sha256(data).hexdigest())+'),\n')
p='''#!/usr/bin/env bash
# SmartPanel Light. Solo crea /opt/smartpanel/dashboard/light.
set -euo pipefail
[[ $EUID == 0 ]] || { echo 'Ejecuta: sudo bash ~/SmartPanel-Light-Instalar.sh'; exit 1; }
umask 022
python3 - <<'SMARTPANEL_LIGHT'
import base64, hashlib, os, re, shutil, sys, tempfile, urllib.request, urllib.error
from pathlib import Path
root=Path('/opt/smartpanel/dashboard')
conf=Path('/etc/smartpanel/smartpanel.env')
dest=root/'light'
files={
'''+''.join(assets)+'''
}
data={name:base64.b64decode(b64,validate=True) for name,(b64,digest) in files.items()}
if any(hashlib.sha256(raw).hexdigest() != files[name][1] for name,raw in data.items()):
    sys.exit('Instalador dañado. No se cambió nada.')
if not root.is_dir() or root.is_symlink() or not (root/'index.html').is_file():
    sys.exit('No encontré SmartPanel en la Orange Pi. No se cambió nada.')
port=8765
if conf.is_file():
    with conf.open(encoding='utf-8') as f:
        for line in f:
            m=re.fullmatch(r"""\\s*SMARTPANEL_PORT\\s*=\\s*["']?([0-9]{1,5})["']?\\s*(?:#.*)?""",line.strip())
            if m:port=int(m[1])
if not 1<=port<=65535:sys.exit('Puerto de SmartPanel no válido. No se cambió nada.')
base='http://127.0.0.1:'+str(port)
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*a,**k):return None
web=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
def get(path):
    with web.open(base+path,timeout=5) as r:return r.read(1000000)
for probe in ('/photos-list','/photo/__smartpanel_light_check__.jpg'):
    try:
        get(probe)
    except urllib.error.HTTPError as e:
        if e.code!=401:sys.exit('No pude comprobar la protección del álbum privado. No se cambió nada.')
    except (OSError,ValueError):
        sys.exit('SmartPanel no responde en el puerto local. No se cambió nada.')
    else:
        sys.exit('El álbum no exige el código de acceso. No se cambió nada.')
if dest.exists() or dest.is_symlink():
    same=dest.is_dir() and not dest.is_symlink() and set(p.name for p in dest.iterdir())==set(data)
    if not same or any((dest/n).is_symlink() or not (dest/n).is_file() or (dest/n).read_bytes()!=b for n,b in data.items()):
        sys.exit('Ya existe otra versión en /light. No se sobrescribió.')
    print('LISTO-OK: SmartPanel Light ya instalado en /light/index.html.')
    sys.exit(0)
temp=Path(tempfile.mkdtemp(prefix='.smartpanel-light-',dir=root.parent))
published=False
try:
    for name,raw in data.items(): (temp/name).write_bytes(raw)
    temp.chmod(0o755)
    temp.rename(dest)
    published=True
    for name,raw in data.items():
        if get('/light/'+name)!=raw:raise RuntimeError('Los archivos servidos no coinciden.')
except Exception:
    shutil.rmtree(dest if published else temp,ignore_errors=True)
    sys.exit('No se pudo verificar SmartPanel Light. Se retiró la copia nueva; el panel original no cambió.')
print('LISTO-OK: SmartPanel Light en /light/index.html (mismo puerto: '+str(port)+').')
SMARTPANEL_LIGHT
'''
(d/'scripts'/'SmartPanel-Light-Instalar.sh').write_text(p)
