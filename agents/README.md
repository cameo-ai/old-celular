# Agentes de lectura de SmartPanel

## Mi PC Windows
El agente de PowerShell envía solamente lecturas a la Orange Pi cada 15 segundos, por red local o Tailscale. No abre puertos en Windows ni recibe órdenes. La clave separada del agente firma cada mensaje; no se usa el código de acceso general de SmartPanel. El servidor descarta muestras repetidas, caducadas o de formato incorrecto. Sus datos se mantienen en memoria y la vista deja de mostrarlos si pasan 75 segundos sin muestras.

1. En la Orange Pi, usa `scripts/install-systemcheck.sh` con el SHA de la versión. Esta actualización reinicia únicamente el servicio SmartPanel y prepara una clave exclusiva del agente, visible localmente con `sudo cat /etc/smartpanel/windows-telemetry.key`.
2. En Windows, ejecuta `agents/windows/Enviar-Metricas.ps1` con Windows PowerShell. Ingresa la IPv4 y el puerto locales de la Orange Pi y la clave local del agente (la entrada se oculta). No la compartas por chat.
3. Abre **Mi PC Windows** en SmartPanel. Durante la primera prueba, deja la ventana de PowerShell abierta. `Ctrl+C` detiene el envío.

CPU, RAM y disco se consultan con CIM de Windows. El uso y temperatura de NVIDIA vienen de [nvidia-smi](https://docs.nvidia.com/deploy/nvidia-smi/) si el controlador lo ofrece. La temperatura de la CPU requiere un sensor compatible, como el que expone LibreHardwareMonitor cuando ya está ejecutándose; no se instala nada automáticamente. La salud del disco proviene de Windows si identifica el disco del sistema; no se presenta como diagnóstico S.M.A.R.T. directo. Los campos que el PC no pueda leer quedan sin datos. La temperatura de batería se obtiene del celular Android que muestra el panel, independientemente del estado del PC.

Para comprobar qué lecturas expone tu PC sin enviar nada, ejecuta el agente con `-SoloPrueba`.
