/* Pantallas 02, 04–09: estructura y estilo listos; los datos llegan en sus fases.
   No se muestran valores inventados: cada pantalla explica qué medirá y de dónde. */
(function (SP) {
  "use strict";
  var ui = SP.ui, I = SP.icons;

  var MODULES = [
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
    '.np-page{box-sizing:border-box;height:100%;overflow:auto;padding:20px 32px 32px;color:#f5f8ff}',
    '.np-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:19px}',
    '.np-head h1{font-size:37px;letter-spacing:-.55px;margin:0 0 3px}.np-head p,.np-muted{color:#d2def0;font-size:15px}',
    '.np-meta{display:flex;align-items:center;white-space:nowrap}.np-meta>*{margin-left:14px}.np-meta .searchbox{margin-top:0;height:32px;color:#dbe8f8}',
    '.np-meta button{border:1px solid var(--sp-rim,#a5c1e233);border-radius:30px;background:var(--sp-control);color:white;min-height:40px;padding:7px 17px}',
    '.np-timeline,.np-totals{background:var(--sp-card,#102441e8);border:1px solid var(--sp-rim,#a5c1e233);border-radius:23px}',
    '.np-status{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0 13px}',
    '.np-state{min-width:0;padding:9px 10px;background:#193960a8;border:1px solid var(--sp-rim,#a5c1e233);border-radius:13px}.np-state.np-errors,.np-state.np-lan{grid-column:1/-1}',
    '.np-kicker{margin:0;font-size:14px;color:#cfdbed}',
    '.np-status strong{display:flex;align-items:center;font-size:20px;margin:5px 0 3px;line-height:1.1;overflow-wrap:anywhere}',
    '.np-status strong:before{content:"";height:9px;width:9px;border-radius:100%;margin-right:10px;flex:none;background:#b9c9dc}',
    '.np-state[data-state=ok] strong:before{background:#79e6ad}.np-state[data-state=warn] strong:before{background:#ffd091}',
    '.np-state small{display:block;color:#d2def0;font-size:14px;line-height:1.3;overflow-wrap:anywhere}',
    '.np-body{display:grid;grid-template-columns:minmax(0,2.35fr) minmax(0,1fr);grid-gap:16px;align-items:start}@media(orientation:portrait){.np-body{grid-template-columns:minmax(0,1fr)}.np-head{flex-wrap:wrap}}',
    '.np-timeline,.np-totals{min-width:0;padding:20px 22px 18px}.np-body h2{font-size:23px;letter-spacing:-.25px;margin:0 0 4px}',
    '.np-rates{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px}',
    '.np-rates>div{padding:10px 13px;border:1px solid var(--sp-rim,#a5c1e233);border-radius:15px;background:#193960a8}.np-rates>div+div{background:#57463055}',
    '.np-rates span{font-size:15px;display:block}.np-rates b{font-size:56px;font-weight:650;letter-spacing:-.5px}.np-rates small{font-size:16px;font-weight:500}',
    '.np-rx-color{color:#8feaff}.np-tx-color{color:#ffd38a}',
    '.np-plot{height:245px;margin-top:10px}.np-plot svg{width:100%;height:100%;display:block;overflow:visible}',
    '.np-empty{height:100%;display:grid;place-items:center;text-align:center;color:#d2def0;font-size:16px;background:#afc8f50b;border-radius:12px}',
    '.np-totals dl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin:0;padding-top:10px;border-top:1px solid var(--sp-rim,#a5c1e233)}.np-totals dl div{min-width:0}',
    '.np-totals dt{font-size:14px;color:#d2def0;margin-bottom:3px}.np-totals dd{font-size:19px;font-weight:700;overflow-wrap:anywhere;margin:0}',
    '.np-disclaimer{margin-top:16px;font-size:15px;line-height:1.35;color:#d2def0}'
  ].join("");
  function perfRender(){
    return '<style>'+PERF_CSS+'</style><main class="np-page"><header class="np-head"><div><h1>Tráfico de red</h1><p>Orange Pi · uso de la conexión, no un test de velocidad</p></div><div class="np-meta"><time class="js-clock"></time><span class="searchbox js-pill" role="status"><span class="js-pill-text">Conectando…</span></span><button type="button" class="js-open-settings">Ajustes</button></div></header>'+
      '<div class="np-body"><section class="np-timeline"><h2>Actividad en vivo</h2><p class="np-muted np-window">Historial · últimos 5 min</p>'+
      '<div class="np-rates"><div class="np-rx-color"><span>↓ Descarga</span><b class="np-rx">—</b></div><div class="np-tx-color"><span>↑ Subida</span><b class="np-tx">—</b></div></div><div class="np-plot"><div class="np-empty">Esperando las primeras mediciones</div></div></section>'+
      '<section class="np-totals"><h2>Calidad de red y diagnóstico</h2><p class="np-muted">Router, Internet y errores de la interfaz</p><section class="np-status" aria-label="Estado de red"><div class="np-state np-lan"><p class="np-kicker">Enlace local</p><strong>Esperando datos</strong><small></small></div><div class="np-state np-router"><p class="np-kicker">Router</p><strong>Sin medición</strong><small></small></div><div class="np-state np-internet"><p class="np-kicker">Internet · 1.1.1.1</p><strong>Sin medición</strong><small></small></div><div class="np-state np-errors"><p class="np-kicker">Interfaz · RX/TX</p><strong>Sin lectura</strong><small></small></div></section><dl><div><dt>Recibidos</dt><dd class="np-total-rx">—</dd></div><div><dt>Enviados</dt><dd class="np-total-tx">—</dd></div><div><dt>Enlace local</dt><dd class="np-speed">—</dd></div></dl><p class="np-disclaimer">La velocidad del enlace no es la velocidad de Internet.</p></section></div></main>';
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
    function probe(key,q){
      q=q||{};
      if(q.state==="response"){
        var sub=[numeric(q.loss_pct)?fmt(q.loss_pct,1)+"% pérdida":"",numeric(q.variation_ms)?"variación "+fmt(q.variation_ms,2)+" ms":"",numeric(q.received)&&numeric(q.sent)?q.received+"/"+q.sent+" respuestas":""].filter(Boolean).join(" · ");
        state(key,q.loss_pct>0?"warn":"ok",numeric(q.latency_ms)?fmt(q.latency_ms,2)+" ms":"Con respuesta",sub);
      }else if(q.state==="no_reply"){
        state(key,"warn","Sin respuesta",numeric(q.sent)?"0 de "+q.sent+" pings respondidos":"Sin respuesta de este destino");
      }else if(q.state==="no_target"){
        state(key,"","Sin router informado","");
      }else if(q.state==="unavailable"){
        var message=q.reason==="permission"?"El servicio no tiene permiso para ping":q.reason==="no_ping"?"No se encontró ping":q.reason==="timeout"?"Se agotó el tiempo de la prueba":"El servicio no pudo hacer la prueba";
        state(key,"","Sin medición",message);
      }else{
        state(key,"","Pendiente de lectura","");
      }
    }
    var diag=n.diagnostics||{}, link=diag.link||{};
    if(stale){
      state(".np-lan","warn","Datos sin actualizar","Último estado recibido");
      [".np-router",".np-internet",".np-errors"].forEach(function(key){state(key,"","Sin lectura reciente","");});
    }else{
      var details=[diag.interface||n.primary,iface&&iface.ip].filter(Boolean).join(" · ");
      var known=!!(iface&&typeof iface.up==="boolean");
      state(".np-lan",known?(iface.up?"ok":"warn"):"",known?(iface.up?"Interfaz activa":"Interfaz inactiva"):n.primary?"Ruta principal":"Sin datos",details);
      probe(".np-router",diag.gateway);
      probe(".np-internet",diag.internet);
      if(["errin","errout","dropin","dropout","seconds"].every(function(k){return numeric(link[k]);})){
        var issues=link.errin+link.errout+link.dropin+link.dropout;
        state(".np-errors",issues?"warn":"ok",issues?"Con incidencias":"Sin errores nuevos","Errores "+link.errin+"/"+link.errout+" · descartes "+link.dropin+"/"+link.dropout+" · "+link.seconds+" s");
      }else state(".np-errors","","Sin lectura","Esperando dos lecturas de la interfaz");
    }
    rate(el,".np-rx",n.rx_mbps);rate(el,".np-tx",n.tx_mbps);
    var now=numeric(res.updatedAt)&&!stale?res.updatedAt:Date.now()/1000, rows=netSamples.filter(function(x){return x.t>=now-300&&x.t<=now;});
    ui.set(el,".np-window",stale?"Última lectura recibida · historial de 5 min":"Uso actual · historial de 5 min");
    ui.set(el,".np-plot",plot(rows,now));
    ui.set(el,".np-total-rx",usage(n.rx_total_gb));ui.set(el,".np-total-tx",usage(n.tx_total_gb));
    ui.set(el,".np-speed",numeric(n.speed)&&n.speed>0?(n.speed>=1000?fmt(n.speed/1000,1)+" Gbps":fmt(n.speed,0)+" Mbps"):"No medido");
  }
  SP.registerScreen({id:"netmonitor",name:"Red · Rendimiento",accent:"#4fd6e6",endpoint:"system",refreshMs:5000,render:perfRender,update:perfUpdate});
  function connectivityRender(){
    return '<style>'+
      '#stage #screen-netconnect .cn-page{height:100%;box-sizing:border-box;overflow:auto;display:flex;flex-direction:column;gap:18px;padding:24px 34px 36px;color:#f5faff}'+
      '#stage #screen-netconnect .cn-head{display:flex;align-items:center;justify-content:space-between;gap:14px} #stage #screen-netconnect .cn-title{display:flex;align-items:center;gap:12px;font-size:34px;margin:0} #stage #screen-netconnect .cn-title svg{width:38px;height:38px;color:#8be5fa} #stage #screen-netconnect .cn-tools{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:flex-end}'+
      '#stage #screen-netconnect .cn-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}'+
      '#stage #screen-netconnect .cn-stat,#stage #screen-netconnect .cn-box{min-width:0;border:1px solid #9acaf24f;border-radius:21px;background:#0b2344d9} #stage #screen-netconnect .cn-stat{padding:14px 17px} #stage #screen-netconnect .cn-stat h3,#stage #screen-netconnect .cn-box h3{margin:0;font-size:22px} #stage #screen-netconnect .cn-value{margin:6px 0;font-size:35px;font-weight:760;line-height:1.1;overflow-wrap:anywhere} #stage #screen-netconnect [data-tone=ok]{color:#9defc3} #stage #screen-netconnect [data-tone=warn]{color:#ffd195} #stage #screen-netconnect [data-tone=bad]{color:#ffbdb4}'+
      '#stage #screen-netconnect .cn-detail{margin:0;color:#c8def1;font-size:17px;line-height:1.28;overflow-wrap:anywhere}'+
      '#stage #screen-netconnect .cn-bottom{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:14px;min-height:0;flex:0 1 auto;align-items:start} #stage #screen-netconnect .cn-box{display:flex;flex-direction:column;min-height:0;padding:15px 17px;gap:11px}'+
      '#stage #screen-netconnect .cn-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;gap:8px;min-height:0;overflow:auto;scrollbar-width:thin} #stage #screen-netconnect .cn-services{grid-template-columns:1fr}'+
      '#stage #screen-netconnect .cn-line{min-width:0;border:1px solid #9cccff36;background:#183658ab;padding:8px 10px;border-radius:13px;display:flex;align-items:flex-start;justify-content:space-between;gap:7px} #stage #screen-netconnect .cn-line b{display:block;font-size:18px;overflow-wrap:anywhere} #stage #screen-netconnect .cn-line small{display:block;color:#c8def1;font-size:15px;overflow-wrap:anywhere} #stage #screen-netconnect .cn-pill{font-size:16px;font-weight:700;text-align:right;color:#ccdff0}'+
      '#stage #screen-netconnect .cn-pill[data-tone=ok]{color:#9defc3} #stage #screen-netconnect .cn-pill[data-tone=warn]{color:#ffd195} #stage #screen-netconnect .cn-pill[data-tone=bad]{color:#ffbdb4} #stage #screen-netconnect .cn-main{border-color:#97e5ff96}'+
      '@media(orientation:portrait){#stage #screen-netconnect .cn-page{padding:17px 16px 28px;gap:12px} #stage #screen-netconnect .cn-title{font-size:28px} #stage #screen-netconnect .cn-summary{grid-template-columns:repeat(2,minmax(0,1fr))} #stage #screen-netconnect .cn-summary>:last-child{grid-column:1/-1} #stage #screen-netconnect .cn-bottom{display:flex;flex-direction:column;flex:0 0 auto} #stage #screen-netconnect .cn-list:not(.cn-services){grid-template-columns:repeat(2,minmax(0,1fr))}}'+
      '</style><main class="cn-page"><header class="cn-head"><h2 class="cn-title">'+SP.icons.wifi+'Red · Conectividad</h2><div class="cn-tools"><span class="js-pill"><span class="js-pill-text"></span></span><button class="js-open-settings">Ajustes</button></div></header>'+
      '<div class="cn-summary">'+
      '<section class="cn-stat"><h3>Red local</h3><div class="cn-value" data-cn="lan">—</div><p class="cn-detail" data-cn="lan-detail">Ruta principal de la Orange Pi.</p></section>'+
      '<section class="cn-stat"><h3>Internet</h3><div class="cn-value" data-cn="internet">—</div><p class="cn-detail" data-cn="internet-detail">Prueba de ping, independiente de la red local.</p></section>'+
      '<section class="cn-stat"><h3>Servicios remotos</h3><div class="cn-value" data-cn="remote">—</div><p class="cn-detail" data-cn="remote-detail">Activos según el servidor.</p></section></div>'+
      '<div class="cn-bottom"><section class="cn-box"><h3>Interfaces de red</h3><div class="cn-list" data-cn="ifaces"></div></section>'+
      '<section class="cn-box"><h3>VPN y túnel</h3><div class="cn-list cn-services" data-cn="services"></div></section></div></main>';
  }
  function connectivityUpdate(el,d,res){
    var root=el.querySelector(".cn-page"), stale=!res||res.stale||res.offline;
    var n=!stale&&d&&d.network||{}, primary=typeof n.primary==="string"?n.primary:"";
    var interfaces=Array.isArray(n.interfaces)?n.interfaces.filter(function(v){return v&&typeof v.name==="string"&&v.name;}):[];
    var services=!stale&&d&&Array.isArray(d.services)?d.services:[];
    function set(k,v,t){var node=root.querySelector('[data-cn="'+k+'"]');node.textContent=v;node.setAttribute("data-tone",t||"");}
    function data(k,v){root.querySelector('[data-cn="'+k+'"]').innerHTML=v;}
    function kind(id){if(/^wl/i.test(id))return "Wi-Fi";if(/^en|^eth/i.test(id))return "Ethernet";if(/^tailscale/i.test(id))return "Tailscale";if(/^zt/i.test(id))return "ZeroTier";if(/^docker|^br-/i.test(id))return "Docker";return "Interfaz";}
    function ip(i){return typeof i.ip==="string"&&i.ip?i.ip:"IPv4 no informada";}
    var local=interfaces.filter(function(v){return v.name===primary;})[0];
    var loss=numeric(n.loss)&&n.loss>=0&&n.loss<=100?n.loss:null;
    var latency=numeric(n.latency)&&n.latency>=0?n.latency:null;
    set("lan",stale?"Sin datos":!primary?"No informada":kind(primary)==="Interfaz"?"Ruta principal":kind(primary),local&&local.up===true?"ok":"");
    set("lan-detail",stale?"No hay una lectura reciente.":primary+(local?" · "+ip(local):"")||"El monitor no indicó una interfaz principal.");
    if(loss===100){
      set("internet","Sin respuesta","warn");set("internet-detail","El ping no respondió. Esto no confirma una caída de Internet.");
    }else if(latency!==null||loss!==null){
      set("internet",latency===null?"Responde":fmt(latency,1)+" ms",loss>0?"warn":"ok");
      set("internet-detail",loss===null?"Latencia de ping.":loss>0?fmt(loss,1)+"% de paquetes perdidos.":"Ping con respuesta, sin pérdida.");
    }else{
      set("internet","Sin prueba");set("internet-detail",stale?"No hay una lectura reciente.":"No hay una medición de ping disponible.");
    }
    var definitions=[["Tailscale",["tailscaled"]],["ZeroTier",["zerotier-one"]],["Cloudflare Tunnel",["cloudflared"]]];
    var active=0, measured=0;
    var tunnelRows=definitions.map(function(pair){
      var svc=services.filter(function(v){return v&&typeof v.name==="string"&&pair[1].indexOf(v.name.replace(/\.service$/,""))!==-1;})[0];
      var state=svc&&svc.state, label="Sin lectura", tone="";
      if(state==="active"){label="Activo";tone="ok";active++;measured++;}
      else if(state==="failed"){label="Con fallo";tone="bad";measured++;}
      else if(state==="inactive"){label="Inactivo";measured++;}
      else if(state==="activating"||state==="deactivating"){label="En transición";tone="warn";measured++;}
      return '<div class="cn-line"><b>'+ui.esc(pair[0])+'</b><span class="cn-pill" data-tone="'+tone+'">'+label+'</span></div>';
    });
    set("remote",measured?active+" / "+measured:"—");
    set("remote-detail",measured?active+" activos de "+measured+" con lectura.":"Sin lecturas de los servicios remotos.");
    interfaces.sort(function(a,b){
      function rank(v){return v.name===primary?0:kind(v.name)==="Ethernet"||kind(v.name)==="Wi-Fi"?1:v.up===true?2:3;}
      return rank(a)-rank(b)||a.name.localeCompare(b.name);
    });
    var ifaceRows=interfaces.map(function(v){
      var p=v.name===primary, label=v.up===true?"Activo":v.up===false?"Inactivo":"Sin estado";
      return '<div class="cn-line'+(p?' cn-main':'')+'"><div><b>'+ui.esc(v.name)+'</b><small>'+ui.esc((p?"Principal · ":"")+kind(v.name)+" · "+ip(v))+'</small></div><span class="cn-pill" data-tone="'+(v.up===true?"ok":"")+'">'+label+'</span></div>';
    });
    data("ifaces",ifaceRows.join("")||'<p class="cn-detail">No hay interfaces informadas en esta lectura.</p>');
    data("services",tunnelRows.join(""));
  }
  SP.registerScreen({id:"netconnect",name:"Red · Conectividad",accent:"#4fd6e6",endpoint:"system",refreshMs:5000,render:connectivityRender,update:connectivityUpdate});
})(window.SP = window.SP || {});
