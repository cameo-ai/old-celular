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
try:
    get('/health')
except (OSError,ValueError):
    sys.exit('SmartPanel no responde en el puerto local. No se cambió nada.')
backup=None
if dest.exists() or dest.is_symlink():
    same=dest.is_dir() and not dest.is_symlink() and set(p.name for p in dest.iterdir())==set(data)
    if not same or any((dest/n).is_symlink() or not (dest/n).is_file() for n in data):
        sys.exit('La carpeta /light no coincide. No se sobrescribió.')
    if all((dest/n).read_bytes()==b for n,b in data.items()):
        print('LISTO-OK: SmartPanel Light ya instalado en /light/index.html.')
        sys.exit(0)
    known={'light.css': '800ffc4d5acd37c6ae2e299210b0d0903458baca632189a6b34667271109218c', 'light.js': 'b844c6c7514536434054142d777b4da7cc05ea7bc09b7ce95f1644fc0da5fdd2', 'index.html': 'e37c726064472c0d33c428e6b847b858262518f55731902afb4a5e4cb73b864a'}
    if any(hashlib.sha256((dest/n).read_bytes()).hexdigest()!=digest for n,digest in known.items()):
        sys.exit('Ya existe otra versión en /light. No se sobrescribió.')
    backup=dest.with_name('.light-previous-'+os.urandom(6).hex())
temp=Path(tempfile.mkdtemp(prefix='.smartpanel-light-',dir=root.parent))
published=False
try:
    for name,raw in data.items(): (temp/name).write_bytes(raw)
    temp.chmod(0o755)
    if backup:dest.rename(backup)
    temp.rename(dest)
    published=True
    for name,raw in data.items():
        if get('/light/'+name)!=raw:raise RuntimeError('Los archivos servidos no coinciden.')
except Exception:
    shutil.rmtree(dest if published else temp,ignore_errors=True)
    if backup and backup.exists():backup.rename(dest)
    sys.exit('No se pudo verificar SmartPanel Light. Se retiró la copia nueva; el panel original no cambió.')
if backup:shutil.move(str(backup),tempfile.mkdtemp(prefix='/var/backups/smartpanel-light.'))
print('LISTO-OK: SmartPanel Light en /light/index.html (mismo puerto: '+str(port)+').')
SMARTPANEL_LIGHT
'''
(d/'scripts'/'SmartPanel-Light-Instalar.sh').write_text(p)
