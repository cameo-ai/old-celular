# Instalación paso a paso

Tiempo estimado: 15 minutos. No hace falta root, bootloader desbloqueado ni ROM personalizada.

## A. Servidor (Orange Pi 5 Pro)

```bash
git clone https://github.com/<tu-usuario>/SmartPanel.git
cd SmartPanel
sudo ./install.sh --lat 40.4168 --lon -3.7038 --place "Madrid, España"
```

Al terminar verás la **dirección** y el **código de acceso** para el teléfono. Guárdalos.

- La configuración queda en `/etc/smartpanel/smartpanel.env`. Tras editarla: `sudo systemctl restart smartpanel`.
- El instalador **no modifica** Nginx, Docker, UFW ni otros servicios. Si UFW está activo, te muestra
  el comando para abrir el puerto 8765 solo a la red local y a Tailscale; ejecútalo tú si estás de acuerdo.
- Registros: `journalctl -u smartpanel -f`.
- Actualizar: `git pull && sudo ./install.sh` (se conserva la configuración y el código).
- Desinstalar: `sudo ./uninstall.sh` (o `--purge` para borrar también configuración y datos).

Comprueba desde el ordenador, en la misma red, que se ve el panel:
`http://IP-DE-LA-ORANGE-PI:8765/?token=TU-CODIGO`

## B. Obtener el APK

Opción 1, sin instalar nada: sube el repositorio a GitHub. La acción **Android APK**
(`.github/workflows/android.yml`) compila la app en cada cambio. Descárgala en
*Actions → la última ejecución → Artifacts → SmartPanel-apk*.

Opción 2: abre la carpeta `android/` en Android Studio y pulsa *Build → Build APK(s)*.

> El APK de la opción 1 se firma con una clave de depuración temporal. Si más adelante actualizas
> la app y Android se niega a instalar encima, desinstala la anterior primero, o configura una
> clave fija con los *secrets* descritos en el workflow.

## C. Teléfono (Huawei P10)

1. **Preparar el teléfono.** Desinstala o desactiva las apps que no uses. En *Ajustes → Notificaciones*
   desactiva las que puedan aparecer sobre el panel. Conéctalo a la Wi-Fi de casa y al cargador.
2. **Instalar SmartPanel.apk.** Cópialo al teléfono (cable USB o Nextcloud), ábrelo y permite
   *Instalar apps desconocidas* para el gestor de archivos cuando lo pida.
3. **Conectar con el servidor.** Al abrir SmartPanel introduce la IP de la Orange Pi
   (p. ej. `192.168.1.50`; el puerto 8765 se añade solo) y el código de acceso.
   Pulsa *Probar conexión* y después *Guardar e iniciar*.
4. **Elegir pantallas.** En el panel, mantén pulsado un segundo en cualquier punto (o toca la pestaña
   *Ajustes*). Elige modo Manual / Carrusel / Fijo, el tiempo por pantalla y las pantallas activas.
5. **Modo kiosco.** La app ya oculta las barras, bloquea la orientación horizontal y mantiene la
   pantalla encendida. Para que nadie salga por error, en la configuración marca
   *Anclar la aplicación* (Android pedirá confirmación la primera vez).
6. **Arranque automático (EMUI).** EMUI bloquea por defecto el inicio en segundo plano:
   - *Ajustes → Batería → Inicio de aplicaciones → SmartPanel*: desactiva "Gestionar automáticamente"
     y activa **Inicio automático**, **Inicio secundario** y **Ejecutar en segundo plano**.
   - *Ajustes → Batería*: desactiva el modo de ahorro de energía.
   - La opción más fiable: marca *Usar SmartPanel como pantalla de inicio* en la configuración y,
     al pulsar el botón de inicio, elige SmartPanel como predeterminado. Así siempre arranca solo.

## Uso diario

| Gesto | Acción |
|---|---|
| Deslizar izquierda / derecha | Cambiar de pantalla (modos Manual y Carrusel) |
| Mantener pulsado 1 s | Abrir ajustes |
| Tocar con la pantalla apagada por horario | Encenderla 60 segundos |

Si la Orange Pi se apaga o se pierde la Wi-Fi, el panel sigue mostrando los últimos datos recibidos
con un aviso en rojo y su antigüedad, y se reconecta solo.

## Comprobaciones pendientes en el P10

- Versión de Android y del *WebView del sistema* (Ajustes → Aplicaciones → Android System WebView).
  Si es muy antigua, actualízala desde la tienda: la interfaz necesita Chrome 60 o superior.
- Densidad: el lienzo de diseño es 1280×720 escalado a 1920×1080. En 5,1" los textos pequeños
  quedan muy finos; ajustaremos tamaños tras verlo en el teléfono real.
