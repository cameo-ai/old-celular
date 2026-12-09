# SmartPanel

**Convierte un teléfono Android antiguo en un panel permanente de información y monitorización.**

SmartPanel combina una app Android ligera en modo kiosco con un servidor autoalojado (Orange Pi,
Raspberry Pi o cualquier Linux). El teléfono solo muestra; todo el trabajo lo hace el servidor.
Sin root, sin suscripciones, sin Google Play Services y sin servicios propietarios.

<p align="center"><img src="docs/screenshots/weather.png" width="49%"> <img src="docs/screenshots/cloudmonitor.png" width="49%"></p>

## Estado

| # | Pantalla | Estado |
|---|---|---|
| 01 | El tiempo (Open-Meteo) | ✅ Funcional |
| 02 | SystemCheck Pro (PC Windows) | Diseño listo · datos en fase 6 |
| 03 | CloudMonitor Pro (Orange Pi) | ✅ Funcional (CPU, RAM, disco, red, temperaturas, servicios) |
| 04 | Nextcloud | Diseño listo · fase 7 |
| 05 | SecurityHub Pro | Diseño listo · fase 8 |
| 06 | NetMonitor Pro | Diseño listo · fase 5 |
| 07 | PowerMonitor Pro | Diseño listo · fase 9 |
| 08 | DockerCluster Pro | Diseño listo · fase 7 |
| 09 | LogAudit Pro | Diseño listo · fase 8 |

Fases 1–3 completadas: app Android con modo kiosco, pantalla meteorológica y navegación/carrusel.
Las pantallas sin fuente conectada **no muestran valores inventados**.

## Inicio rápido

```bash
# En la Orange Pi
git clone https://github.com/<tu-usuario>/SmartPanel.git && cd SmartPanel
sudo ./install.sh --lat 40.4168 --lon -3.7038 --place "Madrid, España"
```

Instala el APK en el teléfono, escribe la IP y el código que muestra el instalador, y listo.
Guía completa: [docs/instalacion.md](docs/instalacion.md) · API: [docs/api.md](docs/api.md)

## Arquitectura

```
Huawei P10 (SmartPanel.apk: WebView a pantalla completa)
      │  Wi-Fi local / Tailscale · REST + JSON · token de solo lectura
      ▼
Orange Pi 5 Pro — SmartPanel Server (Python + FastAPI, puerto 8765)
      ├── /api/weather  → Open-Meteo (caché SQLite)
      ├── /api/system   → psutil + systemctl is-active
      └── interfaces HTML/CSS/JS (se actualizan sin reinstalar el APK)
```

| Componente | Tecnología |
|---|---|
| App Android | Kotlin, SDK puro (sin AndroidX ni GMS), Android 7+ |
| Interfaz | HTML5, CSS3, JavaScript sin frameworks, gráficos en SVG |
| Servidor | Python 3.9+, FastAPI, Uvicorn, SQLite, psutil, httpx |
| Compilación APK | Gradle (GitHub Actions o Android Studio) |

Se usó SVG propio en lugar de Chart.js: pesa menos y funciona igual en WebViews antiguos.

## Funciones para teléfonos antiguos

- Modo kiosco: pantalla completa, horizontal, siempre encendida, Atrás desactivado, anclaje opcional.
- Arranque al encender y modo "pantalla de inicio" para EMUI.
- Reconexión automática al recuperar la Wi-Fi; reintentos con espera creciente.
- Caché local: sin servidor se muestran los últimos datos con su antigüedad.
- Brillo nocturno y apagado de pantalla programados.
- Desplazamiento de píxeles cada 3 minutos contra imágenes estáticas.
- Batería y temperatura del teléfono en la barra superior, con aviso si se calienta.
- El WebView se recrea solo si su proceso se cierra.

## Seguridad

- API de solo lectura protegida por token; acceso limitado a la red local y Tailscale.
- El teléfono no guarda credenciales SSH ni puede ejecutar comandos.
- Docker, MariaDB y demás servicios internos nunca se exponen.
- El servicio corre con un usuario sin privilegios y systemd endurecido; no modifica nada existente.
- La app solo navega dentro del servidor configurado.

## Estructura

```
android/     App Kotlin (kiosco, configuración, arranque, puente nativo)
server/      api/ collectors/ database/ security/ main.py config.py
dashboard/   index.html, css/, js/ (núcleo), screens/ (una por pantalla)
agents/      windows/ y linux/ (próximas fases)
assets/      fonts/ (Inter), illustrations/ (de los diseños), icons/
config/      smartpanel.env.example, smartpanel.service
docs/        instalación, API, diseños originales y capturas
```

Para desarrollar la interfaz en el ordenador sin Internet:

```bash
cd server && pip install -r requirements.txt
SMARTPANEL_TOKEN=dev SMARTPANEL_WEATHER_FIXTURE=tests/fixtures/openmeteo_sample.json uvicorn main:app --port 8765
# abre http://localhost:8765/?token=dev  (flechas ← → para cambiar de pantalla, S para ajustes)
```

## Licencia

MIT. Datos meteorológicos de [Open-Meteo](https://open-meteo.com) (CC BY 4.0). Mapas © OpenStreetMap, © CARTO; radar RainViewer.
