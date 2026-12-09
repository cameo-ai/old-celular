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


  var elegantCSS = '<style>'+
    '.wx-elegant{position:absolute;left:0;right:0;top:0;bottom:0;padding:28px 36px 55px;background:radial-gradient(ellipse at 15% 15%,#527b9a 0%,transparent 55%),linear-gradient(150deg,#24445f,#0c1825 80%);color:white}'+
    '.wx-elegant.night{background:radial-gradient(ellipse at 15% 15%,#304565,transparent 55%),linear-gradient(150deg,#172b48,#090f20 80%)}'+
    '.wx-top{display:flex;align-items:center;justify-content:space-between;font-size:20px;height:45px}.wx-top .js-open-settings{padding:8px 16px;border:1px solid #ffffff44;border-radius:12px}'+
    '.wx-body{position:absolute;left:36px;right:36px;top:92px;bottom:55px;display:flex}.wx-hero{width:34%;padding:18px 24px 0 0}.wx-place{font-size:32px;font-weight:600}.wx-date{font-size:18px;color:#d4e2ef;margin-top:8px}.wx-symbol svg{width:150px;height:150px}.wx-temp{font-size:108px;font-weight:400;line-height:1.1;letter-spacing:-5px}.wx-desc{font-size:28px}.wx-detail{font-size:20px;line-height:1.6;margin-top:12px}.wx-summary{font-size:17px;margin-top:16px;color:#d4e2ef}'+
    '.wx-metrics{flex:1;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(3,1fr);grid-gap:14px}.wx-tile,.wx-glass{background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.18);border-radius:20px;padding:20px;overflow:hidden}.wx-tile .hd{font-size:20px;color:#d4e2ef;display:flex;align-items:center}.wx-tile .hd svg{width:24px;height:24px;margin-right:10px}.wx-tile .val{font-size:38px;margin-top:10px}.wx-tile .val small{font-size:22px}.wx-tile .sub{font-size:17px;margin-top:6px;color:#d4e2ef}.wx-tile .side{display:none}'+
    '.wx-forecast{display:flex;flex-direction:column;width:100%}.wx-glass h2{font-size:24px;font-weight:500;margin-bottom:12px}.wx-hourly{height:260px;margin-bottom:14px}.wx-hour-row{display:flex;justify-content:space-between}.wx-hour{flex:1;text-align:center;font-size:20px}.wx-hour svg{width:44px;height:44px}.wx-chart{width:100%;height:125px;display:block}.wx-bottom{display:flex;flex:1;min-height:0}.wx-week{flex:2;margin-right:14px}.wx-radar{flex:1;position:relative}.wx-radar .map{position:absolute;left:14px;right:14px;top:55px;bottom:14px;overflow:hidden;border-radius:12px;background:#17283a}.wx-radar .map img{position:absolute;width:256px;height:256px}.wx-radar .radar{opacity:.75}.wx-radar .foot{position:absolute;bottom:0;left:0;right:0;background:#14202cdd;padding:6px;font-size:12px}.wx-radar .attr{display:block}.wx-radar .mk,.wx-radar .mkl{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);text-shadow:0 1px 4px black}.wx-radar .mk{width:8px;height:8px;background:white;border-radius:50%}.wx-radar .mkl{margin-top:-18px}.wx-week-row{display:flex;justify-content:space-between}.wx-day{flex:1;text-align:center;font-size:18px}.wx-day svg{width:44px;height:44px;margin:8px 0}.wx-day b{font-size:25px;font-weight:500}.wx-day span{display:block;color:#b9d2e9;margin-top:5px}'+
    '</style>';
  elegantCSS += "<style>.wx-elegant{background:radial-gradient(ellipse at 85% 0%,#17659b,transparent 65%),linear-gradient(135deg,#102e50,#061b32);padding:20px 26px 45px}.wx-elegant.night{background:linear-gradient(135deg,#182b4c,#071321)}.wx-body{top:76px;left:26px;right:26px;bottom:48px}.wx-current .wx-hero{width:55%;position:relative;padding:18px 24px;border:1px solid #6099bd;border-radius:24px;background:linear-gradient(145deg,#24578188,#092b49cc);box-shadow:inset 0 1px 5px #a5dfff55,0 8px 24px #0004}.wx-current .wx-symbol{position:absolute;right:35px;top:60px}.wx-current .wx-symbol svg{width:170px;height:170px;filter:drop-shadow(0 5px 8px #0005)}.wx-current .wx-temp{font-size:110px;margin-top:12px}.wx-current .wx-detail{font-size:19px}.wx-current .wx-summary{font-size:16px;margin-top:8px;max-height:45px;overflow:hidden}.wx-current .wx-metrics{margin-left:16px;grid-template-columns:1fr}.wx-current .wx-tile{position:relative;background:linear-gradient(145deg,#24618b99,#102d4b);border:1px solid #659ac0;border-radius:22px;box-shadow:inset 0 1px 6px #a5dfff55,0 6px 18px #0004;padding:20px}.wx-current .wx-tile .val{font-size:44px}.wx-current .wx-tile .side{display:block;position:absolute;right:12px;top:12px;width:43%;height:90%}.wx-current .wx-tile .side svg{width:100%;height:100%}.wx-current .wx-tile.js-c-hum,.wx-current .wx-tile.js-c-pre,.wx-current .wx-tile.js-c-vis{display:none}.wx-mini{position:absolute;left:16px;right:16px;bottom:16px;padding:12px;border:1px solid #6496b7;border-radius:18px;background:#102e4cbb}.wx-mini .wx-hour{font-size:17px}.wx-mini .wx-hour svg{width:32px;height:32px}.wx-mini .wx-chart{height:76px}.wx-extra{display:flex;justify-content:space-between;margin-top:14px;font-size:17px}</style>";
  function elegantHeader(title){
    return '<div class="wx-top"><span>'+title+'</span><span class="js-selector"></span><span class="js-pill searchbox"><span class="js-pill-text">Conectando…</span></span><span class="js-clock"></span><span class="js-open-settings">Ajustes</span></div>';
  }
  function tile(key,icon,label){return '<div class="wx-tile js-c-'+key+'"><div class="hd">'+icon+label+'</div><div class="val">—</div><div class="sub"></div><div class="side"></div></div>';}
  function elegantCurrent(){
    return elegantCSS+'<div class="wx-elegant wx-current">'+elegantHeader("Tiempo actual")+'<div class="wx-body"><div class="wx-hero"><div class="wx-place js-place">—</div><div class="wx-date js-date"></div><div class="wx-symbol js-symbol"></div><div class="wx-temp js-big">—</div><div class="wx-desc js-status"></div><div class="wx-detail js-details"></div><div class="wx-summary js-foot"></div><div class="wx-mini js-mini"></div></div><div class="wx-metrics">'+tile("wind",I.wind,"Viento")+tile("hum",I.drop,"Humedad")+tile("uv",I.sun,"Índice UV")+tile("pre",I.drop,"Precipitación")+tile("prs",I.gauge,"Presión")+tile("vis",I.eye,"Visibilidad")+'</div></div></div>';
  }
  function elegantForecast(){
    return elegantCSS+'<div class="wx-elegant">'+elegantHeader("Pronóstico meteorológico")+'<div class="wx-body"><div class="wx-forecast"><div class="wx-glass wx-hourly"><h2>Próximas horas</h2><div class="js-large-hours"></div></div><div class="wx-bottom"><div class="wx-glass wx-week"><h2>Próximos días</h2><div class="wx-week-row js-large-days"></div><div class="wx-extra js-extra"></div></div><div class="wx-glass wx-radar"><h2>Radar de lluvia</h2><div class="map js-map"></div></div></div></div></div></div>';
  }
  function themeWeather(el,d){var root=el.querySelector(".wx-elegant");root.classList.toggle("night",d.current.is_day===0);ui.set(el,".js-selector",ui.esc(d.place));}
  function dial(value,min,max,color,label){
    if(value==null||!isFinite(value))return "";
    var a=Math.PI*(1-Math.max(0,Math.min(1,(value-min)/(max-min)))),x=100+72*Math.cos(a),y=100-72*Math.sin(a);
    var colors=color==="uv"?["#39d47b","#a9dc38","#ffcf32","#ff922e","#f34e55","#bc50e9"]:[color,color,color,color,color,color];
    var arcs=colors.map(function(c,i){var a=Math.PI-i*Math.PI/6,b=a-Math.PI/6;return '<path d="M'+(100+78*Math.cos(a))+' '+(100-78*Math.sin(a))+' A78 78 0 0 1 '+(100+78*Math.cos(b))+' '+(100-78*Math.sin(b))+'" stroke="'+c+'" stroke-width="13" fill="none"/>';}).join("");
    return '<svg viewBox="0 0 200 130">'+arcs+'<path d="M100 100 L'+x+' '+y+'" stroke="white" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="100" r="8" fill="#c6e4f5"/><text x="100" y="125" text-anchor="middle" fill="#d4e2ef" font-size="13">'+label+'</text></svg>';
  }
  function miniHours(d){
    var hs=(d.hourly||[]).slice(0,6),valid=hs.filter(function(h){return typeof h.temp==="number"&&isFinite(h.temp);}),lo=Math.min.apply(null,valid.map(function(h){return h.temp;})),hi=Math.max.apply(null,valid.map(function(h){return h.temp;})),pts=[];
    hs.forEach(function(h,i){if(typeof h.temp==="number"&&isFinite(h.temp))pts.push({x:(i+.5)*600/hs.length,y:60-(h.temp-lo)/Math.max(4,hi-lo)*35});});
    return '<div class="wx-hour-row">'+hs.map(function(h,i){return '<div class="wx-hour">'+ui.esc(i===0?"Ahora":h.time)+'<br>'+SP.weatherIcon(h.code,h.is_day)+'<br><b>'+ui.num(h.temp)+'°</b><br><span style="color:#8bdcff">'+ui.num(h.pop)+'%</span></div>';}).join("")+'</div><svg class="wx-chart" viewBox="0 0 600 76" preserveAspectRatio="none"><path d="'+ui.smoothPath(pts)+'" stroke="#ffd34f" stroke-width="3" fill="none"/>'+pts.map(function(p){return '<circle cx="'+p.x+'" cy="'+p.y+'" r="4" fill="white"/>';}).join("")+'</svg>';
  }
  function currentUpdate(el,d){
    if(!d||!d.current)return;themeWeather(el,d);var c=d.current;
    ui.set(el,".js-place",ui.esc((d.place||"").split(",")[0]));
    ui.set(el,".js-symbol",SP.weatherIcon(c.code,c.is_day));
    ui.set(el,".js-big",ui.num(c.temp)+"°");ui.set(el,".js-status",ui.esc(c.desc));
    ui.set(el,".js-details","Máx. "+ui.num(c.max)+"° · Mín. "+ui.num(c.min)+"°<br>Sensación "+ui.num(c.feels_like)+"°");
    ui.set(el,".js-foot",ui.esc(d.summary));
    setCard(el,"wind",ui.num(c.wind_speed)+" <small>km/h</small>","Rachas "+ui.num(c.wind_gusts)+" km/h");
    setCard(el,"hum",ui.num(c.humidity)+"%","Rocío "+ui.num(c.dew_point)+"°");
    setCard(el,"uv",ui.num(c.uv),ui.esc(c.uv_label));
    setCard(el,"pre",ui.num(c.precip_prob)+"%",ui.num(c.precipitation,1)+" mm última hora");
    setCard(el,"prs",ui.num(c.pressure)+" <small>hPa</small>",c.pressure_trend>0?"Subiendo":c.pressure_trend<0?"Bajando":"Estable");
    setCard(el,"vis",ui.num(c.visibility_km,1)+" <small>km</small>","");
    ui.set(el,".js-mini",miniHours(d));
    ui.set(el,".js-c-wind .side",dial(c.wind_speed,0,80,"#29c9f2","0 — 80 km/h"));
    ui.set(el,".js-c-uv .side",dial(c.uv,0,11,"uv","0 — 11+"));
    ui.set(el,".js-c-prs .side",dial(c.pressure,980,1040,"#69b8ed","980 — 1040 hPa"));
  }
  function forecastUpdate(el,d){
    if(!d||!d.current)return;themeWeather(el,d);
    var hs=(d.hourly||[]).slice(0,10),ts=hs.filter(function(h){return typeof h.temp==="number"&&isFinite(h.temp);}),lo=Math.min.apply(null,ts.map(function(h){return h.temp;})),hi=Math.max.apply(null,ts.map(function(h){return h.temp;}));
    var pts=[];hs.forEach(function(h,i){if(typeof h.temp==="number"&&isFinite(h.temp))pts.push({x:(i+.5)*1000/hs.length,y:95-(h.temp-lo)/Math.max(4,hi-lo)*65,t:h.temp});});
    var chart='<svg class="wx-chart" viewBox="0 0 1000 125" preserveAspectRatio="none"><path d="'+ui.smoothPath(pts)+'" fill="none" stroke="#f5c04a" stroke-width="3"/>'+pts.map(function(p){return '<circle cx="'+p.x+'" cy="'+p.y+'" r="4" fill="#f5c04a"/><text x="'+p.x+'" y="'+(p.y-12)+'" text-anchor="middle" fill="white" font-size="22">'+ui.num(p.t)+'°</text>';}).join("")+'</svg>';
    ui.set(el,".js-large-hours",'<div class="wx-hour-row">'+hs.map(function(h,i){return '<div class="wx-hour">'+ui.esc(i===0?"Ahora":h.time)+'<br>'+SP.weatherIcon(h.code,h.is_day)+'</div>';}).join("")+'</div>'+chart);
    ui.set(el,".js-large-days",(d.daily||[]).slice(0,7).map(function(day){return '<div class="wx-day">'+ui.esc(day.weekday.slice(0,3))+'<br>'+SP.weatherIcon(day.code,1)+'<br><b>'+ui.num(day.max)+'°</b><span>'+ui.num(day.min)+'°</span></div>';}).join(""));
    ui.set(el,".js-extra","<span>Humedad "+ui.num(d.current.humidity)+"%</span><span>Lluvia "+ui.num(d.current.precip_prob)+"%</span><span>Visibilidad "+ui.num(d.current.visibility_km,1)+" km</span>");
    var map=el.querySelector(".js-map");if(el.className.indexOf("active")>=0&&(map.getAttribute("data-key")!==d.latitude+","+d.longitude||Date.now()-radarFetchedAt>600000))drawMap(el,d);
  }

  SP.registerScreen({
    id: "weather", name: "El tiempo", accent: "#f5c04a",
    endpoint: "weather", refreshMs: 5 * 60000,
    render: elegantCurrent, update: currentUpdate
  });
  SP.registerScreen({id:"weatherforecast",name:"Pronóstico",accent:"#f5c04a",endpoint:"weather",refreshMs:300000,render:elegantForecast,update:forecastUpdate});
})(window.SP = window.SP || {});
