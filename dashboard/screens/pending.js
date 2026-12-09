/* Pantallas 02, 04–09: estructura y estilo listos; los datos llegan en sus fases.
   No se muestran valores inventados: cada pantalla explica qué medirá y de dónde. */
(function (SP) {
  "use strict";
  var ui = SP.ui, I = SP.icons;

  var MODULES = [
    { id: "systemcheck", name: "SystemCheck Pro", logo: I.cpu, selIcon: I.server, selector: "Mi Equipo / PC", accent: "#4ea4f0", phase: 6,
      tabs: ["Unidades", "Memoria", "Temperaturas", "S.M.A.R.T.", "Historial", "Ajustes"],
      what: "Procesador, GPU, memoria RAM, unidades, temperaturas y salud S.M.A.R.T. del PC Windows.",
      src: ["Agente ligero en Windows (agents/windows)", "LibreHardwareMonitor para sensores", "smartctl para la salud de los discos"] },
    { id: "nextcloud", name: "Nextcloud", logo: I.nextcloud, selIcon: I.cloud, selector: "Mi Nextcloud", accent: "#4ea4f0", phase: 7,
      tabs: ["Archivos", "Compartido", "Actividad", "Fotos", "Colaboración", "Ajustes"],
      what: "Almacenamiento, archivos, sincronización, dispositivos y copias de seguridad.",
      src: ["API serverinfo de Nextcloud con un token de solo lectura", "API de actividad (archivos recientes y compartidos)"] },
    { id: "securityhub", name: "SecurityHub Pro", logo: I.shield, selIcon: I.shield, selector: "Estado de Protección", accent: "#4ade80", phase: 8,
      tabs: ["Seguridad", "Copias de Seguridad", "Cortafuegos", "Antivirus", "Cifrado", "Ajustes"],
      what: "CrowdSec, Fail2Ban, UFW, conexiones bloqueadas, alertas y copias de seguridad.",
      src: ["API local de CrowdSec (LAPI) con clave de solo lectura", "Estado de Fail2Ban y UFW mediante un ayudante con permisos mínimos", "Registro de las tareas de copia"] },
    { id: "netmonitor", name: "NetMonitor Pro", logo: I.wifi, selIcon: I.wifi, selector: "Estado de Red", accent: "#4fd6e6", phase: 5,
      tabs: ["Red y Tráfico", "Dispositivos", "Wi-Fi / Fibra", "Ancho de Banda", "Seguridad de Red", "Ajustes"],
      what: "Dispositivos conectados, IP, tráfico, latencia, velocidad y topología de la red local.",
      src: ["Tabla de vecinos ARP de la Orange Pi", "API de Pi-hole (clientes y DNS)", "Ping periódico y test de velocidad programado"] },
    { id: "powermonitor", name: "PowerMonitor Pro", logo: I.bolt, selIcon: I.server, selector: "Mi Equipo / Energía", accent: "#4ade80", phase: 9,
      tabs: ["Consumo", "SAI / UPS", "Componentes", "Modos de Energía", "Historial", "Ajustes"],
      what: "Consumo eléctrico, batería, voltajes, autonomía y estado energético.",
      src: ["SAI/UPS mediante NUT (upsc), si hay uno conectado", "Enchufe inteligente con medición, si está disponible", "Sin sensor compatible no se mostrará ningún valor"] },
    { id: "dockercluster", name: "DockerCluster Pro", logo: I.docker, selIcon: I.cpu, selector: "Entorno de Orquestación", accent: "#4ea4f0", phase: 7,
      tabs: ["Contenedores", "Imágenes", "Volúmenes", "Máquinas Virtuales", "Redes / Swarm", "Ajustes"],
      what: "Contenedores, imágenes, volúmenes, recursos y estado de ejecución.",
      src: ["API de Docker a través de un proxy de solo lectura", "El socket de Docker nunca se expone al teléfono"] },
    { id: "logaudit", name: "LogAudit Pro", logo: I.log, selIcon: I.log, selector: "Registro y Auditoría", accent: "#4ea4f0", phase: 8,
      tabs: ["Historial", "Alertas", "Auditoría de Sistema", "Eventos Críticos", "Mantenimiento", "Ajustes"],
      what: "Registros del sistema, auditorías, eventos, advertencias y errores.",
      src: ["journald de la Orange Pi (lectura filtrada por prioridad)", "auth.log y eventos de CrowdSec/Fail2Ban", "Eventos enviados por el agente de Windows"] }
  ];

  function make(m) {
    return {
      id: m.id, name: m.name, accent: m.accent,
      render: function () {
        var grid = '<div class="panel p-full"><div class="pending">' +
          '<div class="pico">' + m.logo + "</div><h3>" + ui.esc(m.name) + "</h3>" +
          "<p>" + ui.esc(m.what) + "</p>" +
          "<ul>" + m.src.map(function (s) { return "<li>" + ui.esc(s) + "</li>"; }).join("") + "</ul>" +
          '<span class="phase">Se conectará en la fase ' + m.phase + " del desarrollo</span></div></div>";
        return ui.shell({
          title: m.name, logo: m.logo, selectorIcon: m.selIcon, selector: m.selector,
          illustration: ui.illus(m.id), badge: true, tabs: m.tabs, grid: grid
        });
      },
      update: function (el) {
        ui.set(el, ".js-badge", "Fase " + m.phase);
        ui.set(el, ".js-big", '<small style="font-size:38px;letter-spacing:-0.5px">Próximamente</small>');
        ui.set(el, ".js-status", "Módulo en preparación");
        ui.set(el, ".js-details", "<div>Diseño e interfaz: listos</div><div>Fuente de datos: pendiente</div>");
        ui.set(el, ".js-foot", "Esta pantalla no muestra datos hasta que su fuente esté conectada.");
        var pill = el.querySelector(".js-pill");
        pill.className = "searchbox js-pill warn";
        ui.set(el, ".js-pill-text", "Sin fuente de datos todavía");
      }
    };
  }

  MODULES.forEach(function (m) { SP.registerScreen(make(m)); });
})(window.SP = window.SP || {});
