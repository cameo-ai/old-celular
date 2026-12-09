/* Piezas de interfaz comunes a las 9 pantallas (barra lateral, barra superior,
   paneles, donut, curvas) y utilidades de formato. */
(function (SP) {
  "use strict";
  var I = SP.icons;

  var DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  var MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function num(v, d) {
    if (v === null || v === undefined || isNaN(v)) return "—";
    return Number(v).toFixed(d || 0);
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function todayLine(d) {
    d = d || new Date();
    return "Hoy, " + DIAS[d.getDay()] + " " + d.getDate() + " de " + MESES[d.getMonth()];
  }
  function clock(d) { d = d || new Date(); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function ago(ts) {
    if (!ts) return "";
    var s = Math.max(0, Math.round(Date.now() / 1000 - ts));
    if (s < 60) return "hace " + s + " s";
    if (s < 3600) return "hace " + Math.round(s / 60) + " min";
    if (s < 86400) return "hace " + Math.round(s / 3600) + " h";
    return "hace " + Math.round(s / 86400) + " d";
  }
  function duration(sec) {
    var d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
    if (d) return d + " d " + h + " h";
    if (h) return h + " h " + m + " min";
    return m + " min";
  }

  /**
   * Estructura común de una pantalla.
   * o = { title, logo, tools, selectorIcon, selector, illustration, badge, tabs[], grid }
   */
  function shell(o) {
    var tabs = (o.tabs || []).map(function (t, i) {
      return '<span class="tab' + (i === 0 ? " on" : "") + (t === "Ajustes" ? " js-open-settings" : "") + '">' + esc(t) + "</span>";
    }).join("");
    return '' +
      '<aside class="sidebar">' +
        '<div class="brand"><span class="logo">' + o.logo + '</span><h1>' + esc(o.title) + '</h1>' +
          (o.tools ? '<span class="brand-tools">' + o.tools + "</span>" : "") + "</div>" +
        '<div class="selector"><span class="sel-icon">' + (o.selectorIcon || I.pin) + '</span><span class="js-selector">' + esc(o.selector) + '</span><span class="chev">' + I.chevron + "</span></div>" +
        '<div class="searchbox js-pill"><span class="live-dot"></span><span class="js-pill-text">Conectando…</span></div>' +
        '<div class="divider"></div>' +
        '<div class="date-line js-date"></div>' +
        '<div class="illustration">' + (o.illustration || "") + (o.badge ? '<div class="illus-badge js-badge">—</div>' : "") + "</div>" +
        '<div class="big-value js-big">—</div>' +
        '<div class="big-status js-status"></div>' +
        '<div class="details js-details"></div>' +
        '<div class="side-foot js-foot"></div>' +
      "</aside>" +
      '<section class="main">' +
        '<div class="topbar"><div class="tabs">' + tabs + '</div><span class="spacer"></span>' +
          '<span class="dots js-dots"></span><span class="sep"></span>' +
          '<span class="device js-device"></span><span class="clock js-clock"></span></div>' +
        '<div class="grid">' + o.grid + "</div>" +
      "</section>";
  }

  function illus(name) {
    return '<img src="assets/illustrations/' + name + '.jpg" alt="">';
  }

  /** Donut SVG. segs = [{v, color}] con v en % (suma ≤ 100). */
  function donut(segs, opts) {
    opts = opts || {};
    var r = 48, c = 2 * Math.PI * r, off = 0, w = opts.width || 11, out = "";
    out += '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="' + w + '"/>';
    segs.forEach(function (s) {
      var len = Math.max(0, Math.min(100, s.v)) / 100 * c;
      out += '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + s.color + '" stroke-width="' + w +
        '" stroke-dasharray="' + len.toFixed(2) + " " + (c - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '"/>';
      off += len;
    });
    return '<div class="donut-wrap"><svg viewBox="0 0 120 120">' + out + '</svg><div class="center"><b>' +
      esc(opts.value) + "</b><span>" + esc(opts.label || "") + "</span></div></div>";
  }

  /** Curva suave (Catmull-Rom → Bézier) para una serie de puntos {x,y}. */
  function smoothPath(pts) {
    if (!pts.length) return "";
    var d = "M" + pts[0].x.toFixed(1) + " " + pts[0].y.toFixed(1);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      var c1x = p1.x + (p2.x - p0.x) / 6, c1y = p1.y + (p2.y - p0.y) / 6;
      var c2x = p2.x - (p3.x - p1.x) / 6, c2y = p2.y - (p3.y - p1.y) / 6;
      d += " C" + c1x.toFixed(1) + " " + c1y.toFixed(1) + " " + c2x.toFixed(1) + " " + c2y.toFixed(1) + " " + p2.x.toFixed(1) + " " + p2.y.toFixed(1);
    }
    return d;
  }

  function bar(pct, color) {
    pct = Math.max(0, Math.min(100, pct || 0));
    return '<div class="bar"><b style="width:' + pct + "%" + (color ? ";background:" + color : "") + '"></b></div>';
  }

  function levelColor(pct, warn, crit) {
    if (pct >= (crit || 90)) return "var(--red)";
    if (pct >= (warn || 75)) return "var(--yellow)";
    return null;
  }

  function $(root, sel) { return root.querySelector(sel); }
  function set(root, sel, html) { var el = root.querySelector(sel); if (el) el.innerHTML = html; }

  SP.ui = {
    esc: esc, num: num, pad: pad, todayLine: todayLine, clock: clock, ago: ago, duration: duration,
    shell: shell, illus: illus, donut: donut, smoothPath: smoothPath, bar: bar, levelColor: levelColor, $: $, set: set
  };
})(window.SP = window.SP || {});
