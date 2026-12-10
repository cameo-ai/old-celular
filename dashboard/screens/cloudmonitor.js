/* 03 · CloudMonitor Pro — Estado de la Orange Pi (datos reales vía psutil: /api/system). */
(function (SP) {
  "use strict";
  var ui = SP.ui, I = SP.icons;

  function render() {
    var grid =
      '<div class="col-l">' +
        '<div class="panel p-list"><h2>Recursos del servidor</h2><div class="js-res"></div></div>' +
        '<div class="panel p-a"><h2>Uso de CPU</h2><div class="js-cpu"></div></div>' +
        '<div class="panel p-b"><h2>Tráfico de Red</h2><div class="stat-list js-net"></div></div>' +
        '<div class="panel p-wide"><h2>Métricas del sistema</h2><div class="wide-cols js-misc"></div></div>' +
      "</div>" +
      '<div class="col-r">' +
        '<div class="panel p-table"><h2>Estado de Servicios</h2><div class="js-svc" style="max-height:190px;overflow:auto;touch-action:pan-y"></div></div>' +
        '<div class="panel p-diag glow"><h2>Temperaturas</h2><div class="js-temps"></div></div>' +
      "</div>";
    return ui.shell({
      title: "CloudMonitor Pro",
      logo: I.cloud,
      selectorIcon: I.server,
      selector: "Orange Pi",
      illustration: ui.illus("cloudmonitor"),
      badge: true,
      tabs: ["Servidores", "Instancias", "Red y Tráfico", "Almacenamiento", "Métricas", "Ajustes"],
      grid: grid
    });
  }

  function row(icon, title, sub, pct, right) {
    return '<div class="row-card"><span class="ico">' + icon + '</span><div><div class="t1">' + title + '</div>' +
      ui.bar(pct, ui.levelColor(pct)) + '<div class="t2">' + sub + '</div></div><div class="r">' + right + "</div></div>";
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
    var allOk = down === 0;
    ui.set(el, ".js-status", allOk ? 'Estado: <span class="c-ok">Operativo</span>' : 'Estado: <span class="c-warn">' + down + (down === 1 ? " servicio caído" : " servicios caídos") + "</span>");
    ui.set(el, ".js-details",
      "<div>Equipo: " + ui.esc(d.hostname) + " (" + ui.esc(d.arch) + ")</div>" +
      "<div>Encendido: " + ui.duration(d.uptime_s) + "</div>" +
      (d.cpu.load ? "<div>Carga media: " + d.cpu.load.join(" · ") + "</div>" : "") +
      "");
    ui.set(el, ".js-foot", !allOk ? "Hay servicios detenidos. Revisa el servidor." : up === svcs.length ? "Todos los servicios vigilados están operativos." : "Servidor en línea. Algunos servicios no se pudieron consultar.");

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
      "<div>" + I.memory + '<div><div class="k">Swap en uso</div><div class="v">' + ui.num(d.memory.swap_percent) + "%</div></div></div>" +
      "<div>" + I.server + '<div><div class="k">Sistema</div><div class="v" style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:120px">' + ui.esc(d.os) + "</div></div></div>");

    ui.set(el, ".js-svc", svcs.length ?
      '<table class="tbl"><tr><th>Servicio</th><th>Estado</th><th style="text-align:right">Grupo</th></tr>' +
      svcs.slice().sort(function(a,b){return group(a.name).localeCompare(group(b.name));}).map(function (s) {
        return "<tr><td>" + ui.esc(s.name) + "</td><td>" + stateCell(s.state) + '</td><td style="text-align:right;color:var(--text-3)">' + ui.esc(group(s.name)) + '</td></tr>';
      }).join("") + "</table>" :
      '<p class="c-dim" style="margin-top:12px">No hay servicios configurados (SMARTPANEL_SERVICES).</p>');

    ui.set(el, ".js-temps", temps.length ? temps.map(function (t) {
      var pct = Math.min(100, t.celsius / 90 * 100);
      return '<div class="temp-row"><span class="n">' + ui.esc(({soc_thermal:"SoC",bigcore0_thermal:"CPU Big 0",bigcore1_thermal:"CPU Big 1",littlecore_thermal:"CPU Little",center_thermal:"Centro",gpu_thermal:"GPU Mali",npu_thermal:"NPU",nvme:"NVMe"})[t.chip] || t.sensor) + '</span><span class="bar"><b style="width:' + pct.toFixed(0) + "%" +
        (t.celsius >= 75 ? ";background:var(--red)" : t.celsius >= 60 ? ";background:var(--yellow)" : "") + '"></b></span><span class="v">' + ui.num(t.celsius, 1) + "°C</span></div>";
    }).join("") : '<p class="c-dim" style="margin-top:12px">Este equipo no expone sensores de temperatura.</p>');
  }

  SP.registerScreen({
    id: "cloudmonitor", name: "CloudMonitor Pro", accent: "#4fd6e6",
    endpoint: "system", refreshMs: 5000,
    render: render, update: update
  });
})(window.SP = window.SP || {});
