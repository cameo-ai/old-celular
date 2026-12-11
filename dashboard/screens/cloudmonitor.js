/* 03 · CloudMonitor Pro — Estado de la Orange Pi (datos reales vía psutil: /api/system). */
(function (SP) {
  "use strict";
  var ui = SP.ui, I = SP.icons;

  var monitorStyle=[
    '#stage #screen-cloudmonitor .cm-new{height:100%;min-height:0;display:flex;flex-direction:column;color:#f5f9ff;font-variant-numeric:tabular-nums}',
    '.cm-new .tp-head{border-bottom:0}.cm-new .tp-count .js-pill{display:inline;padding:0;margin:0;border:0;background:none;color:inherit;font:inherit}',
    '.cm-new .tp-count .js-pill.warn{color:#ffdfaa}.cm-new .tp-count .js-pill.err{color:#ffc2b5}',
    '.cm-body{padding:0 27px 64px;min-height:0;flex:1;display:grid;grid-template-rows:66px minmax(0,1fr) minmax(0,1fr);gap:24px}',
    '.cm-state-bar,.cm-card{min-width:0;border:1px solid var(--sp-rim,#94b9ed5b);border-radius:23px;background:var(--sp-card,#142f52eb)}',
    '.cm-state-bar{display:flex;align-items:center;gap:29px;padding:10px 28px;background:var(--sp-control,#1e4069);font-size:22px}',
    '.cm-state-label{display:flex;align-items:center;gap:13px;font-size:25px;color:#d4e1f3}',
    '.cm-state-label::before{content:"";width:14px;height:14px;border-radius:50%;flex:none;background:currentColor}',
    '.cm-state-label[data-state=ok]{color:#82efad}.cm-state-label[data-state=warn]{color:#ffdc9a}',
    '.cm-svc-count{border-left:1px solid var(--sp-rim,#abd0ff6d);padding-left:29px}.cm-uptime{margin-left:auto;white-space:nowrap}',
    '.cm-resources,.cm-bottom{display:grid;gap:18px;min-width:0;min-height:0}.cm-resources{grid-template-columns:repeat(4,minmax(0,1fr))}.cm-bottom{grid-template-columns:repeat(2,minmax(0,1fr))}',
    '.cm-card{padding:20px 24px;display:flex;flex-direction:column;justify-content:center;background:linear-gradient(120deg,#8ec6ff13,transparent 55%),var(--sp-card,#142f52eb)}',
    '.cm-card h2{display:flex;align-items:center;gap:13px;font-size:25px;letter-spacing:-.3px;margin:0;color:#f3f8fe;line-height:1.13}',
    '.cm-card h2 svg{width:37px;height:37px;flex:none;color:#b6f0fd}.cm-card h2 svg path,.cm-card h2 svg rect{vector-effect:non-scaling-stroke}',
    '.cm-metric{margin:12px 0 4px 49px;font-weight:720;font-size:61px;letter-spacing:-1.8px;line-height:1.05;white-space:nowrap;color:#e8f5ff}',
    '.cm-detail{margin-left:49px;color:#d6e6fa;font-size:18px;min-height:22px}.cm-critical{color:#ffc4b6}',
    '.cm-bottom .cm-card{justify-content:flex-start}.cm-bottom dl{display:grid;grid-template-columns:1fr 1fr 1.48fr;margin:22px 0 0}',
    '.cm-bottom dl div{min-width:0;padding:0 14px}.cm-bottom dl div:first-child{padding-left:5px}.cm-bottom dl div+div{border-left:1px solid var(--sp-rim,#abd0ff65)}',
    '.cm-bottom dt{color:#dfebfa;font-size:19px;line-height:1.19;margin-bottom:8px}.cm-bottom dd{font-size:32px;font-weight:695;line-height:1.13;margin:0;white-space:nowrap}',
    '.cm-bottom .cm-os{white-space:normal;font-size:21px;letter-spacing:-.1px;overflow-wrap:anywhere}',
    '@media(max-width:1300px){.cm-card h2{font-size:22px;gap:10px}.cm-card h2 svg{width:30px;height:30px}.cm-metric,.cm-detail{margin-left:40px}.cm-detail{font-size:16px}.cm-bottom dd{font-size:25px}.cm-bottom dt{font-size:16px}}',
    '@media(orientation:portrait){.cm-body{padding-bottom:44px;gap:20px}}'
  ].join("");

  function monitorMetric(icon,title,key){
    return '<section class="cm-card"><h2>'+icon+title+'</h2><p class="cm-metric cm-'+key+'">—</p><p class="cm-detail cm-'+key+'-detail"></p></section>';
  }
  function monitorStat(label,key){
    return '<div><dt>'+label+'</dt><dd class="cm-'+key+'">—</dd></div>';
  }
  function render() {
    return '<style>'+monitorStyle+'</style><main class="tp-page cm-new" aria-label="Estado de la Orange Pi">'+
      '<header class="tp-head"><div class="tp-title"><div><h1>CloudMonitor Pro</h1><p class="tp-count">Orange Pi · <span class="js-pill"><span class="js-pill-text">Consultando…</span></span></p></div></div>'+
      '<div class="tp-tools"><button class="js-open-settings" type="button">'+(I.gear||I.settings||"")+'Ajustes</button><time class="js-clock"></time></div></header>'+
      '<div class="cm-body"><section class="cm-state-bar" aria-label="Estado de servicios"><b class="cm-state-label">Consultando</b><span class="cm-svc-count">Servicios activos: —</span><span class="cm-uptime">Encendido: —</span></section>'+
      '<div class="cm-resources">'+monitorMetric(I.cpu,"Procesador","cpu")+monitorMetric(I.memory,"Memoria RAM","ram")+monitorMetric(I.disk,"Disco","disk")+monitorMetric(I.therm,"Temperatura máxima","heat")+'</div>'+
      '<div class="cm-bottom"><section class="cm-card" aria-label="Red"><h2>'+I.network+'Red</h2><dl>'+monitorStat("Entrada","rx")+monitorStat("Salida","tx")+monitorStat("Total recibido / enviado","totals")+'</dl></section>'+
      '<section class="cm-card" aria-label="Sistema"><h2>'+(I.gear||I.settings||I.server)+'Sistema</h2><dl>'+monitorStat("Procesos","processes")+monitorStat("Swap","swap")+monitorStat("Sistema operativo","os")+'</dl></section></div></div></main>';
  }

  function monitorNum(v,places) {
    return typeof v==="number"&&isFinite(v)?v.toFixed(places).replace(".",","):null;
  }
  function monitorText(el,cls,value){
    el.querySelector(".cm-"+cls).textContent=value===null||typeof value==="undefined"?"—":value;
  }
  function monitorUnit(v,unit,places){
    var s=monitorNum(v,places);return s===null?null:s+" "+unit;
  }
  function monitorUsed(used,total,places){
    var a=monitorNum(used,places),b=monitorNum(total,places);return a===null||b===null?null:a+" de "+b+" GB";
  }
  function monitorFlow(v){
    return monitorNum(v,0)===null||v<0?null:v<1?monitorUnit(v*1000,"kbps",0):monitorUnit(v,"Mbps",1);
  }
  function update(el,d,res){
    d=d||{};res=res||{};
    var svcs=Array.isArray(d.services)?d.services.filter(Boolean):[];
    var active=svcs.filter(function(s){return s.state==="active";}).length, status=el.querySelector(".cm-state-label");
    var stale=res.stale||res.offline, ok=!stale&&svcs.length>0&&active===svcs.length;
    status.dataset.state=ok?"ok":stale||svcs.length?"warn":"";
    status.textContent=stale?"Sin actualizar":ok?"Operativo":svcs.length?"Revisar servicios":"Sin datos de servicios";
    monitorText(el,"svc-count","Servicios activos: "+(svcs.length?active+" de "+svcs.length:"—"));
    monitorText(el,"uptime","Encendido: "+(monitorNum(d.uptime_s,0)===null?"—":ui.duration(d.uptime_s)));
    var cpu=d.cpu||{},mem=d.memory||{},net=d.network||{};
    var disks=Array.isArray(d.disks)?d.disks.filter(Boolean):[],disk=disks.filter(function(x){return x.mount==="/";})[0]||disks[0]||{};
    var sensors=(Array.isArray(d.temperatures)?d.temperatures:[]).filter(function(x){return x&&monitorNum(x.celsius,0)!==null;}).sort(function(a,b){return b.celsius-a.celsius;});
    var hot=sensors[0];
    monitorText(el,"cpu",monitorUnit(cpu.percent,"%",0));monitorText(el,"cpu-detail",[monitorUnit(cpu.cores,cpu.cores===1?"núcleo":"núcleos",0),monitorUnit(cpu.freq_mhz,"MHz",0)].filter(Boolean).join(" · "));
    monitorText(el,"ram",monitorUnit(mem.percent,"%",0));monitorText(el,"ram-detail",monitorUsed(mem.used_gb,mem.total_gb,1)||"");
    monitorText(el,"disk",monitorUnit(disk.percent,"%",0));monitorText(el,"disk-detail",monitorUsed(disk.used_gb,disk.total_gb,0)||"");
    monitorText(el,"heat",hot?monitorUnit(hot.celsius,"°C",0):null);el.querySelector(".cm-heat").classList.toggle("cm-critical",!!(hot&&hot.celsius>=(hot.chip==="nvme"?75:80)));
    monitorText(el,"heat-detail","");
    monitorText(el,"rx",monitorFlow(net.rx_mbps));monitorText(el,"tx",monitorFlow(net.tx_mbps));
    var rx=monitorNum(net.rx_total_gb,1),tx=monitorNum(net.tx_total_gb,1);
    monitorText(el,"totals",rx===null&&tx===null?null:(rx===null?"—":rx)+" / "+(tx===null?"—":tx)+" GB");
    monitorText(el,"processes",monitorNum(d.processes,0));monitorText(el,"swap",monitorUnit(mem.swap_percent,"%",0));
    monitorText(el,"os",typeof d.os==="string"&&d.os?d.os:null);
  }


  var temperaturesStyle=[
    '#stage #screen-cloudtemps .tp-page{height:100%;min-height:0;display:flex;flex-direction:column;color:#f5f9ff;font-variant-numeric:tabular-nums}',
    '.tp-head{height:132px;flex:none;padding:23px 34px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--sp-rim,#b2d3ff42);gap:20px}',
    '.tp-title{display:flex;align-items:center;min-width:0;gap:22px}.tp-mark{display:grid;place-items:center;width:59px;height:59px;flex:none;border-radius:19px;background:var(--sp-control,#23446e)}',
    '.tp-mark svg{width:34px;height:34px}.tp-title h1{font-size:37px;line-height:1.07;letter-spacing:-.6px;margin:0 0 6px}.tp-count{font-size:21px;color:#d7e7fa;white-space:nowrap}',
    '.tp-tools{display:flex;align-items:center;gap:13px;white-space:nowrap}.tp-tools time{font-size:21px;font-weight:650;border-left:1px solid var(--sp-rim,#b2d3ff75);padding-left:17px;margin-left:4px}',
    '#stage :is(#screen-cloudtemps,#screen-cloudmonitor) .tp-tools .js-open-settings{font:inherit;font-size:20px;font-weight:630;border:1px solid var(--sp-rim,#b2d3ff62);background:#0a234749;min-height:49px;white-space:nowrap;padding:8px 17px}',
    '.tp-tools .js-open-settings svg{width:20px;height:20px;vertical-align:-4px;margin-right:5px}',
    '#stage :is(#screen-cloudtemps,#screen-cloudmonitor) .tp-tools .sp-top-controls{position:static;flex-wrap:nowrap;margin:0;padding:0}',
    '#stage :is(#screen-cloudtemps,#screen-cloudmonitor) .tp-tools .sp-top-controls>button{background:#0a234749!important;border:1px solid var(--sp-rim,#b2d3ff62)!important;margin:0 4px;color:#f5f9ff!important;font-size:20px!important;min-height:50px;padding:7px 17px!important}',
    '.tp-page>.searchbox{margin:0 33px 0 auto}.tp-page>.searchbox:not(.warn):not(.err){display:none}',
    '.tp-content{display:grid;grid-template-columns:minmax(0,30.3fr) minmax(0,69.7fr);grid-gap:18px;padding:37px 26px 61px;flex:1;min-height:0}',
    '.tp-card{border:1px solid var(--sp-rim,#9bbff066);border-radius:26px;background:var(--sp-card,#152c50e9);min-width:0;min-height:0}',
    '.tp-hero{padding:36px 31px 30px;display:flex;flex-direction:column;justify-content:space-between}',
    '.tp-eyebrow{color:#d9e9fa;font-size:21px;line-height:1.1;letter-spacing:.7px;font-weight:720;text-transform:uppercase}',
    '.tp-value{margin:23px 0 8px;color:#a9f5ff;font-size:clamp(70px,6.55vw,114px);font-weight:720;line-height:1.12;letter-spacing:-.055em;white-space:nowrap}.tp-value small{font-size:.77em;font-weight:650;letter-spacing:-.035em}',
    '.tp-hot-name{font-size:40px;font-weight:680;overflow-wrap:anywhere}.tp-facts{padding-top:27px;border-top:1px solid var(--sp-rim,#b2d3ff82);display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);margin:0}',
    '.tp-facts div+div{border-left:1px solid var(--sp-rim,#b2d3ff62);padding-left:20px}.tp-facts dt{font-size:20px;color:#d8e8f9;margin:0 0 8px}.tp-facts dd{font-size:32px;margin:0;font-weight:695;white-space:nowrap}',
    '.tp-board{padding:22px 17px 24px;display:flex;flex-direction:column}.tp-board h2{font-size:31px;line-height:1.12;margin:0 8px 22px;letter-spacing:-.35px}',
    '.tp-groups{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px;align-items:stretch;min-height:0;flex:1;overflow:auto}',
    '.tp-group{min-width:0;border:1px solid var(--sp-rim,#a6caff4f);border-radius:18px;overflow:hidden;background:linear-gradient(135deg,#8dbaf110,#9cc2fa03);min-height:100%;margin:0}',
    '.tp-group h3{display:flex;align-items:center;gap:12px;margin:0;padding:20px 15px;background:var(--sp-chip,#94bcff19);font-size:23px;border-bottom:1px solid var(--sp-rim,#9bbff036);overflow-wrap:anywhere}',
    '.tp-group h3 svg{width:31px;height:31px;flex:none}.tp-group dl{margin:0 15px 11px}.tp-reading{min-height:70px;display:flex;justify-content:space-between;align-items:center;gap:8px;border-bottom:1px solid var(--sp-rim,#b4d0f559)}',
    '.tp-reading dt{color:#e5effc;font-size:19px;overflow-wrap:anywhere;min-width:0}.tp-reading dd{margin:0;font-size:20px;font-weight:680;white-space:nowrap}.tp-reading .tp-urgent{color:#ffb8ad}.tp-value.tp-urgent{color:#ffb8ad}',
    '.tp-empty{grid-column:1/-1;align-self:center;text-align:center;color:#d7e7fa;font-size:21px;padding:22px}',
    '@media(max-width:1279px){.tp-value{font-size:92px}}',
    '@media(orientation:portrait){.tp-head{height:111px}.tp-content{padding-top:26px;padding-bottom:40px}}'
  ].join("");
  function renderTemperatures() {
    return '<style>'+temperaturesStyle+'</style><main class="tp-page" aria-label="Temperaturas de la Orange Pi">'+
      '<header class="tp-head"><div class="tp-title"><span class="tp-mark" aria-hidden="true">'+I.therm+'</span><div><h1>Temperaturas</h1><p class="tp-count">Orange Pi · Consultando sensores</p></div></div>'+
      '<div class="tp-tools"><button class="js-open-settings" type="button">'+(I.gear||I.settings||"")+'Ajustes</button><time class="js-clock"></time></div></header>'+
      '<span class="searchbox js-pill tp-stale" role="status"><span class="js-pill-text">Consultando…</span></span>'+
      '<div class="tp-content"><section class="tp-card tp-hero" aria-label="Resumen de sensores"><div><h2 class="tp-eyebrow">Sensor más caliente</h2><div class="tp-value">—</div><p class="tp-hot-name"></p></div>'+
      '<dl class="tp-facts"><div><dt>Mínima</dt><dd class="tp-min">—</dd></div><div><dt>Diferencia</dt><dd class="tp-delta">—</dd></div></dl></section>'+
      '<section class="tp-card tp-board"><h2>Sensores por componente</h2><div class="tp-groups"><p class="tp-empty">Consultando sensores…</p></div></section></div></main>';
  }

  var knownSensors={
    bigcore0_thermal:["CPU Big 0","Procesador",0],bigcore1_thermal:["CPU Big 1","Procesador",1],littlecore_thermal:["CPU Little","Procesador",2],
    soc_thermal:["SoC","Placa",0],center_thermal:["Centro","Placa",1],gpu_thermal:["GPU Mali","Aceleradores",0],npu_thermal:["NPU","Aceleradores",1],nvme:["NVMe","Almacenamiento",0]
  };
  function tempNumber(v){return v.toFixed(1).replace(".",",");}
  function temperaturesUpdate(el,d,res) {
    var sensors=(Array.isArray(d.temperatures)?d.temperatures:[]).filter(function(t){return t&&typeof t.celsius==="number"&&isFinite(t.celsius);}).map(function(t){
      var chip=typeof t.chip==="string"?t.chip.toLowerCase():"";
      var known=Object.prototype.hasOwnProperty.call(knownSensors,chip)?knownSensors[chip]:null;
      var label=typeof t.sensor==="string"&&t.sensor.trim()?t.sensor.trim():t.chip||"Sensor";
      var group=known?known[1]:/nvme|ssd|sata|drivetemp/.test(chip)?"Almacenamiento":/cpu|core/.test(chip)?"Procesador":/gpu|npu/.test(chip)?"Aceleradores":"Otros";
      return {v:t.celsius,label:known?known[0]:label,group:group,order:known?known[2]:99,urgent:t.celsius>=(group==="Almacenamiento"?75:80)};
    }).sort(function(a,b){return b.v-a.v;});
    var count=el.querySelector(".tp-count"),hot=sensors[0],min=sensors[sensors.length-1];
    var stale=res&&(res.offline||res.stale), total=sensors.length;
    count.textContent="Orange Pi · "+total+(total===1?" sensor":" sensores")+(stale?" · Última lectura":"");
    ui.set(el,".tp-value",hot?tempNumber(hot.v)+' <small>°C</small>':"—");
    el.querySelector(".tp-value").classList.toggle("tp-urgent",!!(hot&&hot.urgent));
    el.querySelector(".tp-hot-name").textContent=hot?hot.label:"";
    ui.set(el,".tp-min",min?tempNumber(min.v)+" °C":"—");
    ui.set(el,".tp-delta",total>1?tempNumber(hot.v-min.v)+" °C":"—");
    var groups=["Procesador","Placa","Aceleradores","Almacenamiento","Otros"].map(function(g){
      var rows=sensors.slice(1).filter(function(t){return t.group===g;}).sort(function(a,b){return a.order-b.order||b.v-a.v;});
      if(!rows.length)return "";
      return '<section class="tp-group"><h3>'+I.cpu+g+'</h3><dl>'+rows.map(function(t){
        return '<div class="tp-reading"><dt>'+ui.esc(t.label)+'</dt><dd'+(t.urgent?' class="tp-urgent"':'')+'>'+tempNumber(t.v)+' °C</dd></div>';
      }).join("")+'</dl></section>';
    }).join("");
    ui.set(el,".tp-groups",groups||'<p class="tp-empty">'+(total?"No se detectaron otros sensores":"No hay lecturas disponibles")+'</p>');
  }


  function group(name) {
    if (/^(nginx|php|mariadb)/.test(name)) return "Web / BD";
    if (/^(crowdsec|fail2ban|auditd|canary)/.test(name)) return "Seguridad";
    if (/^(cloudflared|tailscaled|zerotier|ssh)/.test(name)) return "Red";
    if (/^(snap.nextcloud|smbd|syncthing|smartmontools)/.test(name)) return "Almacenamiento";
    if (/^(nara|ollama)/.test(name)) return "IA";
    if (/^(docker|containerd)/.test(name)) return "Docker";
    if (/^(pihole|postfix)/.test(name)) return "Comunicaciones";
    return "Aplicaciones";
  }

  function stateCell(s) {
    if (s === "active") return '<span class="c-ok">Activo</span>';
    if (s === "inactive" || s === "failed") return '<span class="c-err">' + (s === "failed" ? "Error" : "Detenido") + "</span>";
    if (s === "activating" || s === "reloading") return '<span class="c-warn">Iniciando</span>';
    return '<span class="c-dim">' + ui.esc(s) + "</span>";
  }

  function servicesRender() {
    return '<style>#screen-cloudservices .svc-page{padding:28px 32px 70px;height:100%;box-sizing:border-box;display:flex;flex-direction:column;gap:16px}#screen-cloudservices .svc-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;flex:1;min-height:0}#screen-cloudservices .svc-group{background:#203141;border:1px solid #34495b;border-radius:14px;padding:12px 14px;overflow:auto}#screen-cloudservices .svc-line{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:15px;line-height:25px}#screen-cloudservices .svc-line span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#screen-cloudservices .svc-group h3{font-size:18px;margin:0 0 8px;color:#a8cce8}</style><div class="svc-page"><div style="display:flex;align-items:center;justify-content:space-between"><h1 style="font-size:32px;margin:0">Servicios · Orange Pi</h1><div class="svc-summary" style="font-size:23px">Consultando…</div></div><div class="svc-grid"></div></div>';
  }
  function servicesUpdate(el,d) {
    var list=d.services||[], active=list.filter(function(s){return s.state==="active";}).length, failed=list.filter(function(s){return s.state==="failed";}).length, stopped=list.filter(function(s){return s.state==="inactive";}).length;
    ui.set(el,".svc-summary",'<span class="c-ok">'+active+' activos</span> · '+stopped+' detenidos · '+failed+' errores · '+(list.length-active-failed-stopped)+' otros');
    var groups=["Web / BD","Seguridad","Red","Almacenamiento","IA","Docker","Comunicaciones","Aplicaciones"];
    ui.set(el,".svc-grid",groups.map(function(g){return '<div class="svc-group"><h3>'+ui.esc(g)+'</h3>'+list.filter(function(s){return group(s.name)===g;}).map(function(s){return '<div class="svc-line"><span>'+ui.esc(s.name.replace(/^snap.nextcloud\\./,"Nextcloud ").replace("crowdsec-firewall-bouncer","CrowdSec firewall"))+'</span>'+stateCell(s.state)+'</div>';}).join("")+'</div>';}).join(""));
  }
  SP.registerScreen({id:"cloudservices",name:"Servicios Orange Pi",accent:"#4fd6e6",endpoint:"system",refreshMs:5000,render:servicesRender,update:servicesUpdate});
  SP.registerScreen({
    id: "cloudtemps", name: "Temperaturas", accent: "#4fd6e6",
    endpoint: "system", refreshMs: 5000, render: renderTemperatures, update: temperaturesUpdate
  });
  SP.registerScreen({
    id: "cloudmonitor", name: "CloudMonitor Pro", accent: "#4fd6e6",
    endpoint: "system", refreshMs: 5000,
    render: render, update: update
  });
})(window.SP = window.SP || {});
