/* Iconos SVG en línea (sin dependencias, funcionan sin Internet). */
(function (SP) {
  "use strict";

  function stroke(body, extra) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"' + (extra || "") + ">" + body + "</svg>";
  }

  var I = {
    pin: stroke('<path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.3"/>'),
    chevron: stroke('<path d="M6 9l6 6 6-6"/>'),
    search: stroke('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
    wind: stroke('<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h8"/>'),
    drop: stroke('<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/>'),
    sun: stroke('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    gauge: stroke('<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/><circle cx="12" cy="16" r="1.2"/>'),
    eye: stroke('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    rain: stroke('<path d="M7 15a4.5 4.5 0 1 1 1.2-8.8A5.5 5.5 0 0 1 19 8.5a3.5 3.5 0 0 1-1 6.5"/><path d="M8 18l-1 2M12 18l-1 2M16 18l-1 2"/>'),
    arrowUp: stroke('<path d="M12 19V5M6 11l6-6 6 6"/>'),
    trendUp: stroke('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
    trendDown: stroke('<path d="M3 7l6 6 4-4 8 8"/><path d="M15 17h6v-6"/>'),
    trendFlat: stroke('<path d="M3 12h18"/><path d="M16 7l5 5-5 5"/>'),
    server: stroke('<rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6"/>'),
    cpu: stroke('<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>'),
    memory: stroke('<rect x="2" y="7" width="20" height="10" rx="1.5"/><path d="M6 10v4M10 10v4M14 10v4M18 10v4M5 17v3M19 17v3"/>'),
    disk: stroke('<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>'),
    down: stroke('<path d="M12 4v12M6 11l6 6 6-6"/><path d="M4 20h16"/>'),
    up: stroke('<path d="M12 20V8M6 13l6-6 6 6"/><path d="M4 4h16"/>'),
    clock: stroke('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    therm: stroke('<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/>'),
    process: stroke('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
    check: stroke('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 10"/>'),
    alert: stroke('<path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5M12 18h.01"/>'),
    battery: stroke('<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2"/>'),
    pulse: stroke('<path d="M2 12h4l3-7 4 14 3-7h6"/>'),
    bell: stroke('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2z"/><path d="M10 21h4"/>'),
    network: stroke('<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M12 7.5v4M12 11.5L5 16.5M12 11.5l7 5"/>'),
    cloud: stroke('<path d="M7 18a5 5 0 1 1 1.3-9.8A6 6 0 0 1 20 10a4 4 0 0 1-1 8H7z"/>'),
    shield: stroke('<path d="M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6l8-3z"/><path d="M8.5 12l2.5 2.5L16 9.5"/>'),
    wifi: stroke('<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><path d="M12 19.5h.01"/>'),
    bolt: stroke('<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>'),
    docker: stroke('<rect x="3" y="10" width="4" height="3"/><rect x="7.5" y="10" width="4" height="3"/><rect x="12" y="10" width="4" height="3"/><rect x="7.5" y="6.5" width="4" height="3"/><rect x="12" y="6.5" width="4" height="3"/><path d="M2 13.5c0 4 3 6.5 8 6.5 6 0 9.5-3.4 10.5-8 1 0 2-.6 2-2-1-.6-2-.4-2.5 0"/>'),
    log: stroke('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/>'),
    nextcloud: '<svg viewBox="0 0 48 24" fill="none" stroke="currentColor" stroke-width="3.4"><circle cx="8" cy="12" r="5"/><circle cx="24" cy="12" r="7.5"/><circle cx="40" cy="12" r="5"/></svg>',
    gear: stroke('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>')
  };

  /* ---------- Iconos meteorológicos en color ---------- */
  var DEFS =
    '<defs>' +
    '<radialGradient id="gSun" cx="40%" cy="40%" r="60%"><stop offset="0" stop-color="#fff3b0"/><stop offset=".55" stop-color="#ffc83d"/><stop offset="1" stop-color="#f59e0b"/></radialGradient>' +
    '<linearGradient id="gCloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b9c7d8"/></linearGradient>' +
    '<linearGradient id="gCloudD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8d3e0"/><stop offset="1" stop-color="#7f90a6"/></linearGradient>' +
    '<radialGradient id="gMoon" cx="40%" cy="40%" r="60%"><stop offset="0" stop-color="#fffbe6"/><stop offset="1" stop-color="#d9d2a8"/></radialGradient>' +
    '</defs>';

  function sun(cx, cy, r) {
    var rays = "";
    for (var i = 0; i < 12; i++) {
      var a = (i * 30) * Math.PI / 180;
      var x1 = cx + Math.cos(a) * (r + 5), y1 = cy + Math.sin(a) * (r + 5);
      var x2 = cx + Math.cos(a) * (r + 12), y2 = cy + Math.sin(a) * (r + 12);
      rays += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="#ffc83d" stroke-width="3.2" stroke-linecap="round"/>';
    }
    return rays + '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="url(#gSun)"/>';
  }
  function moon(cx, cy, r) {
    return '<path d="M' + (cx + r * 0.3) + ' ' + (cy - r) + 'a' + r + ' ' + r + ' 0 1 0 ' + (r * 0.75) + ' ' + (r * 1.55) + 'a' + (r * 0.8) + ' ' + (r * 0.8) + ' 0 0 1-' + (r * 0.75) + '-' + (r * 1.55) + 'z" fill="url(#gMoon)"/>';
  }
  function cloud(x, y, s, dark) {
    // nube base de 60×34 escalada
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M14 34h34a12 12 0 0 0 1-24 16 16 0 0 0-30-2A13 13 0 0 0 14 34z" fill="url(#' + (dark ? "gCloudD" : "gCloud") + ')"/></g>';
  }
  function drops(x, y, n, color) {
    var out = "";
    for (var i = 0; i < n; i++) {
      out += '<path d="M' + (x + i * 13) + ' ' + y + 'q-3 6 -1 9a3 3 0 0 0 5-2q0-3-4-7z" fill="' + (color || "#6cb8ff") + '"/>';
    }
    return out;
  }
  function flakes(x, y, n) {
    var out = "";
    for (var i = 0; i < n; i++) out += '<circle cx="' + (x + i * 13) + '" cy="' + (y + (i % 2) * 6) + '" r="3.2" fill="#eaf4ff"/>';
    return out;
  }
  function bolt(x, y) {
    return '<path d="M' + x + ' ' + y + 'l-8 14h7l-4 12 12-16h-7l4-10z" fill="#ffd34d"/>';
  }
  function fogLines(x, y) {
    return '<g stroke="#c5d1de" stroke-width="3.2" stroke-linecap="round"><line x1="' + x + '" y1="' + y + '" x2="' + (x + 46) + '" y2="' + y + '"/><line x1="' + (x + 8) + '" y1="' + (y + 9) + '" x2="' + (x + 54) + '" y2="' + (y + 9) + '"/></g>';
  }

  /** Devuelve un SVG para un código WMO de Open-Meteo. */
  function weatherIcon(code, isDay, cls) {
    code = code == null ? 3 : Number(code);
    var day = isDay === undefined || isDay === null ? true : !!isDay;
    var celestial = day ? sun(26, 24, 12) : moon(22, 22, 13);
    var body;
    if (code === 0) body = day ? sun(40, 40, 16) : moon(36, 36, 18);
    else if (code === 1 || code === 2) body = celestial + cloud(18, 26, 0.95);
    else if (code === 3) body = cloud(4, 16, 0.75, true) + cloud(16, 28, 0.95);
    else if (code === 45 || code === 48) body = cloud(12, 14, 0.9) + fogLines(14, 56);
    else if (code >= 51 && code <= 57) body = cloud(12, 12, 0.95) + drops(30, 56, 2, "#8cc8ff");
    else if (code >= 61 && code <= 67) body = cloud(12, 12, 0.95, code >= 63) + drops(24, 56, 3);
    else if (code >= 80 && code <= 82) body = celestial + cloud(18, 22, 0.95) + drops(34, 62, 3);
    else if ((code >= 71 && code <= 77) || code === 85 || code === 86) body = cloud(12, 12, 0.95) + flakes(26, 60, 3);
    else if (code >= 95) body = cloud(12, 10, 0.95, true) + bolt(46, 46) + drops(26, 58, 1);
    else body = cloud(12, 20, 0.95);
    return '<svg class="' + (cls || "wx") + '" viewBox="0 0 80 80">' + body + "</svg>";
  }

  /** Ilustración grande de la barra lateral (estilo del diseño: sol + nube + lluvia). */
  function weatherHero(code, isDay) {
    code = Number(code);
    if (isDay && ((code >= 51 && code <= 67) || (code >= 80 && code <= 82))) code = 81; // sol + nube + lluvia
    return weatherIcon(code, isDay, "wx-big");
  }

  /* Los degradados se definen una sola vez en un SVG global visible (Chrome no
     resuelve degradados definidos dentro de elementos con display:none). */
  function installDefs() {
    if (document.getElementById("sp-defs")) return;
    var d = document.createElement("div");
    d.innerHTML = '<svg id="sp-defs" width="0" height="0" style="position:absolute;width:0;height:0">' + DEFS + "</svg>";
    document.body.insertBefore(d.firstChild, document.body.firstChild);
  }

  SP.installDefs = installDefs;
  SP.icons = I;
  SP.weatherIcon = weatherIcon;
  SP.weatherHero = weatherHero;
})(window.SP = window.SP || {});
