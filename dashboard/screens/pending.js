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

  MODULES.forEach(function (m) { if(m.id!=="netmonitor")SP.registerScreen(make(m)); });
  var history=[];
  function frame(title,body){return '<style>.net-page{padding:28px 36px 65px;color:#eef6ff;height:100%;box-sizing:border-box;background:linear-gradient(145deg,#203c58,#101d30)}.net-head{display:flex;justify-content:space-between;font-size:25px;margin-bottom:24px}.net-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}.net-card{background:#ffffff10;border:1px solid #ffffff25;border-radius:22px;padding:22px;font-size:21px}.net-card svg{width:44px;height:44px;vertical-align:middle;margin-right:10px}.net-value{font-size:54px;margin:12px 0}.net-line{padding:12px 0;border-bottom:1px solid #ffffff20}.net-chart svg{width:100%;height:150px}</style><div class="net-page"><div class="net-head"><b>'+title+'</b><span class="js-clock"></span><span class="js-pill"><span class="js-pill-text"></span></span><button class="js-open-settings">Ajustes</button></div>'+body+'</div>';}
  function card(icon,title,cls){return '<section class="net-card">'+icon+title+'<div class="net-value '+cls+'">—</div></section>';}
  function val(v,unit){return typeof v==="number"&&isFinite(v)?v+" "+unit:"—";}
  function chart(){var max=Math.max.apply(null,[.01].concat(history.map(function(x){return Math.max(x.rx,x.tx);})));function line(k){return history.map(function(x,i){return (i*600/Math.max(1,history.length-1))+","+(140-x[k]*130/max);}).join(" ");}return '<svg viewBox="0 0 600 150" preserveAspectRatio="none"><polyline fill="none" stroke="#4fd6e6" stroke-width="3" points="'+line("rx")+'"/><polyline fill="none" stroke="#f9bd32" stroke-width="3" points="'+line("tx")+'"/></svg>';}
  SP.registerScreen({id:"netmonitor",name:"Red · Rendimiento",accent:"#4fd6e6",endpoint:"system",refreshMs:5000,render:function(){return frame("NetworkMonitor Pro · Rendimiento",'<div class="net-grid">'+card(I.wifi,"Descarga","net-rx")+card(I.wifi,"Subida","net-tx")+'<section class="net-card"><b>Tráfico reciente</b><div class="net-chart"></div><small>Celeste: descarga · Amarillo: subida</small></section><section class="net-card"><b>Estadísticas Ethernet</b><div class="net-stats"></div></section></div>');},update:function(el,d){if(!d)return;var n=d.network||{};ui.set(el,".net-rx",val(n.rx_mbps,"Mbps"));ui.set(el,".net-tx",val(n.tx_mbps,"Mbps"));if(typeof n.rx_mbps==="number"&&typeof n.tx_mbps==="number"){history.push({rx:n.rx_mbps,tx:n.tx_mbps});if(history.length>60)history.shift();}ui.set(el,".net-chart",chart());ui.set(el,".net-stats",'<div class="net-line">Latencia: '+val(n.latency,"ms")+'</div><div class="net-line">Pérdida: '+val(n.loss,"%")+'</div><div class="net-line">Recibido: '+val(n.rx_total_gb,"GB")+' · Enviado: '+val(n.tx_total_gb,"GB")+'</div><div class="net-line">Enlace: '+val(n.speed,"Mbps")+'</div>');}});
  SP.registerScreen({id:"netconnect",name:"Red · Conectividad",accent:"#4fd6e6",endpoint:"system",refreshMs:5000,render:function(){return frame("NetworkMonitor Pro · Conectividad",'<div class="net-grid"><section class="net-card"><b>Internet y servicios</b><div class="net-services"></div></section><section class="net-card"><b>Interfaces de red</b><div class="net-interfaces"></div></section></div>');},update:function(el,d){if(!d)return;var n=d.network||{},sv=d.services||[];function status(ok){return '<span style="color:'+(ok?"#4ade80":"#ef5350")+'">'+(ok?"Activo":"Inactivo")+'</span>';}ui.set(el,".net-services",'<div class="net-line">ICMP Internet: '+(typeof n.loss!=="number"?"Sin medición":status(n.loss<100))+'</div>'+["tailscaled","zerotier-one","cloudflared"].map(function(k){var a=sv.filter(function(x){return x.name===k;})[0];return '<div class="net-line">'+ui.esc(k)+': '+(a?status(a.state==="active"):"Sin datos")+'</div>';}).join(""));ui.set(el,".net-interfaces",(n.interfaces||[]).map(function(a){return '<div class="net-line">'+ui.esc(a.name)+' · '+status(a.up)+'<br><small>'+ui.esc(a.ip||"Sin IPv4")+'</small></div>';}).join(""));}});
})(window.SP = window.SP || {});
