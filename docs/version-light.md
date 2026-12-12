# Version Light

SmartPanel Light tiene dos pantallas: calendario y fotografías. En esta versión **las fotografías siempre vienen del dispositivo**; nunca se leen del álbum de la Orange Pi.

## En Android

1. En [Actions](https://github.com/cameo-ai/old-celular/actions/workflows/smartpanel-light.yml?query=branch%3Aversion-light), abre la compilación verde de **SmartPanel Light APK** y descarga `SmartPanel-Light-APK`.
2. Extrae e instala `SmartPanel-Light.apk`. Es una app aparte (`org.smartpanel.light`), por lo que no reemplaza SmartPanel. La compilación de Actions es de prueba.
3. Crea, por ejemplo, una subcarpeta `Pictures/SmartPanel Light` en el teléfono, copia tus fotos allí y, en **Fotografías → Elegir carpeta**, selecciona esa carpeta. Light guarda el acceso de solo lectura y muestra JPG, PNG, WebP y GIF directamente dentro de la carpeta, sin recorrer subcarpetas ni solicitar acceso general a tus fotos.
4. **Actualizar** vuelve a leer la carpeta, **Cambiar carpeta** reemplaza el acceso y **Desvincular** lo revoca sin borrar fotos. El calendario de la app Android se guarda localmente; no se sincroniza con el calendario de otros dispositivos. La app no tiene permiso de Internet.

App para Android 7 o superior. Compilación local con Android SDK 34 y JDK 17: `bash android/gradlew -p android-light :app:assembleDebug`.

## En navegador

Instala [SmartPanel-Light-Instalar.sh](../scripts/SmartPanel-Light-Instalar.sh) en la Orange Pi y abre `/light/index.html` en el navegador que contiene las fotos. En **Fotografías → Elegir carpeta**, selecciona una carpeta del dispositivo que está usando el navegador. En navegador se debe volver a seleccionar tras recargar, y la compatibilidad depende del selector del navegador; para el Huawei, la app de Android conserva la selección. El calendario web conserva los eventos locales del mismo navegador y puede leer la copia de Google Calendar ya configurada. El panel completo no cambia.

Para regenerar el instalador después de editar [dashboard/light](../dashboard/light): `python3 scripts/build-smartpanel-light.py`.
