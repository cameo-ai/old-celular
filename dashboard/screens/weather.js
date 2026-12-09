/* 01 · WeatherPanel — El tiempo (datos: /api/weather ← Open-Meteo). */
(function (SP) {
  "use strict";
  var ui = SP.ui, I = SP.icons;

  var CSS = '' +
    '<style>' +
    '#screen-weather .p-hourly{left:0;top:0;width:448px;height:246px}' +
    '#screen-weather .hours{position:absolute;left:16px;top:50px;right:0;height:182px}' +
    '#screen-weather .hr{position:absolute;top:0;width:60px;height:182px;border-radius:12px;border:1px solid var(--line);background:rgba(255,255,255,0.04);text-align:center}' +
    '#screen-weather .hr.now{background:rgba(255,255,255,0.10);border-color:rgba(200,220,240,0.45)}' +
    '#screen-weather .hr .tm{font-size:13.5px;color:var(--text);margin-top:9px;font-weight:500}' +
    '#screen-weather .hr .wx{width:40px;height:40px;margin-top:4px}' +
    '#screen-weather .hr .pp{font-size:11px;color:#8cc8ff;height:14px}' +
    '#screen-weather svg.curve{position:absolute;left:0;top:0;width:100%;height:182px;overflow:visible}' +
    '#screen-weather .card{width:218px;height:104px}' +
    '#screen-weather .card .hd{display:flex;align-items:center;font-size:14.5px;color:var(--text-2)}' +
    '#screen-weather .card .hd svg{width:18px;height:18px;margin-right:7px;color:var(--text-2)}' +
    '#screen-weather .card .val{font-size:25px;font-weight:600;margin-top:8px;white-space:nowrap}' +
    '#screen-weather .card .val small{font-size:17px;font-weight:500}' +
    '#screen-weather .card .sub{font-size:12.5px;color:var(--text-2);margin-top:3px;white-space:nowrap}' +
    '#screen-weather .card .side{position:absolute;right:14px;top:40px}' +
    '#screen-weather .uvbar{position:relative;height:8px;border-radius:4px;margin-top:10px;background:linear-gradient(90deg,#3fbf5f 0%,#9bd34a 22%,#f5c04a 45%,#f59e4a 68%,#ef5b5b 85%,#b35bd6 100%)}' +
    '#screen-weather .uvbar i{position:absolute;top:-5px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:#f5c04a;border:2.5px solid #1b2c3d;display:block}' +
    '#screen-weather .vbar{width:16px;height:52px;border-radius:8px;border:1.5px solid rgba(140,200,255,0.6);position:relative;overflow:hidden}' +
    '#screen-weather .vbar b{position:absolute;left:2px;right:2px;bottom:2px;border-radius:5px;background:linear-gradient(0deg,#3b82f6,#7cc4ff);display:block}' +
    '#screen-weather .p-days{left:0;top:0;right:0;height:332px}' +
    '#screen-weather .day{display:flex;align-items:center;height:44px;border-bottom:1px solid var(--line-soft);font-size:14.5px}' +
    '#screen-weather .day:last-child{border-bottom:0}' +
    '#screen-weather .day .dn{width:122px;white-space:nowrap}' +
    '#screen-weather .day .wx{width:30px;height:30px;margin-right:8px}' +
    '#screen-weather .day .tt{width:70px;white-space:nowrap}' +
    '#screen-weather .day .tt span{color:var(--text-2)}' +
    '#screen-weather .rng{position:relative;width:50px;height:6px;border-radius:3px;background:rgba(255,255,255,0.10);margin-right:10px;flex:none}' +
    '#screen-weather .rng b{position:absolute;top:0;height:6px;border-radius:3px;background:linear-gradient(90deg,#5fb2f0,#f5c04a);display:block}' +
    '#screen-weather .day .ds{margin-left:auto;color:var(--text-2);font-size:13.5px;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:128px;font-size:13px}' +
    '#screen-weather .p-radar{left:0;top:352px;right:0;bottom:0;background:rgba(56,110,130,0.45);border-color:rgba(130,200,220,0.35)}' +
    '#screen-weather .map{position:absolute;left:16px;right:16px;top:50px;bottom:14px;border-radius:10px;overflow:hidden;background:#1b2836}' +
    '#screen-weather .map img{position:absolute;width:256px;height:256px}' +
    '#screen-weather .map .radar{opacity:.75}' +
    '#screen-weather .map .mk{position:absolute;left:50%;top:44%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:#fff;box-shadow:0 0 0 3px rgba(79,214,230,0.5)}' +
    '#screen-weather .map .mkl{position:absolute;left:50%;top:44%;margin:-24px 0 0 -40px;width:80px;text-align:center;font-size:13px;font-weight:600;text-shadow:0 1px 3px #000}' +
    '#screen-weather .map .foot{position:absolute;left:0;right:0;bottom:0;height:34px;background:rgba(20,32,44,0.88);display:flex;align-items:center;padding:0 10px;font-size:12.5px;color:var(--text-2)}' +
    '#screen-weather .map .foot .attr{margin-left:auto;font-size:10px;color:var(--text-3)}' +
    '</style>';

  function render() {
    var grid = CSS +
      '<div class="col-l">' +
        '<div class="panel p-hourly"><h2>Pronóstico por horas</h2><div class="hours js-hours"></div></div>' +
        card("wind", 0, 260, I.wind, "Viento") + card("hum", 230, 260, I.drop, "Humedad") +
        card("uv", 0, 378, I.sun, "Índice UV") + card("pre", 230, 378, I.drop, "Precipitación") +
        card("prs", 0, 496, I.gauge, "Presión") + card("vis", 230, 496, I.eye, "Visibilidad") +
      "</div>" +
      '<div class="col-r">' +
        '<div class="panel p-days"><h2>Pronóstico de 7 días</h2><div class="js-days" style="margin-top:6px"></div></div>' +
        '<div class="panel p-radar"><h2>Radar de lluvia / Mapa</h2><div class="map js-map"></div></div>' +
      "</div>";
    return ui.shell({
      title: "El Tiempo",
      logo: SP.weatherIcon(2, 1),
      selector: "—",
      illustration: '<span class="js-hero"></span>',
      tabs: ["Tiempo", "Radar", "Alertas", "Histórico", "Ajustes"],
      grid: grid
    });
  }

  function card(key, left, top, icon, label) {
    return '<div class="panel card js-c-' + key + '" style="left:' + left + "px;top:" + top + 'px"><div class="hd">' + icon + label +
      '</div><div class="val">—</div><div class="sub"></div><div class="side"></div></div>';
  }

  function setCard(el, key, val, sub, side) {
    var c = el.querySelector(".js-c-" + key);
    c.querySelector(".val").innerHTML = val;
    c.querySelector(".sub").innerHTML = sub || "";
    c.querySelector(".side").innerHTML = side || "";
  }

  function hoursHtml(hours) {
    var STEP = 70, W = 60;
    var list = hours.slice(0, 7);
    var temps = list.map(function (h) { return h.temp; }).filter(function (t) { return t != null; });
    var tmin = Math.min.apply(null, temps), tmax = Math.max.apply(null, temps);
    if (tmax - tmin < 4) { tmax += 2; tmin -= 2; }
    var pts = list.map(function (h, i) {
      return { x: i * STEP + W / 2, y: 160 - ((h.temp - tmin) / (tmax - tmin)) * 44 };
    });
    var tiles = list.map(function (h, i) {
      return '<div class="hr' + (i === 0 ? " now" : "") + '" style="left:' + i * STEP + 'px"><div class="tm">' + (i === 0 ? "Ahora" : h.time) + "</div>" +
        SP.weatherIcon(h.code, h.is_day) + '<div class="pp">' + (h.pop >= 20 ? h.pop + "%" : "") + "</div></div>";
    }).join("");
    var svg = '<svg class="curve" viewBox="0 0 ' + (list.length * STEP) + ' 182" preserveAspectRatio="none" style="width:' + list.length * STEP + 'px">' +
      '<defs><linearGradient id="gCurve" x1="0" x2="1"><stop offset="0" stop-color="#6fb6f0"/><stop offset="1" stop-color="#f5c04a"/></linearGradient></defs>' +
      '<path d="' + ui.smoothPath(pts) + '" fill="none" stroke="url(#gCurve)" stroke-width="2.5"/>' +
      pts.map(function (p, i) {
        var warm = list[i].temp >= (tmin + tmax) / 2;
        return '<circle cx="' + p.x + '" cy="' + p.y + '" r="5.5" fill="' + (warm ? "#f5c04a" : "#7cbcf2") + '" stroke="#1b2c3d" stroke-width="2"/>' +
          '<text x="' + p.x + '" y="' + (p.y - 13) + '" text-anchor="middle" fill="#f3f7fb" font-size="17" font-weight="600">' + ui.num(list[i].temp) + "°</text>";
      }).join("") + "</svg>";
    return tiles + svg;
  }

  function daysHtml(days) {
    var lo = Math.min.apply(null, days.map(function (d) { return d.min; }));
    var hi = Math.max.apply(null, days.map(function (d) { return d.max; }));
    var span = Math.max(1, hi - lo);
    return days.map(function (d, i) {
      var l = (d.min - lo) / span * 100, w = Math.max(8, (d.max - d.min) / span * 100);
      var name = i === 0 ? "Mañana (" + d.weekday.slice(0, 3) + ")" : d.weekday;
      return '<div class="day"><span class="dn">' + name + "</span>" + SP.weatherIcon(d.code, 1) +
        '<span class="tt">' + ui.num(d.max) + "° <span>/ " + ui.num(d.min) + "°</span></span>" +
        '<span class="rng"><b style="left:' + l.toFixed(0) + "%;width:" + w.toFixed(0) + '%"></b></span>' +
        '<span class="ds">' + ui.esc(d.desc) + "</span></div>";
    }).join("");
  }

  /* ---------- Radar: mapa base CARTO oscuro + capa RainViewer ---------- */
  var ZOOM = 7;
  var radarFrame = null, radarFetchedAt = 0;

  function lonLatToPx(lon, lat, z) {
    var n = 256 * Math.pow(2, z);
    var x = (lon + 180) / 360 * n;
    var r = lat * Math.PI / 180;
    var y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n;
    return { x: x, y: y };
  }

  function loadRadarFrame(cb) {
    if (radarFrame && Date.now() - radarFetchedAt < 10 * 60000) { cb(radarFrame); return; }
    var xhr = new XMLHttpRequest();
    xhr.open("GET", "https://api.rainviewer.com/public/weather-maps.json", true);
    xhr.timeout = 10000;
    xhr.onload = function () {
      try {
        var j = JSON.parse(xhr.responseText);
        var past = j.radar && j.radar.past;
        if (past && past.length) {
          radarFrame = { host: j.host, path: past[past.length - 1].path, time: past[past.length - 1].time };
          radarFetchedAt = Date.now();
        }
      } catch (e) { radarFrame = null; }
      cb(radarFrame);
    };
    xhr.onerror = xhr.ontimeout = function () { cb(null); };
    xhr.send();
  }

  function drawMap(el, data) {
    var map = el.querySelector(".js-map");
    var w = map.clientWidth || 398, h = map.clientHeight || 180;
    var key = data.latitude + "," + data.longitude;
    var c = lonLatToPx(data.longitude, data.latitude, ZOOM);
    var ox = c.x - w / 2, oy = c.y - h * 0.44;
    var tx0 = Math.floor(ox / 256), ty0 = Math.floor(oy / 256), tx1 = Math.floor((ox + w) / 256), ty1 = Math.floor((oy + h) / 256);

    loadRadarFrame(function (frame) {
      var html = "", tx, ty;
      for (ty = ty0; ty <= ty1; ty++) for (tx = tx0; tx <= tx1; tx++) {
        var pos = 'style="left:' + Math.round(tx * 256 - ox) + "px;top:" + Math.round(ty * 256 - oy) + 'px"';
        html += '<img ' + pos + ' src="https://basemaps.cartocdn.com/dark_all/' + ZOOM + "/" + tx + "/" + ty + '.png" onerror="this.style.display=\'none\'">';
        if (frame) {
          html += '<img class="radar" ' + pos + ' src="' + frame.host + frame.path + "/256/" + ZOOM + "/" + tx + "/" + ty + '/2/1_1.png" onerror="this.style.display=\'none\'">';
        }
      }
      var place = (data.place || "").split(",")[0];
      var when = frame ? "Radar de lluvia · " + ui.clock(new Date(frame.time * 1000)) : "Radar no disponible ahora";
      html += '<span class="mk"></span><span class="mkl">' + ui.esc(place) + "</span>" +
        '<div class="foot">' + when + '<span class="attr">© OpenStreetMap · © CARTO' + (frame ? " · RainViewer" : "") + "</span></div>";
      map.innerHTML = html;
      map.setAttribute("data-key", key);
    });
  }

  function update(el, d) {
    var c = d.current;
    ui.set(el, ".js-selector", ui.esc(d.place));
    ui.set(el, ".js-hero", SP.weatherHero(c.code, c.is_day));
    ui.set(el, ".js-big", ui.num(c.temp) + "°");
    ui.set(el, ".js-status", ui.esc(c.desc));
    ui.set(el, ".js-details",
      "<div>Máx: " + ui.num(c.max) + "° • Mín: " + ui.num(c.min) + "°</div>" +
      "<div>Sensación térmica: " + ui.num(c.feels_like) + "°</div>" +
      (c.aqi != null ? "<div>Calidad del aire: " + ui.esc(c.aqi_label) + " (" + ui.num(c.aqi) + ")</div>" : "") +
      "");
    ui.set(el, ".js-foot", ui.esc(d.summary));

    ui.set(el, ".js-hours", hoursHtml(d.hourly));
    ui.set(el, ".js-days", daysHtml(d.daily));

    var arrow = '<svg viewBox="0 0 24 24" style="width:18px;height:18px;margin-left:6px;vertical-align:-1px;transform:rotate(' + ((c.wind_dir_deg || 0) + 180) + 'deg)" fill="currentColor"><path d="M12 2l6 18-6-4-6 4z"/></svg>';
    setCard(el, "wind", ui.num(c.wind_speed) + " <small>km/h</small>" + arrow, "Rachas: " + ui.num(c.wind_gusts) + " km/h " + ui.esc(c.wind_dir));

    var hp = Math.max(0, Math.min(100, c.humidity || 0));
    var gauge = '<svg viewBox="0 0 60 36" style="width:60px;height:36px"><path d="M6 32a24 24 0 0 1 48 0" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M6 32a24 24 0 0 1 48 0" fill="none" stroke="#5fb2f0" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + (hp / 100 * 75.4).toFixed(1) + ' 100"/></svg>';
    setCard(el, "hum", ui.num(c.humidity) + "%", "Pto. rocío: " + ui.num(c.dew_point) + "°", gauge);

    var uvPos = Math.max(0, Math.min(100, (c.uv || 0) / 11 * 100));
    setCard(el, "uv", ui.num(c.uv) + " - " + ui.esc(c.uv_label || ""), '<div class="uvbar" style="width:186px"><i style="left:' + uvPos.toFixed(0) + '%"></i></div>');

    var pp = c.precip_prob == null ? 0 : c.precip_prob;
    setCard(el, "pre", ui.num(c.precip_prob) + "%", ui.num(c.precipitation, 1) + " mm última hora",
      '<div class="vbar"><b style="height:' + Math.max(4, pp * 0.48) + 'px"></b></div>');

    var trendIcon = c.pressure_trend > 0 ? I.trendUp : c.pressure_trend < 0 ? I.trendDown : I.trendFlat;
    var trendTxt = c.pressure_trend > 0 ? "Subiendo" : c.pressure_trend < 0 ? "Bajando" : "Estable";
    setCard(el, "prs", ui.num(c.pressure) + ' <small>hPa</small><span style="display:inline-block;width:20px;height:20px;margin-left:6px;vertical-align:-2px;color:#7cbcf2">' + trendIcon + "</span>", trendTxt + " (últimas 3 h)");

    var v = c.visibility_km;
    var vLabel = v == null ? "" : v >= 10 ? "Excelente" : v >= 4 ? "Buena" : v >= 1 ? "Moderada" : "Baja (niebla)";
    setCard(el, "vis", (v == null ? "—" : (v >= 10 ? "&gt;10" : ui.num(v, v < 1 ? 1 : 0))) + " <small>km</small>", vLabel);

    var map = el.querySelector(".js-map");
    if (map.getAttribute("data-key") !== d.latitude + "," + d.longitude || Date.now() - radarFetchedAt > 10 * 60000) drawMap(el, d);
  }

  SP.registerScreen({
    id: "weather", name: "El tiempo", accent: "#f5c04a",
    endpoint: "weather", refreshMs: 5 * 60000,
    render: render, update: update
  });
})(window.SP = window.SP || {});
