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

  /* ---------- Radar: mapa base OpenStreetMap + capa RainViewer ---------- */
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

  function drawMap(el, data, measuredKey, requestedZoom) {
    var zoom = typeof requestedZoom === "number" ? requestedZoom : ZOOM;
    var map = el.querySelector(".js-map");
    var w = map.clientWidth || 398, h = map.clientHeight || 180;
    var key = measuredKey || data.latitude + "," + data.longitude;
    if (measuredKey) map.setAttribute("data-key", key);
    var c = lonLatToPx(data.longitude, data.latitude, zoom);
    var ox = c.x - w / 2, oy = c.y - h * 0.44;
    var tx0 = Math.floor(ox / 256), ty0 = Math.floor(oy / 256), tx1 = Math.floor((ox + w) / 256), ty1 = Math.floor((oy + h) / 256);

    loadRadarFrame(function (frame) {
      if (measuredKey && map.getAttribute("data-key") !== key) return;
      var html = "", tx, ty;
      for (ty = ty0; ty <= ty1; ty++) for (tx = tx0; tx <= tx1; tx++) {
        var pos = 'style="left:' + Math.round(tx * 256 - ox) + "px;top:" + Math.round(ty * 256 - oy) + 'px"';
        html += '<img ' + pos + ' src="https://tile.openstreetmap.org/' + zoom + "/" + tx + "/" + ty + '.png" onerror="this.style.display=\'none\'">';
        if (frame) {
          html += '<img class="radar" ' + pos + ' src="' + frame.host + frame.path + "/256/" + zoom + "/" + tx + "/" + ty + '/2/1_1.png" onerror="this.style.display=\'none\'">';
        }
      }
      var place = (data.place || "").split(",")[0];
      var when = frame ? "Radar de lluvia · " + ui.clock(new Date(frame.time * 1000)) : "Radar no disponible ahora";
      html += '<span class="mk"></span><span class="mkl">' + ui.esc(place) + "</span>" +
        '<div class="foot">' + when + '<span class="attr">© OpenStreetMap contributors' + (frame ? " · RainViewer" : "") + "</span></div>";
      map.innerHTML = html;
      map.setAttribute("data-key", key);
      var radarTiles=map.querySelectorAll("img.radar"), baseTiles=map.querySelectorAll("img:not(.radar)");
      function checkTiles(tiles,label){var pending=tiles.length,ok=0;if(!pending)return;function done(success){if(success)ok++;if(--pending===0&&!ok){var foot=map.querySelector(".foot");if(foot)foot.insertBefore(document.createTextNode(label+" · "),foot.firstChild);}}for(var i=0;i<tiles.length;i++){(function(img){if(img.complete){done(img.naturalWidth>0);}else{img.addEventListener("load",function(){done(true);});img.addEventListener("error",function(){done(false);});}})(tiles[i]);}}
      checkTiles(baseTiles,"Mapa no disponible");checkTiles(radarTiles,"Capa de lluvia no disponible");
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
  elegantCSS += "<style>/* Lightweight weather motion, no external assets. */\n.wx-sun{animation:wx-shine 9s ease-in-out infinite;transform-origin:112px 60px}.wx-rays{animation:wx-rays 24s linear infinite;transform-origin:112px 60px}.wx-cloud{animation:wx-drift 7s ease-in-out infinite;transform-origin:center}.wx-drop{animation:wx-rain 1.8s ease-in infinite}.wx-drop.second{animation-delay:-.9s}.hour:nth-child(even) .wx-cloud,.day:nth-child(even) .wx-cloud{animation-delay:-3s}.hour:nth-child(odd) .wx-sun,.day:nth-child(odd) .wx-sun{animation-delay:-4s}\n@keyframes wx-shine{0%,55%,100%{opacity:1;transform:scale(1)} 18%,34%{opacity:.95;transform:scale(1.25)}}\n@keyframes wx-rays{to{transform:rotate(360deg)}}\n@keyframes wx-drift{0%,100%{transform:translateX(-4px)}50%{transform:translateX(7px)}}\n@keyframes wx-rain{0%{transform:translateY(-8px);opacity:0}25%{opacity:1}75%{opacity:.9}100%{transform:translateY(8px);opacity:0}}\n@media(prefers-reduced-motion:reduce){.wx-sun,.wx-rays,.wx-cloud,.wx-drop{animation:none}}\n\n.wx-elegant{background:radial-gradient(ellipse at 12% 0%,#51b6e7 0,transparent 58%),radial-gradient(ellipse at 35% 100%,#298e91,transparent 65%),linear-gradient(125deg,#247db4,#142e50 78%);padding:30px 42px 45px}\n.wx-elegant.night{background:radial-gradient(ellipse at 10% 0%,#385c91,transparent 60%),linear-gradient(130deg,#1b365b,#101c35)}\n.wx-body{left:42px;right:42px;top:90px;bottom:55px}.wx-current .wx-hero{width:56%;padding:4px 14px;border:0;background:none;box-shadow:none}.wx-current .wx-symbol{right:22px;top:32px}.wx-current .wx-symbol svg{width:205px;height:190px;filter:none}.wx-current .wx-temp{font-family:'Segoe UI',Arial,sans-serif;font-size:132px;font-weight:200;letter-spacing:-8px;line-height:1.06;margin:12px 0 0}.wx-current .wx-desc{font-size:31px;font-weight:500;margin:8px 0 12px}.wx-current .wx-detail{font-size:19px;line-height:1.6;margin-top:0}.wx-current .wx-summary{display:none}.wx-current .wx-metrics{margin-left:24px}.wx-current .wx-tile,.wx-glass{background:linear-gradient(145deg,#ffffff24,#ffffff0b);border:0;border-radius:28px;box-shadow:inset 0 1px 0 #ffffff24,0 12px 30px #0b294218}.wx-current .wx-tile{padding:21px 24px}.wx-current .wx-tile .val{font-size:47px;font-weight:300}.wx-current .wx-tile .hd{font-size:18px}.wx-mini{left:0;right:0;bottom:0;padding:16px 22px 12px;border:0;border-radius:28px;background:linear-gradient(140deg,#267f8599,#235b8588)}.wx-mini .wx-hour svg{width:38px;height:38px}.wx-mini .wx-chart{height:55px}.wx-mini .wx-hour{font-size:15px}.wx-mini .wx-hour b{font-size:22px;font-weight:500}.wx-mini-summary{font-size:18px;line-height:1.35;margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid #ffffff26}.wx-day svg{width:64px;height:64px}.wx-current .wx-tile .side{width:43%;height:90%}\n</style>";
var wxSeq=0;
var wxCloudImage="data:image/png;base64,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";
function naturalIcon(code,day){
  code=Number(code);
  if(!isFinite(code)||code===45||code===48||code>=71&&code<=77||code===85||code===86||code>=95)return SP.weatherIcon(code,day);
  var night=day===0||day===false||day==="0", id="natural"+(++wxSeq);
  var cloud=code!==0, rain=code>=51, partial=code===1||code===2;
  function layer(x,y,w,h,opacity,filter){return '<image x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" opacity="'+opacity+'" style="filter:'+filter+'" href="'+wxCloudImage+'" xlink:href="'+wxCloudImage+'"/>';}
  var light=night?'brightness(.77) saturate(.65)':'brightness(1.06)';
  var sky='<svg xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 180 160"><defs><radialGradient id="'+id+'"><stop stop-color="'+(night?'#f5f3df':'#fff9cf')+'"/><stop offset="1" stop-color="'+(night?'#b7c9e1':'#ffc34b')+'"/></radialGradient><mask id="m'+id+'"><rect width="180" height="160" fill="white"/><circle cx="126" cy="39" r="29" fill="black"/></mask></defs>';
  if(!cloud||partial)sky+=night?'<circle cx="108" cy="53" r="32" fill="url(#'+id+')" mask="url(#m'+id+')"/>':'<circle class="wx-sun" cx="112" cy="60" r="36" fill="url(#'+id+')" style="filter:drop-shadow(0 0 10px #ffdb66aa)"/>';
  if(cloud){
    sky+='<g class="wx-cloud">';
    if(code>=2)sky+=layer(38,22,140,83,.84,night?'brightness(.58) saturate(.6)':'brightness(.83)');
    sky+=layer(3,partial?48:39,170,101,1,light)+'</g>';
  }
  if(rain)sky+='<g fill="#8ddcff"><path class="wx-drop" d="M60 132q-9 14 0 16 9-2 0-16"/><path class="wx-drop second" d="M95 132q-9 14 0 16 9-2 0-16"/></g>';
  return sky+'</svg>';
}

  function elegantHeader(title){
    return '<div class="wx-top"><span>'+title+'</span><span class="js-selector"></span><span class="js-pill searchbox"><span class="js-pill-text">Conectando…</span></span><span class="js-clock"></span><span class="js-open-settings">Ajustes</span></div>';
  }
  function tile(key,icon,label){return '<div class="wx-tile js-c-'+key+'"><div class="hd">'+icon+label+'</div><div class="val">—</div><div class="sub"></div><div class="side"></div></div>';}
  function elegantCurrent(){
    return elegantCSS+'<div class="wx-elegant wx-current">'+elegantHeader("Tiempo actual")+'<div class="wx-body"><div class="wx-hero"><div class="wx-place js-place">—</div><div class="wx-date js-date"></div><div class="wx-symbol js-symbol"></div><div class="wx-temp js-big">—</div><div class="wx-desc js-status"></div><div class="wx-detail js-details"></div><div class="wx-summary js-foot"></div><div class="wx-mini js-mini"></div></div><div class="wx-metrics">'+tile("wind",I.wind,"Viento")+tile("hum",I.drop,"Humedad")+tile("uv",I.sun,"Índice UV")+tile("pre",I.drop,"Precipitación")+tile("prs",I.gauge,"Presión")+tile("vis",I.eye,"Visibilidad")+'</div></div></div>';
  }
  function elegantForecast(){
    return elegantCSS+"<style>.wx-f2 .wx-body{top:80px;bottom:70px}.wx-f2 .wx-forecast{display:grid;grid-template-columns:1.65fr 1fr;grid-template-rows:1fr 1fr;grid-gap:12px}.wx-f2 .wx-hourly{grid-column:1;grid-row:1}.wx-f2 .wx-week{grid-column:1;grid-row:2;min-width:0}.wx-f2 .wx-radar{grid-column:2;grid-row:1 / 3;min-width:0}.wx-f2 .wx-hour-row{min-width:0}.wx-f2 .wx-hour{font-size:12px!important}.wx-f2 .wx-tabs button{font-size:11px!important;padding:3px 4px!important;margin-left:3px}.wx-f2 .wx-hourly h2{font-size:16px!important;clear:both}.wx-f2 .wx-hourly{height:auto;margin:0;padding:14px 20px;min-height:0}.wx-f2 .wx-glass h2{font-size:21px;margin:0 0 8px}.wx-f2 .wx-hour{font-size:15px}.wx-f2 .wx-hour svg{width:58px;height:58px}.wx-f2 .wx-chart{height:76px}.wx-f2 .wx-bottom{display:grid;grid-template-columns:1.65fr 1fr;grid-gap:12px}.wx-f2 .wx-week{margin:0;padding:14px 18px}.wx-f2 .wx-day{font-size:16px}.wx-f2 .wx-day svg{width:42px;height:42px;margin:3px 0}.wx-f2 .wx-hour>svg,.wx-f2 .wx-day>svg{transform:scale(1.24);transform-origin:50% 50%}.wx-f2 .wx-day>svg{transform:scale(1.712381)}.wx-f2 .wx-day b{font-size:23px}.wx-f2 .wx-day span{margin-top:2px}.wx-f2 .wx-extra{display:grid;grid-template-columns:repeat(3,1fr);grid-gap:6px;margin-top:10px;font-size:15px}.wx-f2 .wx-extra span{background:#ffffff12;padding:6px 8px;border-radius:8px}.wx-f2 .wx-tabs{float:right;display:flex}.wx-f2 .wx-tabs button{background:#ffffff15;color:white;border:1px solid #ffffff33;border-radius:8px;padding:5px 10px;margin-left:5px;font-size:16px}.wx-f2 .wx-tabs button.on{background:#ffffff45}.wx-f2 .wx-radar{padding:14px}.wx-f2 .wx-radar .map{top:45px}.wx-f2 .wx-pop{color:#a8e7ff;font-size:14px}</style>"+'<div class="wx-elegant wx-f2">'+elegantHeader("Pronóstico meteorológico")+'<div class="wx-body"><div class="wx-forecast"><div class="wx-glass wx-hourly"><div class="wx-tabs js-hour-tabs"></div><h2>Temperatura y lluvia · <span class="js-range"></span></h2><div class="js-large-hours"></div></div><div class="wx-glass wx-week"><h2>Próximos siete días</h2><div class="wx-week-row js-large-days"></div><div class="wx-extra js-extra"></div></div><div class="wx-glass wx-radar"><h2>Radar de lluvia</h2><div class="map js-map"></div><button type="button" class="wx-map-open" aria-haspopup="dialog" aria-label="Ampliar mapa del radar" disabled><span>Ampliar mapa</span></button></div></div></div></div>';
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
    return '<div class="wx-hour-row">'+hs.map(function(h,i){return '<div class="wx-hour">'+ui.esc(i===0?"Ahora":h.time)+'<br>'+naturalIcon(h.code,h.is_day)+'<br><b>'+ui.num(h.temp)+'°</b><br><span style="color:#8bdcff">'+ui.num(h.pop)+'%</span></div>';}).join("")+'</div><svg class="wx-chart" viewBox="0 0 600 76" preserveAspectRatio="none"><path d="'+ui.smoothPath(pts)+'" stroke="#ffd34f" stroke-width="3" fill="none"/>'+pts.map(function(p){return '<circle cx="'+p.x+'" cy="'+p.y+'" r="4" fill="white"/>';}).join("")+'</svg>';
  }
  function currentUpdate(el,d){
    if(!d||!d.current)return;themeWeather(el,d);var c=d.current;
    ui.set(el,".js-place",ui.esc((d.place||"").split(",")[0]));
    ui.set(el,".js-symbol",naturalIcon(c.code,c.is_day));
    ui.set(el,".js-big",ui.num(c.temp)+"°");ui.set(el,".js-status",ui.esc(c.desc));
    ui.set(el,".js-details","Máx. "+ui.num(c.max)+"° · Mín. "+ui.num(c.min)+"°<br>Sensación "+ui.num(c.feels_like)+"°");
    ui.set(el,".js-foot",ui.esc(d.summary));
    setCard(el,"wind",ui.num(c.wind_speed)+" <small>km/h</small>","Rachas "+ui.num(c.wind_gusts)+" km/h");
    setCard(el,"hum",ui.num(c.humidity)+"%","Rocío "+ui.num(c.dew_point)+"°");
    setCard(el,"uv",ui.num(c.uv),ui.esc(c.uv_label));
    setCard(el,"pre",ui.num(c.precip_prob)+"%",ui.num(c.precipitation,1)+" mm última hora");
    setCard(el,"prs",ui.num(c.pressure)+" <small>hPa</small>",c.pressure_trend>0?"Subiendo":c.pressure_trend<0?"Bajando":"Estable");
    setCard(el,"vis",ui.num(c.visibility_km,1)+" <small>km</small>","");
    ui.set(el,".js-mini",'<div class="wx-mini-summary">'+ui.esc(d.summary||"")+'</div>'+miniHours(d));
    ui.set(el,".js-c-wind .side",dial(c.wind_speed,0,80,"#29c9f2","0 — 80 km/h"));
    ui.set(el,".js-c-uv .side",dial(c.uv,0,11,"uv","0 — 11+"));
    ui.set(el,".js-c-prs .side",dial(c.pressure,980,1040,"#69b8ed","980 — 1040 hPa"));
  }
  var forecastFull=null, forecastFullMap=null, forecastFullBack=null, forecastFullSource=null, forecastMapTrigger=null;
  SP.isForecastRadarOpen=function(){ return !!(forecastFull&&!forecastFull.hidden); };
  function informForecastRadar(){ if(SP.onForecastRadarChange)SP.onForecastRadarChange(); }
  function closeForecastRadar(){
    if(!SP.isForecastRadarOpen())return;
    forecastFull.hidden=true;
    informForecastRadar();
    if(forecastMapTrigger&&document.body.contains(forecastMapTrigger))forecastMapTrigger.focus();
    forecastMapTrigger=null;
    forecastFullSource=null;
  }
  function paintFullForecastRadar(){
    if(!SP.isForecastRadarOpen()||!forecastFullSource)return;
    var d=forecastFullSource._forecastMapData,w=forecastFullMap.clientWidth,h=forecastFullMap.clientHeight,z=ZOOM+1;
    if(!d||!w||!h)return;
    var key=d.latitude+","+d.longitude+"@"+w+"x"+h+"z"+z;
    if(forecastFullMap.getAttribute("data-key")!==key||Date.now()-radarFetchedAt>600000){
      drawMap(forecastFull,d,key,z);
    }
  }
  function openForecastRadar(el,trigger){
    var d=el._forecastMapData;
    if(!d||typeof d.latitude!=="number"||typeof d.longitude!=="number")return;
    if(!forecastFull){
      forecastFull=document.createElement("div");
      forecastFull.hidden=true;
      forecastFull.className="wx-radar-full";
      forecastFull.setAttribute("role","dialog");
      forecastFull.setAttribute("aria-modal","true");
      forecastFull.setAttribute("aria-labelledby","wx-radar-full-title");
      forecastFull.innerHTML='<header><h2 id="wx-radar-full-title">Radar de lluvia</h2><button type="button" class="wx-map-back">‹ Volver</button></header><div class="map js-map"></div>';
      document.body.appendChild(forecastFull);
      forecastFullMap=forecastFull.querySelector(".js-map");
      forecastFullBack=forecastFull.querySelector(".wx-map-back");
      forecastFullBack.addEventListener("click",closeForecastRadar);
      forecastFull.addEventListener("keydown",function(e){
        if(e.key==="Escape"||e.keyCode===27){e.preventDefault();e.stopPropagation();closeForecastRadar();}
        else if(e.key==="Tab"||e.keyCode===9){e.preventDefault();forecastFullBack.focus();}
      });
      if(window.ResizeObserver){
        var observer=new ResizeObserver(paintFullForecastRadar);
        observer.observe(forecastFullMap);
        forecastFull._mapResize=observer;
      }else window.addEventListener("resize",paintFullForecastRadar);
    }
    forecastFullSource=el;
    forecastMapTrigger=trigger;
    forecastFull.hidden=false;
    informForecastRadar();
    forecastFullBack.focus();
    paintFullForecastRadar();
  }

  function paintForecastRadar(el,map,refreshFrame){
    var d=el._forecastMapData,w=map.clientWidth,h=map.clientHeight;
    if(!d||!el.classList.contains("active")||!w||!h||typeof d.latitude!=="number"||typeof d.longitude!=="number")return;
    var key=d.latitude+","+d.longitude+"@"+w+"x"+h;
    if(map.getAttribute("data-key")!==key||(refreshFrame&&Date.now()-radarFetchedAt>600000))drawMap(el,d,key);
  }
  function forecastUpdate(el,d){
    if(!d||!d.current)return;themeWeather(el,d);
    var all=(d.hourly||[]).slice(0,48),page=Math.min(el._wxPage||0,Math.max(0,Math.ceil(all.length/6)-1));
    function drawHours(){
      var hs=all.slice(page*6,page*6+6),ts=hs.filter(function(h){return typeof h.temp==="number"&&isFinite(h.temp);}),lo=Math.min.apply(null,ts.map(function(h){return h.temp;})),hi=Math.max.apply(null,ts.map(function(h){return h.temp;})),pts=[];
      hs.forEach(function(h,i){if(typeof h.temp==="number"&&isFinite(h.temp))pts.push({x:(i+.5)*1000/hs.length,y:78-(h.temp-lo)/Math.max(4,hi-lo)*46,t:h.temp});});
      var chart='<svg class="wx-chart" viewBox="0 0 1000 100" preserveAspectRatio="none"><path d="'+(pts.length>1?ui.smoothPath(pts):"")+'" fill="none" stroke="#ffd34f" stroke-width="3"/>'+pts.map(function(p){return '<circle cx="'+p.x+'" cy="'+p.y+'" r="4" fill="#fff"/><text x="'+p.x+'" y="'+(p.y-10)+'" text-anchor="middle" fill="white" font-size="18">'+ui.num(p.t)+'°</text>';}).join("")+'</svg>';
      ui.set(el,".js-range",hs.length?ui.esc((hs[0].date||"").slice(5)+" "+hs[0].time+" – "+(hs[hs.length-1].date||"").slice(5)+" "+hs[hs.length-1].time):"Sin datos");
      ui.set(el,".js-large-hours",'<div class="wx-hour-row">'+hs.map(function(h,i){return '<div class="wx-hour">'+ui.esc(page===0&&i===0?"Ahora":h.time)+'<br>'+naturalIcon(h.code,h.is_day)+'<br><span class="wx-pop">'+ui.num(h.pop)+'%</span></div>';}).join("")+'</div>'+chart);
      var tabs=el.querySelector(".js-hour-tabs");tabs.innerHTML="";
      for(var i=0;i<Math.ceil(all.length/6);i++){(function(n){var b=document.createElement("button");b.textContent=(n*6)+"–"+Math.min((n+1)*6,all.length)+" h";b.className=n===page?"on":"";b.onclick=function(){page=n;el._wxPage=n;drawHours();};tabs.appendChild(b);})(i);}
    }
    drawHours();
    ui.set(el,".js-large-days",(d.daily||[]).slice(0,7).map(function(day){return '<div class="wx-day">'+ui.esc((day.weekday||"").slice(0,3))+'<br>'+naturalIcon(day.code,1)+'<br><b>'+ui.num(day.max)+'°</b><span>'+ui.num(day.min)+'°</span><span class="wx-pop">'+ui.num(day.pop)+'%</span></div>';}).join(""));
    var c=d.current,t=d.today||{};
    ui.set(el,".js-extra",["Humedad "+ui.num(c.humidity)+"%","Rocío "+ui.num(c.dew_point)+"°","Visibilidad "+ui.num(c.visibility_km,1)+" km","Amanecer "+(t.sunrise||"—"),"Atardecer "+(t.sunset||"—"),"Aire "+(c.aqi_label||"—")].map(function(v){return "<span>"+ui.esc(v)+"</span>";}).join(""));
    var map=el.querySelector(".js-map");
    if (map) {
      el._forecastMapData = {latitude:d.latitude,longitude:d.longitude,place:d.place};
      var trigger=el.querySelector(".wx-map-open");
      if(trigger){
        trigger.disabled=typeof d.latitude!=="number"||typeof d.longitude!=="number";
        if(!trigger._mapReady){
          trigger._mapReady=true;
          trigger.addEventListener("click",function(){openForecastRadar(el,trigger);});
        }
      }
      if (!el._forecastMapObserver && window.ResizeObserver) {
        el._forecastMapObserver = new ResizeObserver(function(){ paintForecastRadar(el,map,false); });
        el._forecastMapObserver.observe(map);
      }
      paintForecastRadar(el,map,true);
    }
  }

/* SmartPanel: tema nocturno para Tiempo actual. No cambia la API. */
function samsungWeather(SP, CSS) {
  var panelStage=document.getElementById("stage"),panelSolarRoot=null;
  CSS += "\n/* Daylight uses its own art instead of brightening the night (and its stars). */\n.spw[data-light]:not([data-light=night]){\n  --soft:#e7f2f8;--rule:#eff9ff47;--glass:#254851db;background:#325c6b;\n}\n.spw[data-light]:not([data-light=night]) .spw-back{\n  --spw-art:url(\"assets/illustrations/samsung-day.webp\");--spw-scene-position:center 79%;\n  --spw-air:linear-gradient(180deg,#ccdfeb1c 0%,transparent 66%);\n  --spw-read:linear-gradient(90deg,#19384b70 0%,#28495e61 36%,#23475832 64%,#294f6940 100%);\n  --spw-ground:linear-gradient(0deg,#1a333d6b,transparent 27%);\n  background-image:var(--spw-read),var(--spw-ground),var(--spw-air),var(--spw-art);\n  background-size:cover;background-position:center,center,center,var(--spw-scene-position);\n}\n.spw[data-light]:not([data-light=night]) .spw-hero{text-shadow:0 1px 5px #142c3c8c}\n.spw[data-light]:not([data-light=night]) .spw-hourly{background:linear-gradient(170deg,#294a5cd9,#254957ea)}\n.spw[data-light]:not([data-light=night]) .spw-sheet .spw-hourly{background:none}\n.spw[data-light]:not([data-light=night]) .spw-today{background:#294b54df}\n.spw[data-light]:not([data-light=night]) .spw-dialog{background:#224454}\n.spw[data-light]:not([data-light=night]) .spw-btn{background:#22445ac9}\n.spw[data-light]:not([data-light=night]) .spw-rain em{color:#c6deeb}\n.spw[data-light]:not([data-light=night]) .spw-back::before{\n  -webkit-mask-image:linear-gradient(#0009 0%,#0007 15%,transparent 42%);\n  mask-image:linear-gradient(#0009 0%,#0007 15%,transparent 42%);\n}\n.spw[data-light]:not([data-light=night]) .spw-back::after{\n  background:repeating-linear-gradient(177deg,transparent 0 5px,#effaff4d 6px,transparent 8px 12px);\n}\n.spw[data-light]:not([data-light=night])[data-sky=clear] .spw-back{\n  --spw-air:linear-gradient(180deg,#73b6e5f0 0%,#8fc6eaf0 14%,#abd4eb93 42%,#c2dce823 64%,transparent 73%);\n}\n.spw[data-light]:not([data-light=night])[data-sky=rain] .spw-back{\n  --spw-air:linear-gradient(180deg,#5e788b59,#abbcc857 61%,#a6bac82e 77%,transparent);\n}\n.spw[data-light]:not([data-light=night])[data-sky=fog] .spw-back{\n  --spw-air:linear-gradient(180deg,#9db4c0c9,#c2d1d5ad 69%,#d9e2de7a 83%,transparent 96%);\n}\n@media(max-width:680px) and (orientation:portrait){\n  .spw-preview[data-light]:not([data-light=night]) .spw-back{\n    --spw-ground:linear-gradient(0deg,#325c6b 0%,#325c6bee 5%,transparent 23%);\n    --spw-scene-position:64% top;\n    background-size:100% 425px,100% 425px,100% 425px,auto 425px;\n    background-position:center top,center top,center top,var(--spw-scene-position);\n  }\n}\n/* Each low-light period gets its own sky, hills and water, not a filter on the daytime scene. */\n.spw[data-light=dawn]:not([data-light=night]){\n  --glass:#3e525be7;--soft:#eff4fb;--rule:#faf4ec42;background:#49616b;\n}\n.spw[data-light=dusk]:not([data-light=night]){\n  --glass:#35445eea;--soft:#f1edf7;--rule:#faf0ff3a;background:#343d58;\n}\n.spw[data-light=dawn]:not([data-light=night]) .spw-back{\n  --spw-art:url(\"assets/illustrations/samsung-dawn.webp\");\n  --spw-read:linear-gradient(90deg,#293d527d 0%,#35495255 36%,#594e6932 65%,#49425d4d 100%);\n  --spw-ground:linear-gradient(0deg,#172d3678,transparent 26%);\n  --spw-air:linear-gradient(180deg,#8996bd1d,transparent 58%);\n}\n.spw[data-light=dusk]:not([data-light=night]) .spw-back{\n  --spw-art:url(\"assets/illustrations/samsung-dusk.webp\");\n  --spw-read:linear-gradient(90deg,#2c2e4b75 0%,#362d4d50 47%,#42335338 100%);\n  --spw-ground:linear-gradient(0deg,#14193288,transparent 31%);\n  --spw-air:linear-gradient(180deg,#373d711a,transparent 56%);\n}\n.spw[data-light=dawn]:not([data-light=night])[data-sky=rain] .spw-back,.spw[data-light=dusk]:not([data-light=night])[data-sky=rain] .spw-back{\n  --spw-air:linear-gradient(180deg,#58677b65,#7b819c51 70%,#4b627c35 84%,transparent);\n}\n.spw[data-light=dawn]:not([data-light=night])[data-sky=fog] .spw-back,.spw[data-light=dusk]:not([data-light=night])[data-sky=fog] .spw-back{\n  --spw-air:linear-gradient(180deg,#8798af9b,#a7acbb7d 72%,#9caab06e 86%,transparent);\n}\n.spw[data-light=dawn]:not([data-light=night]) .spw-hourly,.spw[data-light=dawn]:not([data-light=night]) .spw-today{background:#384d5adf}\n.spw[data-light=dusk]:not([data-light=night]) .spw-hourly,.spw[data-light=dusk]:not([data-light=night]) .spw-today{background:#354460e8}\n.spw[data-light=dawn]:not([data-light=night]) .spw-sheet .spw-hourly,.spw[data-light=dusk]:not([data-light=night]) .spw-sheet .spw-hourly{background:none}\n@media(max-width:680px) and (orientation:portrait){\n  .spw-preview[data-light=dawn] .spw-back{--spw-ground:linear-gradient(0deg,#49616b,#49616bec 6%,transparent 23%)}\n  .spw-preview[data-light=dusk] .spw-back{--spw-ground:linear-gradient(0deg,#343d58,#343d58ed 6%,transparent 23%)}\n}\n\n/* A fixed figure: the shore and cloud motion still follow the weather. */\n.spw-still-figure{position:absolute;left:35%;top:96%;width:auto;height:338px;max-width:225px;object-fit:contain;object-position:center bottom;transform:translate(-50%,-100%) scaleX(-1);pointer-events:none;z-index:1}\n.spw-still-shadow{position:absolute;left:35%;top:94.8%;width:105px;height:15px;border-radius:50%;transform:translate(-50%,-45%);background:radial-gradient(ellipse,#17283c82 3%,transparent 74%);pointer-events:none}\n.spw[data-light=night] .spw-still-figure{filter:brightness(.83) saturate(.87)}\n.spw[data-light=dusk] .spw-still-figure{filter:brightness(.92) saturate(.90)}\n@media(max-width:680px) and (orientation:portrait){\n  .spw-preview .spw-still-figure{left:72%;top:374px;height:157px;max-width:130px}\n  .spw-preview .spw-still-shadow{left:72%;top:368px;width:58px;height:8px}\n}\n";
  "use strict";
  var esc=SP.ui.esc, id=0;
  var icon={
    cloud:'<path fill="#fff" d="M7.4 23a5.6 5.6 0 0 1-1.1-11.1 8.1 8.1 0 0 1 15.3-1.5A6.4 6.4 0 0 1 20.9 23z"/>',
    sun:'<circle cx="14" cy="14" r="8.5" fill="#ffcc59"/>',
    dawn:'<path fill="#ffcc59" d="M4 20a10 10 0 0 1 20 0z"/><path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" d="M2.5 21h5l2.3-2.4 3 2.4h13"/>',
    moon:'<path fill="#e2edff" d="M13 4a10 10 0 1 0 11 12.6A8.6 8.6 0 0 1 13 4z"/>',
    rain:'<path fill="#fff" d="M7.4 17a4.5 4.5 0 0 1-.8-8.9 6.6 6.6 0 0 1 12.4-1.3A5.2 5.2 0 0 1 19 17z"/><path d="m9 21-1 3m6-3-1 3m6-3-1 3" stroke="#9acffa" stroke-width="2" stroke-linecap="round"/>',
    mist:'<path d="M4 9h20M7 14h14M4 19h20" stroke="#e7f1ff" stroke-width="2" stroke-linecap="round"/>',
    snow:'<path d="M14 4v20M5 9l18 10M5 19 23 9" stroke="#e0f0ff" stroke-width="2.2" stroke-linecap="round"/>',
    storm:'<path d="M7 16a4.5 4.5 0 0 1 0-9 6 6 0 0 1 11-1 5 5 0 0 1 2 10z" fill="#fff"/><path d="m15 14-5 7h4l-1 5 5-8h-4z" fill="#ffcb54"/>',
    therm:'<path d="M12 5a2.5 2.5 0 0 1 5 0v11a5.4 5.4 0 1 1-5 0Z" fill="#dceeff"/><path stroke="#7598bf" stroke-width="2.3" d="M14.5 5v12"/>'
  };
  function svg(key){return '<svg viewBox="0 0 28 28" aria-hidden="true">'+icon[key]+'</svg>';}
  function shape(code,day){return svg(code==null?"cloud":code===0?(day===0||day===false?"moon":"sun"):code<=3?"cloud":code<=48?"mist":[71,73,75,77,85,86].indexOf(code)>=0?"snow":code>=95?"storm":"rain");}
  function num(v){return typeof v==="number"&&isFinite(v)?Math.round(v):null;}
  function deg(v){var n=num(v);return n===null?"—":n+"°";}
  function unit(v,u){var n=num(v);return n===null?"—":n+u;}
  function time(t){var m=/^(\d{1,2}):(\d\d)$/.exec(t||"");if(!m)return t||"—";var h=Number(m[1]);return (h%12||12)+(m[2]==="00"?"":":"+m[2])+(h<12?" a. m.":" p. m.");}
  function put(root,key,html){var el=root.querySelector(key);if(el)el.innerHTML=html;}
  function read(d,key){return d&&d.current?d.current[key]:null;}
  function chartHours(list,key){
    if(!list.length)return '<span class="spw-empty">Pronóstico no disponible</span>';
    var values=list.map(function(h){return num(h.temp);}).filter(function(n){return n!==null;});
    var lo=Math.min.apply(null,values),hi=Math.max.apply(null,values),span=Math.max(5,hi-lo),center=(hi+lo)/2;
    var w=list.length*100, chunks=[],series=[];
    list.forEach(function(h,i){if(h.dawn)return;var n=num(h.temp);if(n===null){if(series.length)chunks.push(series);series=[];}else series.push([(i+.5)*100,26-(n-center)/span*30]);});
    if(series.length)chunks.push(series);
    function row(fn){return '<div class="spw-row">'+list.map(function(h,i){return '<div class="spw-hour">'+fn(h,i)+'</div>';}).join("")+'</div>';}
    return '<div class="spw-hours-scroll" tabindex="0" aria-label="Pronóstico por hora"><div class="spw-hours" style="min-width:'+Math.max(100,Math.round(list.length/6*100))+'%">'+
      row(function(h,i){return '<span>'+esc(h.dawn?time(h.time):(key==="current"&&i===0?"Ahora":time(h.time)))+'</span>'+(h.dawn?svg("dawn"):h.code==null?'':shape(h.code,h.is_day))+(h.dawn?'<strong class="spw-sunrise">Amanecer</strong>':'<strong>'+deg(h.temp)+'</strong>');})+
      '<svg class="spw-chart" viewBox="0 0 '+w+' 53" preserveAspectRatio="none" aria-hidden="true">'+chunks.map(function(points){return '<polyline points="'+points.map(function(p){return p.join(",");}).join(" ")+'" fill="none" stroke="#b8ccdf" stroke-width="2" vector-effect="non-scaling-stroke"/>'+points.map(function(p){return '<ellipse cx="'+p[0]+'" cy="'+p[1]+'" rx="5" ry="4" fill="white"/>';}).join("");}).join("")+'</svg>'+
      row(function(h){return h.dawn?'':'<span class="spw-rain">'+(h.pop==null?"—":'<em aria-hidden="true">♦</em> '+unit(h.pop,"%"))+'</span>';})+'</div></div>';
  }
  function items(d){
    var list=(d.hourly||[]).slice(0,6);
    var dawn=d.today&&d.today.sunrise;
    if(dawn&&list.length){for(var i=1;i<list.length;i++){var prior=list[i-1],next=list[i];if(prior.date===next.date&&prior.time<dawn&&dawn<next.time&&(!d.today.date||d.today.date===prior.date)){list.splice(i,0,{time:dawn,dawn:true});break;}}}
    return list;
  }
  function mountWeatherWalker(heading){
    var title=document.getElementById(heading),root=title&&title.closest(".spw");
    var screen=root&&root.closest(".screen"),back=root&&root.querySelector(".spw-back");
    var parked=back&&back.querySelector(".spw-mono-fijo");
    if(!screen||!parked||!window.MutationObserver||!window.matchMedia)return;
    var reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
    var cast=[
      {id:"azul",src:"assets/illustrations/smartpanel-horizonte-regreso.webp",pose:"assets/illustrations/smartpanel-horizonte-fijo.webp",time:4200},
      {id:"tablet",src:"assets/illustrations/smartpanel-tablet-regreso.webp",pose:"assets/illustrations/smartpanel-tablet-fijo.webp",time:4200},
      {id:"morado",src:"assets/illustrations/smartpanel-morado-regreso.webp",pose:"assets/illustrations/smartpanel-morado-fijo.webp",idle:"assets/illustrations/smartpanel-morado-brisa.webp",time:5080}
    ];
    var active=false,selected=null,img=null,url=null,end=null,serial=0,bodies={},pending={},upcoming=null;
    var characterKey="sp.weather.lastCharacter",bagKey="sp.weather.cast3.remaining",lastShown=null,bag=[];
    var ids=cast.map(function(c){return c.id;});
    try {
      lastShown=localStorage.getItem(characterKey);
      var saved=JSON.parse(localStorage.getItem(bagKey)||"[]");
      if(Array.isArray(saved))bag=ids.filter(function(id){return saved.indexOf(id)!==-1;});
    }catch(e){/* In-memory selection also works without storage. */}

    function rememberCharacter(entry){
      lastShown=entry.id;bag=bag.filter(function(id){return id!==entry.id;});
      root.setAttribute("data-personaje",entry.id);
      try {localStorage.setItem(characterKey,lastShown);localStorage.setItem(bagKey,JSON.stringify(bag));}catch(e){}
    }
    function discardUpcoming(item){
      if(!item)return;
      item.img.onload=item.img.onerror=null;
      URL.revokeObjectURL(item.url);
      if(upcoming===item)upcoming=null;
    }
    function clearPicture(){
      if(img){img.remove();img=null;}
      if(url){URL.revokeObjectURL(url);url=null;}
    }
    function stopMotion(){
      serial++;clearTimeout(end);
      back.removeAttribute("data-horizon-playing");back.removeAttribute("data-mono-phase");
      if(upcoming)discardUpcoming(upcoming);
      clearPicture();
    }
    function selectCharacter(){
      var options=cast.filter(function(c){return c.id!==lastShown&&bag.indexOf(c.id)!==-1;});
      if(!options.length){
        bag=ids.slice();
        options=cast.filter(function(c){return c.id!==lastShown;});
      }
      return options[Math.floor(Math.random()*options.length)]||cast[0];
    }
    function showPose(entry,ticket){
      if(parked.getAttribute("src")===entry.pose&&parked.complete&&parked.naturalWidth){rememberCharacter(entry);return Promise.resolve(true);}
      return new Promise(function(resolve){
        var next=new Image();
        next.onload=function(){
          if(ticket!==serial||!active){resolve(false);return;}
          // The previous still stays visible until the new pose is ready.
          next.className=parked.className;next.alt="";
          parked.parentNode.replaceChild(next,parked);parked=next;
          rememberCharacter(entry);resolve(true);
        };
        next.onerror=function(){resolve(false);};
        next.src=entry.pose;
      });
    }
    function clip(src){
      if(bodies[src])return Promise.resolve(bodies[src]);
      if(!pending[src])pending[src]=fetch(src).then(function(r){
        if(!r.ok)throw new Error("Sin animación");
        return r.blob();
      }).then(function(blob){
        if(!blob.size)throw new Error("Animación vacía");
        delete pending[src];bodies[src]=blob;return blob;
      }).catch(function(err){delete pending[src];throw err;});
      return pending[src];
    }
    function alive(ticket){return ticket===serial&&active&&!reduced.matches;}
    function showAnimation(blob,ticket,phase,next){
      if(!blob||!alive(ticket))return;
      if(upcoming)discardUpcoming(upcoming);
      var item={img:new Image(),url:URL.createObjectURL(blob)};
      upcoming=item;
      var im=item.img;
      im.className="spw-still-figure spw-horizon-motion";
      im.alt="";im.setAttribute("aria-hidden","true");
      im.onload=function(){
        if(upcoming!==item||!alive(ticket))return;
        if(im.naturalWidth!==320||im.naturalHeight!==320){stopMotion();return;}
        im.onload=im.onerror=null;upcoming=null;clearPicture();
        img=im;url=item.url;back.appendChild(im);
        back.setAttribute("data-horizon-playing","");
        back.setAttribute("data-mono-phase",phase);
        if(next)end=setTimeout(next.run,next.ms);
      };
      im.onerror=function(){if(upcoming===item&&alive(ticket))stopMotion();};
      im.src=item.url;
    }
    function start(){
      stopMotion();
      var entry=selected,ticket=serial;
      showPose(entry,ticket).then(function(visible){
        if(!visible||!alive(ticket)||!window.fetch||!window.URL||!URL.createObjectURL)return;
        var breeze=entry.idle?clip(entry.idle).catch(function(){return null;}):null;
        return clip(entry.src).then(function(blob){
          if(!alive(ticket))return;
          showAnimation(blob,ticket,"entrada",{
            ms:entry.time,
            run:function(){
              if(!alive(ticket))return;
              if(!breeze){stopMotion();return;}
              breeze.then(function(idle){
                if(!alive(ticket))return;
                if(idle)showAnimation(idle,ticket,"brisa",null);
                else stopMotion();
              });
            }
          });
        });
      }).catch(function(){if(ticket===serial)stopMotion();});
    }
    function sync(){
      var next=screen.classList.contains("active")&&!document.hidden;
      if(next===active)return;
      active=next;
      if(active){selected=selectCharacter();start();}
      else stopMotion();
    }
    function motionChanged(){if(active)start();}
    if(reduced.addEventListener)reduced.addEventListener("change",motionChanged);
    else if(reduced.addListener)reduced.addListener(motionChanged);
    var observer=new MutationObserver(sync);
    observer.observe(screen,{attributes:true,attributeFilter:["class"]});
    document.addEventListener("visibilitychange",sync);
    sync();
  }
  CSS += "\n/* A fresh native image per entry, with the final pose always available as a fallback. */\n.spw-back .spw-still-figure.spw-mono-fijo{transform:translate(-50%,-100%)}\n.spw-back .spw-still-figure.spw-horizon-motion{max-width:none;transform:translate(-30%,-100%)}\n.spw[data-light=night] .spw-horizon-motion{filter:brightness(.83) saturate(.87)}\n.spw[data-light=dusk] .spw-horizon-motion{filter:brightness(.92) saturate(.90)}\n.spw-back[data-horizon-playing] .spw-mono-fijo,.spw-back[data-horizon-playing] .spw-still-shadow{visibility:hidden}\n";
  CSS += "\n.spw-overcast-air{display:none}\n.spw[data-sky=overcast] .spw-overcast-air{display:block;position:absolute;inset:0 0 27%;pointer-events:none;background:url(\"assets/illustrations/smartpanel-nubes-cubiertas.webp\") 50% bottom / 112% 100% no-repeat;filter:brightness(.91) saturate(.79) url(#spw-covered-light)}\n.spw[data-sky=overcast] .spw-back::before{visibility:hidden}\n.spw[data-sky=overcast][data-light=dawn] .spw-overcast-air{filter:brightness(.81) sepia(.28) saturate(.75) url(#spw-covered-light)}\n.spw[data-sky=overcast][data-light=dusk] .spw-overcast-air{filter:brightness(.70) url(#spw-covered-light) url(#spw-dusk-cloud)}\n.spw[data-sky=overcast][data-light=night] .spw-overcast-air{filter:brightness(.46) saturate(.81) url(#spw-covered-light) brightness(.82) url(#spw-blue-hour)}\n@media(prefers-reduced-motion:no-preference){.spw[data-sky=overcast] .spw-overcast-air{animation:spw-covered-sky 33s ease-in-out infinite alternate}@keyframes spw-covered-sky{from{background-position:46% bottom}to{background-position:54% bottom}}}\n@media(max-width:680px) and (orientation:portrait){.spw-preview[data-sky=overcast] .spw-overcast-air{inset:0 0 auto;height:425px}}\n";
  CSS += ".spw-back[data-mono-phase=brisa] .spw-still-shadow{visibility:visible}";
  CSS += "\n.spw-wind-grass{position:absolute;inset:auto 0 0;height:15.5%;overflow:hidden;visibility:hidden;pointer-events:none;z-index:0;-webkit-mask-image:linear-gradient(180deg,transparent 0%,#000 24%,#000 84%,transparent 100%);mask-image:linear-gradient(180deg,transparent 0%,#000 24%,#000 84%,transparent 100%)}\n.spw-grass-raster{position:absolute;inset:0;overflow:hidden}\n.spw-grass-paint{position:absolute;left:0;right:0;pointer-events:none}\n.spw-grass-defs{position:absolute;width:0;height:0;pointer-events:none}\n@media(prefers-reduced-motion:no-preference){#screen-weather.active .spw-wind-grass[data-grass-wind=on]{visibility:visible}}\n@media(max-width:680px) and (orientation:portrait){.spw-preview .spw-wind-grass{top:366px;bottom:auto;height:59px}}\n";
  function paintGrassWind(root,speed){
    var band=root.querySelector(".spw-wind-grass"),back=band&&band.parentNode;
    if(!band||!back||!window.matchMedia||!window.MutationObserver||!window.CSS||
      !(window.CSS.supports("-webkit-mask-image","linear-gradient(black,transparent)")||window.CSS.supports("mask-image","linear-gradient(black,transparent)")))return;
    var state=root._grassWind;
    if(!state){
      var filter=root.querySelector(".spw-grass-defs"),warp=filter&&filter.querySelector("feDisplacementMap"),
          anim=filter&&filter.querySelector("animate"),paint=band.querySelector(".spw-grass-paint"),screen=root.closest(".screen");
      if(!warp||!anim||!screen||typeof anim.beginElement!=="function")return;
      var reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
      state=root._grassWind={speed:0,running:false,period:null};
      state.sync=function(){
        var on=state.speed>=2&&!reduced.matches&&!document.hidden&&screen.classList.contains("active");
        var period=Math.max(2.25,7.1-state.speed*.085).toFixed(2)+"s";
        if(!on){
          if(state.running)try{anim.endElement();}catch(e){}
          state.running=false;band.setAttribute("data-grass-wind","off");
          return;
        }
        // Copy the photograph at exactly the same full-scene scale and position;
        // only the thin, feathered strip at the foot of the scene is displaced.
        var style=getComputedStyle(back);
        paint.style.height=back.offsetHeight+"px";paint.style.top=-band.offsetTop+"px";
        var light=root.getAttribute("data-light"),low=light==="dusk"||light==="night";
        paint.style.backgroundImage=low?'url("assets/illustrations/samsung-day.webp")':style.backgroundImage;
        paint.style.backgroundPosition=low?"center":style.backgroundPosition;
        paint.style.backgroundSize=low?"100% 100%":style.backgroundSize;
        paint.style.backgroundRepeat=low?"no-repeat":style.backgroundRepeat;
        warp.setAttribute("scale",Math.min(28,state.speed*.62).toFixed(2));
        if(!state.running||period!==state.period){
          if(state.running)try{anim.endElement();}catch(e){}
          anim.setAttribute("dur",period);
          try{anim.beginElement();}catch(e){return;}
          state.running=true;state.period=period;
        }
        band.setAttribute("data-grass-wind","on");
      };
      var observer=new MutationObserver(state.sync);
      observer.observe(screen,{attributes:true,attributeFilter:["class"]});
      if(reduced.addEventListener)reduced.addEventListener("change",state.sync);
      else if(reduced.addListener)reduced.addListener(state.sync);
      document.addEventListener("visibilitychange",state.sync);
      window.addEventListener("resize",state.sync);
    }
    state.speed=typeof speed==="number"&&isFinite(speed)?Math.max(0,Math.min(65,speed)):0;
    state.sync();
  }
  CSS += "\n/* Civil twilight: fade the scenery, not the text or the forecast cards. */\n.spw-twilight-night,.spw-overcast-night{display:none;pointer-events:none}\n.spw[data-twilight] .spw-twilight-night{\n  display:block;position:absolute;inset:0;opacity:var(--spw-night-mix,0);\n  background:linear-gradient(90deg,rgba(4,22,58,.13),rgba(4,22,58,.08) 47%,rgba(2,18,49,.44) 72%,rgba(2,18,49,.58)) center 52%/cover no-repeat,\n             linear-gradient(0deg,#061937 0%,transparent 32%) center 52%/cover no-repeat,\n             url(\"assets/illustrations/samsung-night.webp\") center 52%/cover no-repeat;\n}\n.spw[data-sky=overcast] .spw-overcast-night{\n  display:block;position:absolute;inset:0 0 27%;opacity:var(--spw-cloud-blue,0);\n  background:url(\"assets/illustrations/smartpanel-nubes-cubiertas.webp\") 50% bottom / 112% 100% no-repeat;\n  filter:brightness(.46) saturate(.81) url(#spw-covered-light) brightness(.82) url(#spw-blue-hour) brightness(var(--spw-cloud-glow,1));\n}\n.spw[data-twilight] .spw-wind-grass{opacity:calc(1 - var(--spw-night-mix,0))}\n@media(prefers-reduced-motion:no-preference){\n  .spw[data-twilight] .spw-twilight-night,.spw[data-twilight] .spw-overcast-night,.spw[data-twilight] .spw-wind-grass{transition:opacity 15s linear}\n  .spw[data-sky=overcast] .spw-overcast-night{animation:spw-covered-sky 33s ease-in-out infinite alternate}\n}\n@media(max-width:680px) and (orientation:portrait){\n  .spw-preview[data-twilight] .spw-twilight-night{\n    background:#061f4b linear-gradient(0deg,#061f4b 1%,transparent 25%) center top/100% 425px no-repeat;\n    background-image:linear-gradient(0deg,#061f4b 1%,transparent 25%),linear-gradient(90deg,#07173444,transparent 90%),url(\"assets/illustrations/samsung-night-portrait.webp\");\n    background-size:100% 425px,100% 425px,auto 425px;background-position:center top,center top,70% top;\n    background-repeat:no-repeat;\n  }\n  .spw-preview[data-twilight][data-sky=overcast] .spw-overcast-night{inset:0 0 auto;height:425px}\n}\n";

  CSS += "\n/* Keep the grassy bank visible under the character in the low-light scene. */\n.spw-shore-floor{display:none;pointer-events:none}\n.spw[data-light=dusk],.spw[data-light=night]{--spw-shore-light:calc(.68 - .12 * var(--spw-night-mix,0))}\n.spw[data-light=night]{--spw-shore-light:.56}\n.spw[data-light=dusk] .spw-shore-floor,.spw[data-light=night] .spw-shore-floor{\n  display:block;position:absolute;inset:auto 0 0;height:14%;z-index:0;\n  background:url(\"assets/illustrations/samsung-day.webp\") center bottom / 100% 714.2857% no-repeat;\n  -webkit-mask-image:linear-gradient(180deg,transparent 6%,#0005 28%,#000 62%);\n  mask-image:linear-gradient(180deg,transparent 6%,#0005 28%,#000 62%);\n}\n.spw[data-light=dusk] .spw-shore-floor,.spw[data-light=night] .spw-shore-floor,\n.spw[data-light=dusk] .spw-grass-paint,.spw[data-light=night] .spw-grass-paint{\n  filter:brightness(var(--spw-shore-light,.56)) saturate(.86) url(#spw-shore-green);\n}\n.spw[data-light=dusk] .spw-wind-grass,.spw[data-light=night] .spw-wind-grass{\n  height:14%;-webkit-mask-image:linear-gradient(180deg,transparent 35%,#000 63%,#000 84%,transparent 100%);\n  mask-image:linear-gradient(180deg,transparent 35%,#000 63%,#000 84%,transparent 100%);\n}\n.spw[data-twilight] .spw-wind-grass{opacity:1}\n@media(max-width:680px) and (orientation:portrait){\n  .spw-preview[data-light=dusk] .spw-shore-floor,.spw-preview[data-light=night] .spw-shore-floor{\n    top:365px;bottom:auto;height:60px;background-size:100% 425px;\n  }\n  .spw-preview[data-light=dusk] .spw-wind-grass,.spw-preview[data-light=night] .spw-wind-grass{height:59px}\n}\n";

  function render(){
    var heading="spw-title-"+(++id);
    window.setTimeout(function(){mountWeatherWalker(heading);},0);
    return '<style>'+CSS+'</style><main class="spw" aria-label="Tiempo actual"><div class="spw-back" aria-hidden="true"><span class="spw-twilight-night"></span><span class="spw-overcast-air"></span><span class="spw-overcast-night"></span><span class="spw-shore-floor"></span><span class="spw-wind-grass" data-grass-wind="off" aria-hidden="true"><span class="spw-grass-raster" style="filter:url(#'+heading+'-grass)"><span class="spw-grass-paint"></span></span></span><svg class="spw-grass-defs" aria-hidden="true" focusable="false" width="0" height="0"><defs><filter id="spw-dusk-cloud" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="table" tableValues=".14 .28 .51 .78 .97 1"/><feFuncG type="table" tableValues=".10 .19 .285 .48 .62 .86"/><feFuncB type="table" tableValues=".21 .35 .455 .69 .75 .88"/></feComponentTransfer></filter><filter id="spw-shore-green" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix values=".78 0 0 0 0  0 1.07 0 0 0  0 0 .86 0 .015  0 0 0 1 0"/></filter><filter id="spw-blue-hour" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feColorMatrix values=".59 0 0 0 0  0 .93 0 0 0  0 0 1.39 0 0  0 0 0 1 0"/></filter><filter id="spw-covered-light" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="table" tableValues=".18 .52 .78 .92 .975 1"/><feFuncG type="table" tableValues=".18 .52 .78 .92 .975 1"/><feFuncB type="table" tableValues=".18 .52 .78 .92 .975 1"/></feComponentTransfer></filter><filter id="'+heading+'-grass" x="-4%" y="0%" width="108%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".028 .073" numOctaves="2" seed="11" result="grassNoise"></feTurbulence><feOffset in="grassNoise" result="grassFlow"><animate attributeName="dx" values="0;9;18;8;0" keyTimes="0;.21;.52;.81;1" dur="7s" begin="indefinite" repeatCount="indefinite"></animate></feOffset><feColorMatrix in="grassFlow" type="matrix" values="1 0 0 0 0  0 0 0 0 .5  0 0 1 0 0  0 0 0 1 0" result="grassHorizontal"></feColorMatrix><feDisplacementMap in="SourceGraphic" in2="grassHorizontal" scale="0" xChannelSelector="R" yChannelSelector="G"></feDisplacementMap></filter></defs></svg><span class="spw-still-shadow"></span><img class="spw-still-figure spw-mono spw-mono-fijo" src="assets/illustrations/smartpanel-horizonte-fijo.webp" alt="" decoding="async"></div><header class="spw-top"><div><time class="js-clock"></time><span class="js-pill searchbox" role="status"><span class="js-pill-text">Conectando…</span></span></div><button type="button" class="spw-btn js-open-settings">Ajustes</button></header>'+
      '<div class="spw-wrap"><section class="spw-hero" aria-labelledby="'+heading+'"><h1 class="spw-city" id="'+heading+'">Tiempo actual</h1><div class="spw-now">—</div><p class="spw-cond"></p><div class="spw-detail"></div><div class="spw-stamp"></div></section>'+
      '<div class="spw-cards"><section class="spw-card spw-hourly" aria-label="Pronóstico por hora"><p class="spw-summary">Esperando datos del tiempo…</p><div class="spw-hour-data"></div><button type="button" class="spw-link" data-w="forecast" disabled>Previsión de 48 horas <span aria-hidden="true">›</span></button></section>'+
      '<section class="spw-card spw-today" aria-label="Condiciones de hoy"><p class="spw-kicker"></p><div class="spw-today-line"><div class="spw-today-copy"></div><strong class="spw-today-number"></strong></div><div class="spw-pagination" aria-label="Datos de hoy">'+["Temperatura","Viento","Índice UV","Presión","Humedad","Visibilidad"].map(function(n,i){return '<button type="button" class="spw-page" data-w="metric" data-n="'+i+'" aria-label="'+n+'" aria-pressed="'+(i===0)+'"><i></i></button>';}).join("")+'</div></section>'+
      '<section class="spw-card spw-outlook" aria-label="Pronóstico diario"></section></div></div>'+
      '<div class="spw-sheet" hidden><section class="spw-dialog" role="dialog" aria-modal="true" aria-label="Previsión de 48 horas"><header class="spw-dtop"><h2>Previsión de 48 horas</h2><button type="button" class="spw-btn" data-w="close">Cerrar</button></header><div class="spw-hourly spw-sheet-hours"></div><footer class="spw-nav"><button type="button" class="spw-btn" data-w="prev">Anterior</button><span class="spw-range" aria-live="polite"></span><button type="button" class="spw-btn" data-w="next">Siguiente</button></footer></section></div></main>';
  }
  function metric(root,n){
    var d=root._weather||{}, c=d.current||{}, prev=d.yesterday||{}, diff=num(c.max)!==null&&num(prev.max)!==null?Math.round(c.max-prev.max):null, rows=[
      [svg("therm")+"Temperatura de hoy",diff===null?"Máxima y mínima previstas":diff===0?"Máxima igual a la de ayer":diff<0?"Temperatura más baja que ayer":"Temperatura más alta que ayer",diff===null?deg(c.max)+" / "+deg(c.min):Math.abs(diff)+"°"+(diff<0?"↓":diff>0?"↑":"")],
      [(SP.icons.wind||"")+"Viento","Rachas: "+unit(c.wind_gusts," km/h"),unit(c.wind_speed," km/h")],
      [(SP.icons.sun||"")+"Índice UV",c.uv_label||"Sin datos",unit(c.uv,"")],
      [(SP.icons.gauge||"")+"Presión",c.pressure_trend==null?"Sin tendencia":c.pressure_trend<0?"Bajando":c.pressure_trend>0?"Subiendo":"Estable",unit(c.pressure," hPa")],
      [(SP.icons.drop||"")+"Humedad","Punto de rocío: "+deg(c.dew_point),unit(c.humidity,"%")],
      [(SP.icons.eye||"")+"Visibilidad","Precipitación: "+(typeof c.precipitation==="number"?c.precipitation+" mm":"—"),unit(c.visibility_km," km")]
    ], r=rows[n]||rows[0];
    root._metric=n;
    put(root,".spw-kicker",r[0]);put(root,".spw-today-copy",esc(r[1]));put(root,".spw-today-number",esc(r[2]));
    var btn=root.querySelectorAll(".spw-page");for(var i=0;i<btn.length;i++)btn[i].setAttribute("aria-pressed",i===n?"true":"false");
  }
  function sheet(root){
    var all=(root._weather.hourly||[]).slice(0,48),last=Math.max(0,Math.ceil(all.length/6)-1),p=Math.max(0,Math.min(last,root._page||0)),hs=all.slice(p*6,p*6+6);
    root._page=p;
    put(root,".spw-sheet-hours",chartHours(hs,"forecast"));
    put(root,".spw-range",all.length?(p*6+1)+"–"+(p*6+hs.length)+" de "+all.length+" h":"Sin datos");
    root.querySelector('[data-w="prev"]').disabled=p===0;
    root.querySelector('[data-w="next"]').disabled=p>=last;
  }
  function bind(root){
    if(root._bound)return;root._bound=true;
    var overlay=root.querySelector(".spw-sheet"), open=root.querySelector('[data-w="forecast"]');
    function close(){overlay.hidden=true;open.focus();}
    root.addEventListener("click",function(e){
      if(e.target===overlay){close();return;}
      var t=e.target;while(t&&t!==root&&!t.getAttribute("data-w"))t=t.parentElement;
      if(!t||t===root)return;
      var k=t.getAttribute("data-w");
      if(k==="metric"){metric(root,Number(t.getAttribute("data-n")));return;}
      if(k==="close"){close();return;}
      if(!root._weather)return;
      if(k==="forecast"){if(overlay.hidden){root._page=0;overlay.hidden=false;sheet(root);root.querySelector('[data-w="close"]').focus();}}
      if(k==="prev"||k==="next"){root._page+=(k==="next"?1:-1);sheet(root);}
    });
    ["touchstart","touchmove","touchend"].forEach(function(k){root.addEventListener(k,function(e){var n=e.target;while(n&&n!==root){if(n.classList&&(n.classList.contains("spw-hours-scroll")||n.classList.contains("spw-sheet"))){e.stopPropagation();return;}n=n.parentElement;}},{passive:true});});
    root.addEventListener("keydown",function(e){if(e.target.classList&&e.target.classList.contains("spw-hours-scroll")&&(e.key==="ArrowLeft"||e.key==="ArrowRight"))e.stopPropagation();if(overlay.hidden)return;if(e.key==="Escape"){e.preventDefault();close();}if(e.key==="Tab"){var buttons=overlay.querySelectorAll("button:not([disabled])"), a=buttons[0],b=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();b.focus();}else if(!e.shiftKey&&document.activeElement===b){e.preventDefault();a.focus();}}});
  }

  function solarMinutes(s){
    var m=/^(\d{2}):(\d{2})$/.exec(s||"");
    if(!m||+m[1]>23||+m[2]>59)return null;
    return +m[1]*60 + +m[2];
  }

  function sceneLight(d,now){
    var c=d.current||{}, today=d.today||{}, day=c.is_day===true||c.is_day===1||c.is_day==="1";
    var t=null, localDate="", solarDay=today;
    if(d.timezone&&typeof Intl!=="undefined"){
      try{
        var parts=new Intl.DateTimeFormat("en-GB",{
          timeZone:d.timezone,year:"numeric",month:"2-digit",day:"2-digit",
          hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"
        }).formatToParts(now), fields={};
        parts.forEach(function(x){fields[x.type]=x.value;});
        localDate=fields.year+"-"+fields.month+"-"+fields.day;
        var list=[today].concat(d.daily||[]);
        for(var i=0;i<list.length;i++)if(list[i]&&list[i].date===localDate){
          solarDay=list[i];t=solarMinutes(fields.hour+":"+fields.minute);
          if(t!==null)t+=(+fields.second||0)/60;
          break;
        }
      }catch(e){ /* Older WebViews may not support named-zone formatting. */ }
    }
    if(t===null){
      var seen=d.observed_at||"";
      if(seen&&today.date===seen.slice(0,10)){
        solarDay=today;t=solarMinutes(seen.slice(11,16));
      }
    }
    var rise=solarMinutes(solarDay.sunrise),set=solarMinutes(solarDay.sunset);
    if(t!==null&&rise!==null&&set!==null&&rise<set){
      if(t>=rise-14&&t<rise+63)return {phase:"dawn",mix:null};
      // Approximate civil twilight around Santiago: 28 minutes after sunset.
      if(t>=set-48&&t<set+28)return {phase:"dusk",mix:t<set?null:(t-set)/28};
      return {phase:t>=rise&&t<set?"day":"night",mix:null};
    }
    return {phase:day?"day":"night",mix:null};
  }

  var panelTwilightColors = [["matte","#373753","#0a1b36"],["card","#3b3757ef","#112b52ef"],["control","#554e77","#244774"],["field","#413b62","#18355d"],["chip","#ead4ff1b","#afceff1b"],["top","#473e64ed","#173760ed"],["popover","#413959f8","#102b50f8"],["chrome","#483f64ed","#132e55ed"],["scrim","#231d38c9","#07172ec9"],["accent","#edd0e7","#b5d4ff"],["ink","#392942","#10284b"],["rim","#e7c8ff50","#afcdff50"],["art-start","#b182a9","#648fca"],["art-end","#4e4b77","#254879"]], panelSky = [["#84536e","#102954"],["#555a81","#375e97"],["#3a395a","#102745"]], lastPanelMix = null;
  function blueProgress(mix){return 1-Math.pow(1-mix,2.65);}
  function panelColor(a,b,p){
    var out=[];
    for(var i=1;i<a.length;i+=2){
      var x=parseInt(a.slice(i,i+2),16),y=parseInt(b.slice(i,i+2),16);
      out.push(Math.round(x+(y-x)*p));
    }
    return out.length===4?"rgba("+out.slice(0,3).join(",")+","+(out[3]/255).toFixed(3)+")":"rgb("+out.join(",")+")";
  }
  function paintPanelLight(light,mix){
    var doc=document.documentElement, p=light==="dusk"&&typeof mix==="number"&&mix>0?blueProgress(mix):null;
    if(doc.getAttribute("data-sp-light")!==light)doc.setAttribute("data-sp-light",light);
    if(p===lastPanelMix)return;
    lastPanelMix=p;
    panelTwilightColors.forEach(function(x){
      var name="--sp-"+x[0];
      if(p===null)doc.style.removeProperty(name);
      else doc.style.setProperty(name,panelColor(x[1],x[2],p));
    });
    if(p===null)doc.style.removeProperty("--sp-ambient");
    else {
      var c=panelSky.map(function(x){return panelColor(x[0],x[1],p);});
      doc.style.setProperty("--sp-ambient","radial-gradient(ellipse at 12% 91%,"+c[0]+" 0%,transparent 61%),radial-gradient(ellipse at 94% 4%,"+c[1]+" 0%,transparent 62%),"+c[2]);
    }
  }

  function paintClockFallback(){
    var now=new Date(), hour=now.getHours();
    paintPanelLight(hour<6||hour>=21?"night":hour<8?"dawn":hour<19?"day":"dusk");
  }

  function trackLight(root){
    if(panelStage&&panelStage.contains(root)){
      panelSolarRoot=root;
      return;
    }
    if(root._lightTimer)return;
    root._lightTimer=window.setInterval(function(){
      if(!root.isConnected){window.clearInterval(root._lightTimer);root._lightTimer=0;return;}
      if(root._weather&&!document.hidden)paintScene(root,root._weather);
    },15000);
  }

  function refreshPanelLight(){
    if(document.hidden)return;
    if(panelSolarRoot&&panelSolarRoot._weather)paintScene(panelSolarRoot,panelSolarRoot._weather);
    else paintClockFallback();
  }

  if(panelStage){
    refreshPanelLight();
    window.setInterval(refreshPanelLight,15000);
    document.addEventListener("visibilitychange",refreshPanelLight);
  }

  function paintScene(root,d){
    var code=d.current.code, scene=sceneLight(d,new Date()), light=scene.phase;
    if(scene.mix!==null){
      root.style.setProperty("--spw-night-mix",scene.mix.toFixed(4));
      // Blue tones arrive earlier than the full drop in light.
      root.style.setProperty("--spw-cloud-blue", blueProgress(scene.mix).toFixed(4));
      root.style.setProperty("--spw-cloud-glow", (1+.38*(1-scene.mix)).toFixed(4));
      root.setAttribute("data-twilight","");
    }else if(root.hasAttribute("data-twilight")){
      root.removeAttribute("data-twilight");
      root.style.removeProperty("--spw-night-mix");
      root.style.removeProperty("--spw-cloud-blue");
      root.style.removeProperty("--spw-cloud-glow");
    }
    var sky=code===0?"clear":code===45||code===48?"fog":code>=51?"rain":code===3?"overcast":"cloud";
    if(panelStage&&panelStage.contains(root))paintPanelLight(light,scene.mix);
    if(root.getAttribute("data-light")!==light)root.setAttribute("data-light",light);
    root.setAttribute("data-sky",sky);
    root.setAttribute("data-clouds",typeof code==="number"&&code>=1&&sky!=="fog"?"on":"off");
    paintGrassWind(root,d.current.wind_speed);
  }

  function update(el,d){
    var root=el.querySelector(".spw");if(!root||!d||!d.current)return;
    var c=d.current,t=d.today||{},out=[];
    root._weather=d;bind(root);root.setAttribute("data-forecast","");paintScene(root,d);trackLight(root);root.querySelector('[data-w="forecast"]').disabled=!(d.hourly&&d.hourly.length);
    put(root,".spw-city",esc((d.place||"").split(",")[0]||"Tiempo actual"));
    put(root,".spw-now",deg(c.temp));put(root,".spw-cond",esc(c.desc||""));
    put(root,".spw-detail","↑ "+deg(c.max)+" / ↓ "+deg(c.min)+"<br>Sensación térmica "+deg(c.feels_like));
    var obs=c.time||(d.observed_at||"").slice(11,16);
    put(root,".spw-stamp",esc(t.weekday||"")+(obs?" · "+esc(time(obs)):""));
    put(root,".spw-summary",esc(d.summary||"Pronóstico para las próximas horas"));
    put(root,".spw-hour-data",chartHours(items(d),"current"));
    metric(root,root._metric||0);
    if(d.yesterday)out.push({weekday:"Ayer",min:d.yesterday.min,max:d.yesterday.max,code:d.yesterday.code});
    out.push({weekday:"Hoy",min:c.min,max:c.max,code:c.code,pop:c.precip_prob});
    out=out.concat((d.daily||[]).filter(function(x){return !t.date||x.date!==t.date;}).slice(0,d.yesterday?1:2));
    put(root,".spw-outlook",out.map(function(x){return '<div class="spw-day-row"><span>'+esc(x.weekday||"")+'</span><span>'+unit(x.pop,"%")+'</span>'+(x.code==null?'<span></span>':shape(x.code,1))+'<strong>'+deg(x.max)+' '+deg(x.min)+'</strong></div>';}).join(""));
    if(!root.querySelector(".spw-sheet").hidden)sheet(root);
  }
  return {render:render,update:update};
}

  var samsung = samsungWeather(SP, ".spw{position:absolute;inset:0;overflow:auto;background:#06204a;color:#fff;font:inherit;line-height:1.35;isolation:isolate;--soft:#d1ddef;--glass:rgba(3,25,61,.64);--rule:rgba(205,229,255,.19)}\n.spw *{box-sizing:border-box}.spw h1,.spw h2,.spw p{margin:0}.spw button{font:inherit;color:inherit;cursor:pointer}.spw button:focus-visible{outline:2px solid #fff;outline-offset:3px}.spw-back{position:absolute;inset:0;background-image:linear-gradient(90deg,rgba(4,22,58,.13),rgba(4,22,58,.08) 47%,rgba(2,18,49,.44) 72%,rgba(2,18,49,.58)),linear-gradient(0deg,#061937 0%,transparent 32%),url(\"assets/illustrations/samsung-night.webp\");background-size:cover;background-position:center 52%;background-repeat:no-repeat;z-index:-1}.spw.day .spw-back{filter:brightness(1.2) saturate(.86)}.spw-top{display:flex;justify-content:space-between;align-items:center;padding:0 4%;height:68px;font-size:17px;position:relative}.spw-top > div{display:flex;gap:18px;align-items:center}.spw-top .searchbox{position:static;width:auto;min-width:0;height:auto;background:none;border:none;padding:0;margin:0;font-size:13px;color:#e4ebf5;box-shadow:none}.spw-btn{border:1px solid #fff4;background:#0a2456a8;border-radius:99px;padding:9px 16px;min-height:42px}.spw-wrap{display:grid;grid-template-columns:.85fr 1.15fr;gap:4%;padding:8px 4% 72px;max-width:1800px;margin:0 auto}.spw-hero{min-width:0;padding:14px 0 0;align-self:start;text-shadow:0 2px 13px #06143390}.spw .spw-city{font-size:39px;font-weight:700;letter-spacing:-.7px}.spw-now{font-size:142px;line-height:1.05;letter-spacing:-9px;font-weight:400;margin:19px 0 4px}.spw-cond{font-size:37px;font-weight:650;line-height:1.2}.spw-detail{font-size:22px;font-weight:550;margin-top:38px;line-height:1.45}.spw-stamp{font-size:19px;color:#edf4ff;margin-top:2px}.spw-cards{display:grid;gap:13px;align-content:start;min-width:0}.spw-card{min-width:0;border-radius:29px;background:var(--glass);overflow:hidden}.spw-hourly{padding:19px 23px 10px;background:linear-gradient(175deg,rgba(5,27,71,.70),rgba(2,35,55,.85));}.spw-summary{font-size:19px;font-weight:650;line-height:1.55;padding-bottom:12px;border-bottom:1px solid var(--rule);min-height:43px}.spw-hours-scroll{overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:thin;touch-action:pan-x}.spw-hours{min-width:100%;padding-top:13px}.spw-row{display:flex}.spw-hour{flex:1 1 0;min-width:0;text-align:center;white-space:nowrap;font-size:14px;color:var(--soft);font-variant-numeric:tabular-nums}.spw-hour strong{display:block;margin-top:3px;color:#fff;font-size:25px;font-weight:650}.spw-hour .spw-sunrise{font-size:15px;margin:10px 0 5px}.spw-hour svg{display:block;width:33px;height:33px;margin:7px auto 0}.spw-chart{display:block;width:100%;height:53px;margin-top:0;overflow:visible}.spw-rain{font-size:13px;color:#e0eaf5}.spw-rain em{color:#a3bfce;font-style:normal}.spw-link{display:flex;align-items:center;justify-content:flex-end;gap:9px;margin:7px 0 0 auto;padding:7px 0;min-height:38px;background:none;border:0;font-size:16px;color:#e6efff!important}.spw-link span{font-size:27px;line-height:.6}.spw-today{padding:15px 23px 9px;min-height:109px}.spw-kicker{display:flex;align-items:center;gap:8px;color:#e1eafa;font-size:16px}.spw-kicker svg{width:20px;height:20px}.spw-today-line{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:5px}.spw-today-copy{font-size:19px;font-weight:650}.spw-today-number{font-size:33px;white-space:nowrap;letter-spacing:-.8px}.spw-pagination{display:flex;justify-content:center;gap:1px;margin-top:3px}.spw-page{width:30px;height:26px;border:0;background:none;display:grid;place-items:center}.spw-page i{width:7px;height:7px;background:#a9bcde;opacity:.55;border-radius:50%}.spw-page[aria-pressed=true] i{background:#fff;opacity:1}.spw-outlook{padding:4px 23px}.spw-day-row{display:grid;grid-template-columns:1.2fr .6fr .55fr 1fr;align-items:center;gap:7px;min-height:46px;border-bottom:1px solid var(--rule);font-size:15px}.spw-day-row:last-child{border:0}.spw-day-row svg{height:28px;width:28px;margin:auto}.spw-day-row span:nth-child(2){text-align:right;color:var(--soft)}.spw-day-row strong{text-align:right;font-variant-numeric:tabular-nums}.spw-sheet[hidden]{display:none!important}.spw-sheet{position:absolute;inset:0;z-index:3;display:flex;align-items:center;justify-content:center;padding:22px;background:#020c23b9}.spw-dialog{width:min(820px,100%);max-height:100%;overflow:auto;border-radius:25px;border:1px solid #cce2ff50;background:#0b254d;padding:23px;box-shadow:0 10px 55px #0005}.spw-dtop{display:flex;align-items:center;justify-content:space-between;gap:12px}.spw-dtop h2{font-size:25px}.spw-sheet .spw-hourly{padding:15px 0 3px;background:none}.spw-nav{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:12px}.spw-nav button:disabled{opacity:.35;cursor:default}.spw-empty{display:block;padding:19px 0;color:var(--soft)}.spw-preview{font:15px Roboto,\"Segoe UI\",sans-serif}.spw-preview .spw-body{position:relative}\n@media (orientation:landscape) and (max-height:650px){.spw-preview .spw-top{height:53px}.spw-preview .spw-wrap{gap:5%;padding-top:10px}.spw-preview .spw-cards{gap:11px}.spw-preview .spw-hero{padding-top:14px}.spw-preview .spw-now{font-size:clamp(90px,10vw,132px)}}\n.spw-compact .spw-top{height:61px}.spw-compact .spw-wrap{padding-top:1px;gap:3.5%}.spw-compact .spw-cards{gap:11px}.spw-compact .spw-today{min-height:102px}\n@media(max-width:680px) and (orientation:portrait){.spw-preview{position:relative;min-height:100vh}.spw-preview .spw-back{background-size:auto 410px;background-position:60% 0;background-image:linear-gradient(0deg,#061f4b 0%,transparent 24%),linear-gradient(90deg,#07173444,transparent 90%),url(\"assets/illustrations/samsung-night.webp\")}.spw-preview .spw-top{height:48px;padding:0 7%;font-size:14px}.spw-preview .spw-top > div{gap:9px}.spw-preview .spw-top .searchbox{font-size:11px}.spw-preview .spw-top .spw-btn{padding:4px 9px;min-height:34px;font-size:12px}.spw-preview .spw-wrap{display:block;padding:0 12px 26px}.spw-preview .spw-hero{height:320px;padding:16px 20px 0}.spw-preview .spw-city{font-size:26px}.spw-preview .spw-now{font-size:80px;letter-spacing:-5px;margin:20px 0 10px}.spw-preview .spw-cond{font-size:24px}.spw-preview .spw-detail{margin-top:31px;font-size:16px}.spw-preview .spw-stamp{font-size:15px}.spw-preview .spw-cards{gap:11px}.spw-preview .spw-card{border-radius:25px}.spw-preview .spw-hourly{padding:13px 21px 9px}.spw-preview .spw-summary{font-size:15px;line-height:1.55;padding-bottom:13px}.spw-preview .spw-hour{font-size:12px}.spw-preview .spw-hour strong{font-size:18px}.spw-preview .spw-hour .spw-sunrise{font-size:12px}.spw-preview .spw-hour svg{width:26px;height:26px}.spw-preview .spw-rain{font-size:11px}.spw-preview .spw-chart{height:45px}.spw-preview .spw-link{font-size:13px}.spw-preview .spw-today{padding:13px 21px 7px}.spw-preview .spw-today-copy{font-size:15px}.spw-preview .spw-today-number{font-size:26px}.spw-preview .spw-kicker{font-size:13px}.spw-preview .spw-outlook{padding:4px 21px}.spw-preview .spw-sheet{position:fixed;z-index:10;padding:14px}}\n.spw-back{background-size:cover}\n@media(max-width:680px) and (orientation:portrait){.spw-preview .spw-back{background-color:#061f4b;background-size:100% 425px,100% 425px,auto 425px;background-position:center top,center top,70% top;background-image:linear-gradient(0deg,#061f4b 1%,transparent 25%),linear-gradient(90deg,#07173444,transparent 90%),url(\"assets/illustrations/samsung-night-portrait.webp\")}}\n\n/* Samsung-inspired atmosphere. Only the scene moves, and only while visible. */\n.spw-back{--spw-art:url(\"assets/illustrations/samsung-night.webp\");--spw-scene-position:center 52%;--spw-cloud-x:43px;--spw-lake-top:79%;--spw-lake-left:49%;--spw-lake-width:57%;overflow:hidden}\n@media(max-width:680px) and (orientation:portrait){\n  .spw-preview .spw-back{--spw-art:url(\"assets/illustrations/samsung-night-portrait.webp\");--spw-scene-position:70% top;--spw-cloud-x:24px;--spw-lake-top:325px;--spw-lake-left:34%;--spw-lake-width:65%}\n}\n@media(prefers-reduced-motion:no-preference){\n  @supports (mask-image:linear-gradient(#000,transparent)) or (-webkit-mask-image:linear-gradient(#000,transparent)){\n    .screen.active .spw-back::before,.spw-preview .spw-back::before{content:\"\";position:absolute;inset:0;pointer-events:none;background:var(--spw-art) var(--spw-scene-position)/cover no-repeat;-webkit-mask-image:linear-gradient(#000 0%,#000 18%,#000a 32%,transparent 53%);mask-image:linear-gradient(#000 0%,#000 18%,#000a 32%,transparent 53%);transform-origin:50% 0;animation:spw-cloud-drift 16s ease-in-out infinite alternate}\n    .screen.active .spw-back::after,.spw-preview .spw-back::after{content:\"\";position:absolute;pointer-events:none;top:var(--spw-lake-top);left:var(--spw-lake-left);width:var(--spw-lake-width);height:7%;transform:translate(-50%,-25%);-webkit-mask-image:radial-gradient(ellipse,#000 2%,#000b 35%,transparent 73%);mask-image:radial-gradient(ellipse,#000 2%,#000b 35%,transparent 73%);background:repeating-linear-gradient(177deg,transparent 0 5px,#7ad4ff61 6px,transparent 8px 12px);mix-blend-mode:screen;animation:spw-lake-light 5.8s ease-in-out infinite alternate}\n    @media(max-width:680px) and (orientation:portrait){\n      .spw-preview .spw-back::before{inset:0 0 auto;height:425px;background-size:auto 425px}\n      .spw-preview .spw-back::after{height:32px}\n    }\n  }\n}\n@keyframes spw-cloud-drift{from{transform:translate3d(calc(-1 * var(--spw-cloud-x)),0,0) scale(1.11);opacity:.63}to{transform:translate3d(var(--spw-cloud-x),-5px,0) scale(1.11);opacity:.82}}\n@keyframes spw-lake-light{from{transform:translate3d(-51%,-24%,0) scaleX(.86);opacity:.08}to{transform:translate3d(-46%,-11%,0) scaleX(1.08);opacity:.55}}\n.spw:not([data-clouds=\"on\"]) .spw-back::before{display:none}\n@media(prefers-reduced-motion:no-preference){\n\n\n\n\n\n\n\n\n}\n");
  SP.registerScreen({
    id: "weather", name: "El tiempo", accent: "#f5c04a",
    endpoint: "weather", refreshMs: 5 * 60000,
    render: samsung.render, update: samsung.update
  });
  SP.registerScreen({id:"weatherforecast",name:"Pronóstico",accent:"#f5c04a",endpoint:"weather",refreshMs:300000,render:elegantForecast,update:forecastUpdate});
})(window.SP = window.SP || {});

