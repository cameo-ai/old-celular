/* 03 · CloudMonitor Pro — Estado de la Orange Pi (datos reales vía psutil: /api/system). */
(function (SP) {
  "use strict";
  var ui = SP.ui, I = SP.icons;

  var splitStyle = "#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .grid{bottom:102px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .sidebar .illustration{height:140px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .sidebar .illus-badge{top:70%;height:29%}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .brand h1{font-size:24px;white-space:nowrap}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .sidebar .details{margin-top:8px;line-height:19px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .sidebar .side-foot{bottom:111px;padding-top:8px;line-height:17px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-view{height:100%;min-height:0}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-switch button{border:0;font:inherit;font-size:15px;cursor:pointer}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-switch .tab{padding:8px 15px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-summary{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);grid-template-rows:minmax(0,1.3fr) minmax(0,1fr);gap:16px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-view .panel{position:relative;inset:auto;width:auto;height:auto;min-width:0;min-height:0;padding:22px 25px;overflow:auto}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-view h2{font-size:26px;line-height:1.12;margin:0 0 12px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-res .row-card{height:55px;margin-top:9px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-res .row-card .ico,#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-res .row-card .ico svg{width:33px;height:33px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-res .row-card .t1,#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-res .row-card .r .ok{font-size:17px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-res .row-card .t2{font-size:14px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-cpu .js-cpu{display:flex;align-items:center;gap:22px;margin:0;min-height:148px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-cpu .donut-wrap{margin:0;width:146px;height:146px;flex:none}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-cpu .donut-wrap svg,#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-cpu .donut-wrap .center{width:146px;height:146px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-cpu .donut-wrap .center b{font-size:32px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-cpu .legend{flex:1;min-width:0}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-net .st{padding:2px 0;margin-top:5px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-net .st .v{font-size:17px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-metrics .wide-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;padding-top:4px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-metrics .wide-cols>div{margin:0;padding:0;border:0}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-metrics .wide-cols>div:last-child{grid-column:1 / -1}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-metrics .wide-cols .v{font-size:18px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-metrics .wide-cols .cm-os{max-width:none;white-space:normal;overflow-wrap:anywhere;font-size:16px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-thermal>.panel{height:100%}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-thermal .cm-caption{color:var(--text-2);font-size:15px;margin:0 0 20px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-thermal .js-temps{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-thermal .temp-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:9px 14px;margin:0;padding:12px 16px;background:var(--sp-chip,#8db5f21a);border-radius:15px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-thermal .temp-row .n{width:auto;white-space:normal;font-size:17px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-thermal .temp-row .v{width:auto;grid-column:2;grid-row:1;font-size:21px}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-thermal .temp-row .bar{grid-column:1 / -1;height:7px;margin:0}\n#stage :is(#screen-cloudmonitor,#screen-cloudtemps) .cm-thermal .js-temps>p{grid-column:1 / -1}\n";

  function monitorShell(title, logo, grid) {
    return ui.shell({
      title: title,
      logo: logo,
      selectorIcon: I.server,
      selector: "Orange Pi",
      illustration: ui.illus("cloudmonitor"),
      badge: true,
      grid: grid
    }).replace('<div class="tabs"></div>',
      '<div class="tabs cm-switch"><button class="tab js-open-settings" type="button">Ajustes</button></div>');
  }

  function render() {
    return monitorShell("CloudMonitor Pro", I.cloud, '<style>' + splitStyle + '</style>' +
      '<section class="cm-view cm-summary" aria-label="Resumen del servidor">' +
        '<section class="panel cm-res"><h2>Recursos del servidor</h2><div class="js-res"></div></section>' +
        '<section class="panel cm-cpu"><h2>Uso de CPU</h2><div class="js-cpu"></div></section>' +
        '<section class="panel cm-net"><h2>Tráfico de red</h2><div class="stat-list js-net"></div></section>' +
        '<section class="panel cm-metrics"><h2>Métricas del sistema</h2><div class="wide-cols js-misc"></div></section>' +
      '</section>');
  }

  var temperaturesStyle=[
    '#stage #screen-cloudtemps .tp-page{height:100%;min-height:0;display:flex;flex-direction:column;color:#f5f9ff;font-variant-numeric:tabular-nums}',
    '.tp-head{height:132px;flex:none;padding:23px 34px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--sp-rim,#b2d3ff42);gap:20px}',
    '.tp-title{display:flex;align-items:center;min-width:0;gap:22px}.tp-mark{display:grid;place-items:center;width:59px;height:59px;flex:none;border-radius:19px;background:var(--sp-control,#23446e)}',
    '.tp-mark svg{width:34px;height:34px}.tp-title h1{font-size:37px;line-height:1.07;letter-spacing:-.6px;margin:0 0 6px}.tp-count{font-size:21px;color:#d7e7fa;white-space:nowrap}',
    '.tp-tools{display:flex;align-items:center;gap:13px;white-space:nowrap}.tp-tools time{font-size:21px;font-weight:650;border-left:1px solid var(--sp-rim,#b2d3ff75);padding-left:17px;margin-left:4px}',
    '#stage #screen-cloudtemps .tp-tools .js-open-settings{font:inherit;font-size:20px;font-weight:630;border:1px solid var(--sp-rim,#b2d3ff62);background:#0a234749;min-height:49px;white-space:nowrap;padding:8px 17px}',
    '.tp-tools .js-open-settings svg{width:20px;height:20px;vertical-align:-4px;margin-right:5px}',
    '#stage #screen-cloudtemps .tp-tools .sp-top-controls{position:static;flex-wrap:nowrap;margin:0;padding:0}',
    '#stage #screen-cloudtemps .tp-tools .sp-top-controls>button{background:#0a234749!important;border:1px solid var(--sp-rim,#b2d3ff62)!important;margin:0 4px;color:#f5f9ff!important;font-size:20px!important;min-height:50px;padding:7px 17px!important}',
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


  function row(icon, title, sub, pct, right) {
    var critical=title==="Procesador"?95:90, warning=title==="Procesador"?85:80;
    var color=pct>=critical?"#ef5350":pct>=warning?"#e9b949":"#39b981";
    return '<div class="row-card" style="border-left:4px solid ' + color + '"><span class="ico">' + icon + '</span><div><div class="t1">' + title + '</div>' +
      ui.bar(pct, color) + '<div class="t2">' + sub + '</div></div><div class="r">' + right + "</div></div>";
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

  function update(el, d) {
    var svcs = d.services || [];
    var up = svcs.filter(function (s) { return s.state === "active"; }).length;
    var down = svcs.filter(function (s) { return s.state === "inactive" || s.state === "failed"; }).length;
    var temps = (d.temperatures || []).slice().sort(function (a, b) { return b.celsius - a.celsius; });
    var tmax = temps.length ? temps[0].celsius : null;
    var root = (d.disks || []).filter(function (x) { return x.mount === "/"; })[0] || (d.disks || [])[0];

    ui.set(el, ".js-selector", ui.esc(d.hostname));
    ui.set(el, ".js-badge", tmax != null ? ui.num(tmax) + "<small>°C</small>" : ui.num(d.cpu.percent) + "<small>% CPU</small>");
    ui.set(el, ".js-big", svcs.length ? up + " / " + svcs.length : ui.num(d.cpu.percent) + "<small>%</small>");
    var count=el.querySelector(".js-big");
    if(count)count.setAttribute("aria-label",svcs.length ? up+" de "+svcs.length+" servicios activos" : "Uso de CPU");
    var allOk = svcs.length > 0 && up === svcs.length;
    ui.set(el, ".js-status", allOk ? 'Estado: <span class="c-ok">Operativo</span>' : 'Estado: <span class="c-warn">' + down + (down === 1 ? " servicio caído" : " servicios caídos") + "</span>");
    ui.set(el, ".js-details",
      "<div>Equipo: " + ui.esc(d.hostname) + " (" + ui.esc(d.arch) + ")</div>" +
      "<div>Encendido: " + ui.duration(d.uptime_s) + "</div>" +
      (d.cpu.load ? "<div>Carga media: " + d.cpu.load.join(" · ") + "</div>" : "") +
      "");
    ui.set(el, ".js-foot", !allOk ? "Hay servicios detenidos. Revisa el servidor." : up === svcs.length ? "Servicios vigilados: todos operativos." : "Servidor en línea. Algunos servicios no se pudieron consultar.");


    ui.set(el, ".js-res",
      row(I.cpu, "Procesador", d.cpu.cores + " núcleos" + (d.cpu.freq_mhz ? " · " + d.cpu.freq_mhz + " MHz" : ""), d.cpu.percent, '<span class="ok">' + ui.num(d.cpu.percent) + "%</span><br>CPU") +
      row(I.memory, "Memoria RAM", ui.num(d.memory.used_gb, 1) + " GB de " + ui.num(d.memory.total_gb, 1) + " GB", d.memory.percent, '<span class="ok">' + ui.num(d.memory.percent) + "%</span><br>en uso") +
      (root ? row(I.disk, "Disco " + ui.esc(root.mount), ui.num(root.used_gb) + " GB de " + ui.num(root.total_gb) + " GB · " + ui.esc(root.fstype), root.percent, '<span class="ok">' + ui.num(root.percent) + "%</span><br>usado") : ""));

    var cores = d.cpu.per_core || [];
    ui.set(el, ".js-cpu", ui.donut([{ v: d.cpu.percent, color: "#4fd6e6" }],{ value: ui.num(d.cpu.percent) + "%", label: d.cpu.cores + " núcleos" }) +
      '<div class="legend"><div><i style="background:#4fd6e6"></i>Núcleo más cargado<span class="lv">' + (cores.length ? ui.num(Math.max.apply(null, cores)) + "%" : "—") + "</span></div>" +
      '<div><i style="background:#a78bfa"></i>Carga (1 min)<span class="lv">' + (d.cpu.load ? d.cpu.load[0] : "—") + "</span></div></div>");

    var n = d.network || {};
    var st = function (icon, k, v) { return '<div class="st">' + icon + '<div><div class="k">' + k + '</div><div class="v">' + v + "</div></div></div>"; };
    ui.set(el, ".js-net",
      st(I.down, "Tráfico entrante", n.rx_mbps == null ? "midiendo…" : ui.num(n.rx_mbps, 2) + " Mbps") +
      st(I.up, "Tráfico saliente", n.tx_mbps == null ? "midiendo…" : ui.num(n.tx_mbps, 2) + " Mbps") +
      st(I.network, "Total recibido / enviado", ui.num(n.rx_total_gb, 1) + " / " + ui.num(n.tx_total_gb, 1) + " GB"));

    ui.set(el, ".js-misc",
      "<div>" + I.process + '<div><div class="k">Procesos</div><div class="v">' + d.processes + "</div></div></div>" +
      "<div>" + I.memory + '<div><div class="k">Swap en uso</div><div class="v">' + '<span style="color:' + (d.memory.swap_percent>=90?"#ef5350":d.memory.swap_percent>=70?"#e9b949":"#39b981") + '">' + ui.num(d.memory.swap_percent) + "%</span></div></div></div>" +
      "<div>" + I.server + '<div><div class="k">Sistema</div><div class="v cm-os">' + ui.esc(d.os) + "</div></div></div>");

    ui.set(el, ".js-svc", svcs.length ?
      '<table class="tbl"><tr><th>Servicio</th><th>Estado</th><th style="text-align:right">Grupo</th></tr>' +
      svcs.slice().sort(function(a,b){return group(a.name).localeCompare(group(b.name));}).map(function (s) {
        return "<tr><td>" + ui.esc(s.name) + "</td><td>" + stateCell(s.state) + '</td><td style="text-align:right;color:var(--text-3)">' + ui.esc(group(s.name)) + '</td></tr>';
      }).join("") + "</table>" :
      '<p class="c-dim" style="margin-top:12px">No hay servicios configurados (SMARTPANEL_SERVICES).</p>');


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
