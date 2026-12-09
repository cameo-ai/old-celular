# API de SmartPanel Server

Todas las rutas `/api/*` son de **solo lectura** (GET) y exigen el código de acceso:

```
Authorization: Bearer <SMARTPANEL_TOKEN>
```

Además, el servidor solo acepta conexiones desde las redes de `SMARTPANEL_ALLOWED_NETWORKS`
(red local y Tailscale por defecto). Cualquier otro origen recibe `403`.

Cada respuesta de datos usa el mismo sobre:

```json
{ "ok": true, "updated_at": 1796820983.5, "stale": false, "error": null, "data": { ... } }
```

- `stale: true` → la fuente externa no respondió y se devuelve el último dato guardado en SQLite.
- `updated_at` → instante (epoch, segundos) en que se obtuvo el dato.

| Ruta | Pantalla | Fuente | Estado |
|---|---|---|---|
| `GET /api/ping` | — | — | ✅ |
| `GET /api/weather` | 01 El tiempo | Open-Meteo (caché 10 min) | ✅ |
| `GET /api/system` | 03 CloudMonitor | psutil + `systemctl is-active` | ✅ |
| `GET /api/pc` | 02 SystemCheck | agente Windows | Fase 6 |
| `GET /api/network` | 06 NetMonitor | ARP, Pi-hole, ping | Fase 5 |
| `GET /api/nextcloud` | 04 Nextcloud | API serverinfo | Fase 7 |
| `GET /api/docker` | 08 DockerCluster | proxy de solo lectura | Fase 7 |
| `GET /api/security` | 05 SecurityHub | CrowdSec, Fail2Ban, UFW | Fase 8 |
| `GET /api/logs` | 09 LogAudit | journald, auth.log | Fase 8 |
| `GET /api/power` | 07 PowerMonitor | NUT / enchufe con medición | Fase 9 |

Las interfaces (`/`, `/css`, `/js`, `/screens`, `/assets`) se sirven sin token porque no
contienen datos. La app Android entrega el token a la interfaz por su puente nativo (no viaja en la URL).
Para probar en un navegador se puede abrir una vez `/?token=...`: se guarda en ese navegador.

## Probar desde la terminal

```bash
TOKEN=$(sudo grep ^SMARTPANEL_TOKEN /etc/smartpanel/smartpanel.env | cut -d= -f2)
curl -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8765/api/weather | python3 -m json.tool
```
