# Version Light

**SmartPanel Light** es una interfaz alternativa para una Orange Pi que ya ejecuta SmartPanel. Tiene dos pantallas:

- **Calendario:** mes completo, hoy en verde, días con eventos en rojo y agenda del día. Lee y guarda los eventos locales en el mismo navegador que el panel completo. Lee la copia de Google Calendar solo si ya está configurada en el servidor.
- **Fotografías:** usa el álbum de la Pi con el código de acceso de SmartPanel. Permite avanzar, reproducir, ampliar y bloquear el álbum. No publica ni copia las fotografías.

## Instalación

Descarga [SmartPanel-Light-Instalar.sh](../scripts/SmartPanel-Light-Instalar.sh), cópialo a la carpeta personal de la Orange Pi y ejecuta:

```bash
sudo bash ~/SmartPanel-Light-Instalar.sh
```

Después de `LISTO-OK`, agrega `/light/index.html` a la dirección que ya usas para SmartPanel. El instalador verifica que el álbum esté protegido, crea únicamente una carpeta para la interfaz Light y no reinicia el servicio. No instala una APK, no abre otro puerto y no modifica la vista principal.

## Código

El HTML, CSS y JavaScript están en [dashboard/light](../dashboard/light). Si modificas esos archivos, ejecuta `python3 scripts/build-smartpanel-light.py` desde el repositorio para regenerar el instalador. Esta rama no sirve como respaldo de otros cambios que estén instalados solo en tu Orange Pi.
