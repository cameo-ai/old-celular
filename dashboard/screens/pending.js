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
  var netSamples=[], netInterface=null;
  function frame(title,body){return '<style>.net-page{padding:28px 36px 65px;color:#eef6ff;height:100%;box-sizing:border-box;background:linear-gradient(145deg,#203c58,#101d30)}.net-head{display:flex;justify-content:space-between;font-size:25px;margin-bottom:24px}.net-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}.net-card{background:#ffffff10;border:1px solid #ffffff25;border-radius:22px;padding:22px;font-size:21px}.net-card svg{width:44px;height:44px;vertical-align:middle;margin-right:10px}.net-value{font-size:54px;margin:12px 0}.net-line{padding:12px 0;border-bottom:1px solid #ffffff20}.net-chart svg{width:100%;height:150px}</style><div class="net-page"><div class="net-head"><b>'+title+'</b><span class="js-clock"></span><span class="js-pill"><span class="js-pill-text"></span></span><button class="js-open-settings">Ajustes</button></div>'+body+'</div>';}
  function numeric(v){return typeof v==="number"&&isFinite(v)&&v>=0;}
  function fmt(v,places){return v.toLocaleString("es-CL",{maximumFractionDigits:places});}
  function flow(v){
    if(!numeric(v))return {value:"—",unit:""};
    return v<1?{value:fmt(v*1000,0),unit:"kbps"}:{value:fmt(v,1),unit:"Mbps"};
  }
  function usage(v){return !numeric(v)?"No medido":v<1?fmt(v*1000,0)+" MB":fmt(v,1)+" GB";}
  function rate(el,key,v){var a=flow(v);ui.set(el,key,a.value+(a.unit?" <small>"+a.unit+"</small>":""));}
  SP.recordNetworkPoll=function(res){
    if(!res||res.stale||res.offline||!res.data||!res.data.network||!numeric(res.updatedAt))return;
    var n=res.data.network,t=res.updatedAt;
    if(n.primary!==netInterface){netInterface=n.primary;netSamples=[];}
    if(!n.primary||!numeric(n.rx_mbps)||!numeric(n.tx_mbps))return;
    var last=netSamples[netSamples.length-1];
    if(last&&t<=last.t)return;
    netSamples.push({t:t,rx:n.rx_mbps,tx:n.tx_mbps});
    netSamples=netSamples.filter(function(x){return x.t>=t-300;}).slice(-75);
  };

  var PERF_CSS=[
    '.np-page{padding:26px 33px;color:#f5f8ff}',
    '.np-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:19px}',
    '.np-head h1{font-size:31px;letter-spacing:-.55px;margin:0 0 3px}.np-head p,.np-muted{color:#d2def0;font-size:15px}',
    '.np-meta{display:flex;align-items:center;white-space:nowrap}.np-meta>*{margin-left:14px}.np-meta .searchbox{margin-top:0;height:32px;color:#dbe8f8}',
    '.np-meta button{border:1px solid var(--sp-rim,#a5c1e233);border-radius:30px;background:var(--sp-control);color:white;min-height:40px;padding:7px 17px}',
    '.np-status,.np-timeline,.np-totals{background:var(--sp-card,#102441e8);border:1px solid var(--sp-rim,#a5c1e233);border-radius:23px}',
    '.np-status{display:grid;grid-template-columns:1fr 1fr;margin-bottom:16px;padding:17px 21px;min-height:102px}',
    '.np-state{min-width:0}.np-state+.np-state{border-left:1px solid var(--sp-rim,#a5c1e233);padding-left:24px}',
    '.np-kicker{font-size:13px;text-transform:uppercase;letter-spacing:1.1px;color:#cfdbed}',
    '.np-status strong{display:flex;align-items:center;font-size:23px;margin:5px 0 3px}',
    '.np-status strong:before{content:"";height:9px;width:9px;border-radius:100%;margin-right:10px;flex:none;background:#b9c9dc}',
    '.np-state[data-state=ok] strong:before{background:#79e6ad}.np-state[data-state=warn] strong:before{background:#ffd091}',
    '.np-state small{color:#d2def0;font-size:15px}',
    '.np-body{display:grid;grid-template-columns:2.05fr 1fr;grid-gap:16px}',
    '.np-timeline,.np-totals{min-width:0;padding:20px 22px 18px}.np-body h2{font-size:23px;letter-spacing:-.25px;margin:0 0 4px}',
    '.np-rates{display:grid;grid-template-columns:1fr 1fr;margin-top:14px;padding:11px 0 12px;border-block:1px solid var(--sp-rim,#a5c1e233)}',
    '.np-rates>div+div{border-left:1px solid var(--sp-rim,#a5c1e233);padding-left:20px}',
    '.np-rates span{font-size:15px;display:block}.np-rates b{font-size:36px;font-weight:650;letter-spacing:-.5px}.np-rates small{font-size:16px;font-weight:500}',
    '.np-rx-color{color:#8feaff}.np-tx-color{color:#ffd38a}',
    '.np-plot{height:168px;margin-top:7px}.np-plot svg{width:100%;height:100%;display:block;overflow:visible}',
    '.np-empty{height:100%;display:grid;place-items:center;text-align:center;color:#d2def0;font-size:16px;background:#afc8f50b;border-radius:12px}',
    '.np-totals dl{margin:13px 0}.np-totals dl div{padding:13px 0;border-bottom:1px solid var(--sp-rim,#a5c1e233)}',
    '.np-totals dt{font-size:15px;color:#d2def0;margin-bottom:3px}.np-totals dd{font-size:28px;font-weight:620;margin:0}',
    '.np-disclaimer{margin-top:16px;font-size:15px;line-height:1.35;color:#d2def0}'
  ].join("");
  function perfRender(){
    return '<style>'+PERF_CSS+'</style><main class="np-page"><header class="np-head"><div><h1>Rendimiento de red</h1><p>Orange Pi · uso de la conexión, no un test de velocidad</p></div><div class="np-meta"><time class="js-clock"></time><span class="searchbox js-pill" role="status"><span class="js-pill-text">Conectando…</span></span><button type="button" class="js-open-settings">Ajustes</button></div></header>'+
      '<section class="np-status" aria-label="Estado de red"><div class="np-state np-lan"><p class="np-kicker">Enlace local</p><strong>Esperando datos</strong><small></small></div><div class="np-state np-internet"><p class="np-kicker">Salida a Internet</p><strong>Sin medición</strong><small></small></div></section>'+
      '<div class="np-body"><section class="np-timeline"><h2>Tráfico de la Orange Pi</h2><p class="np-muted np-window">Historial · últimos 5 min</p>'+
      '<div class="np-rates"><div class="np-rx-color"><span>↓ Descarga</span><b class="np-rx">—</b></div><div class="np-tx-color"><span>↑ Subida</span><b class="np-tx">—</b></div></div><div class="np-plot"><div class="np-empty">Esperando las primeras mediciones</div></div></section>'+
      '<section class="np-totals"><h2>Datos acumulados</h2><p class="np-muted">Contadores de la interfaz principal</p><dl><div><dt>Recibidos</dt><dd class="np-total-rx">—</dd></div><div><dt>Enviados</dt><dd class="np-total-tx">—</dd></div><div><dt>Velocidad del enlace local</dt><dd class="np-speed">—</dd></div></dl><p class="np-disclaimer">La velocidad del enlace no es la velocidad de Internet.</p></section></div></main>';
  }
  function plot(rows,now){
    if(rows.length<2)return '<div class="np-empty">'+(rows.length?"Juntando mediciones para dibujar el historial":"Todavía no hay mediciones recientes")+'</div>';
    var max=Math.max.apply(null,[.01].concat(rows.map(function(x){return Math.max(x.rx,x.tx);})));
    var p=Math.pow(10,Math.floor(Math.log(max)/Math.LN10)),level=max/p,upper=(level<=1?1:level<=2?2:level<=5?5:10)*p;
    var big=upper>=1,multi=big?1:1000;
    function path(k){var last=0;return rows.map(function(x){var mark=!last||x.t-last>25?"M":"L";last=x.t;return mark+(64+(x.t-now+300)*580/300).toFixed(1)+" "+(119-105*x[k]/upper).toFixed(1);}).join(" ");}
    var svg='<svg viewBox="0 0 656 156" role="img" aria-label="Historial de descarga y subida, escala común en '+(big?"megabits":"kilobits")+' por segundo">';
    [upper,upper/2,0].forEach(function(v,i){var y=14+i*52.5;svg+='<path d="M64 '+y+'H644" stroke="#cbdcf0" stroke-opacity=".24" fill="none"/><text x="55" y="'+(y+4)+'" text-anchor="end" fill="#d2def0" font-size="12">'+fmt(v*multi,2)+'</text>';});
    return svg+'<path d="'+path("rx")+'" stroke="#8feaff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="'+path("tx")+'" stroke="#ffd38a" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="64" y="144" fill="#d2def0" font-size="12">Hace 5 min</text><text x="644" y="144" text-anchor="end" fill="#d2def0" font-size="12">Ahora · '+(big?"Mbps":"kbps")+'</text></svg>';
  }
  function perfUpdate(el,d,res){
    res=res||{};
    SP.recordNetworkPoll(res);
    var n=d.network||{}, iface=(n.interfaces||[]).filter(function(x){return x.name===n.primary;})[0],stale=res.offline||res.stale;
    function state(key,status,title,sub){
      var box=el.querySelector(key);
      box.setAttribute("data-state",status);
      box.querySelector("strong").textContent=title;
      box.querySelector("small").textContent=sub;
    }
    if(stale){
      state(".np-lan","warn","Datos sin actualizar","Último estado recibido");
      state(".np-internet","", "Sin medición reciente","No se puede confirmar la conexión");
    }else{
      var details=[n.primary,iface&&iface.ip].filter(Boolean).join(" · ");
      var known=!!(iface&&typeof iface.up==="boolean");
      state(".np-lan",known?(iface.up?"ok":"warn"):"",known?(iface.up?"Interfaz activa":"Interfaz inactiva"):(n.primary?"Interfaz principal":Array.isArray(n.interfaces)?"Sin ruta principal":"Sin datos"),details);
      var latency=numeric(n.latency),loss=numeric(n.loss)&&n.loss<=100;
      if(loss&&n.loss===100)state(".np-internet","warn","Prueba sin respuesta","No llegó respuesta al ping");
      else if(latency||loss)state(".np-internet",loss&&n.loss>0?"warn":"ok",loss&&n.loss>0?"Respuesta con pérdida":"Prueba con respuesta",[latency?fmt(n.latency,1)+" ms de latencia":"",loss?fmt(n.loss,1)+"% de pérdida":""].filter(Boolean).join(" · "));
      else state(".np-internet","","Sin medición","El servidor no reportó latencia ni pérdida");
    }
    rate(el,".np-rx",n.rx_mbps);rate(el,".np-tx",n.tx_mbps);
    var now=numeric(res.updatedAt)&&!stale?res.updatedAt:Date.now()/1000, rows=netSamples.filter(function(x){return x.t>=now-300&&x.t<=now;});
    ui.set(el,".np-window",stale?"Última lectura recibida · historial de 5 min":"Uso actual · historial de 5 min");
    ui.set(el,".np-plot",plot(rows,now));
    ui.set(el,".np-total-rx",usage(n.rx_total_gb));ui.set(el,".np-total-tx",usage(n.tx_total_gb));
    ui.set(el,".np-speed",numeric(n.speed)&&n.speed>0?(n.speed>=1000?fmt(n.speed/1000,1)+" Gbps":fmt(n.speed,0)+" Mbps"):"No medido");
  }
  SP.registerScreen({id:"netmonitor",name:"Red · Rendimiento",accent:"#4fd6e6",endpoint:"system",refreshMs:5000,render:perfRender,update:perfUpdate});
  SP.registerScreen({id:"netconnect",name:"Red · Conectividad",accent:"#4fd6e6",endpoint:"system",refreshMs:5000,render:function(){return frame("NetworkMonitor Pro · Conectividad",'<div class="net-grid"><section class="net-card"><b>Internet y servicios</b><div class="net-services"></div></section><section class="net-card"><b>Interfaces de red</b><div class="net-interfaces"></div></section></div>');},update:function(el,d){if(!d)return;var n=d.network||{},sv=d.services||[];function status(ok){return '<span style="color:'+(ok?"#4ade80":"#ef5350")+'">'+(ok?"Activo":"Inactivo")+'</span>';}ui.set(el,".net-services",'<div class="net-line">ICMP Internet: '+(typeof n.loss!=="number"?"Sin medición":status(n.loss<100))+'</div>'+["tailscaled","zerotier-one","cloudflared"].map(function(k){var a=sv.filter(function(x){return x.name===k;})[0];return '<div class="net-line">'+ui.esc(k)+': '+(a?status(a.state==="active"):"Sin datos")+'</div>';}).join(""));ui.set(el,".net-interfaces",(n.interfaces||[]).map(function(a){return '<div class="net-line">'+ui.esc(a.name)+' · '+status(a.up)+'<br><small>'+ui.esc(a.ip||"Sin IPv4")+'</small></div>';}).join(""));}});
})(window.SP = window.SP || {});
