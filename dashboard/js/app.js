/* Núcleo de SmartPanel: escalado, navegación (manual / carrusel / fijo), ajustes,
   brillo nocturno, apagado programado, protección contra imágenes estáticas,
   estado del teléfono y avisos. */
(function (SP) {
  "use strict";
  var ui = SP.ui;

  var screens = [];          // definiciones registradas, en orden
  var byId = {};
  var current = null;        // id de la pantalla visible
  var lastFetch = {};        // id -> timestamp ms del último intento
  var carouselTimer = null;
  var shift = { x: 0, y: 0 };

  /* ---------- Ajustes persistentes ---------- */
  var LS_SETTINGS = "sp.settings.v1";
  var DEFAULTS = {
    mode: "carousel",            // manual | carousel | fixed
    interval: 30,                // segundos por pantalla
    enabled: { weather: true, cloudmonitor: true },
    fixed: "weather",
    night: { enabled: true, from: 23, to: 7, brightness: 10 },
    off: { enabled: false, from: 1, to: 6 },
    pixelShift: true
  };
  var S = loadSettings();

  function loadSettings() {
    var s = JSON.parse(JSON.stringify(DEFAULTS));
    try {
      var raw = localStorage.getItem(LS_SETTINGS);
      if (raw) {
        var saved = JSON.parse(raw);
        for (var k in saved) if (saved.hasOwnProperty(k)) s[k] = saved[k];
      }
    } catch (e) { /* ajustes corruptos: valores por defecto */ }
    return s;
  }
  function saveSettings() {
    try { localStorage.setItem(LS_SETTINGS, JSON.stringify(S)); } catch (e) {}
  }

  /* ---------- Registro de pantallas ---------- */
  SP.registerScreen = function (def) {
    screens.push(def);
    byId[def.id] = def;
  };

  function activeList() {
    var list = screens.filter(function (s) { return S.enabled[s.id]; });
    return list.length ? list : [screens[0]];
  }

  /* ---------- Escalado del lienzo 1280×720 ---------- */
  function fit() {
    var stage = document.getElementById("stage");
    var w = window.innerWidth, h = window.innerHeight;
    var k = Math.min(w / 1280, h / 720);
    var logicalWidth = w / k;
    stage.style.width = logicalWidth + "px";
    var ox = shift.x, oy = (h - 720 * k) / 2 + shift.y;
    var t = "translate(" + ox.toFixed(1) + "px," + oy.toFixed(1) + "px) scale(" + k.toFixed(5) + ")";
    stage.style.webkitTransform = t;
    stage.style.transform = t;
  }

  /* ---------- Construcción y actualización ---------- */
  function build() {
    var stage = document.getElementById("stage");
    screens.forEach(function (def) {
      var el = document.createElement("div");
      el.className = "screen";
      el.id = "screen-" + def.id;
      el.style.setProperty("--accent", def.accent || "var(--cyan)");
      el.innerHTML = def.render();
      stage.appendChild(el);
      def.el = el;
    });
  }

  function refreshChrome(def) {
    var el = def.el;
    var now = new Date();
    ui.set(el, ".js-date", ui.todayLine(now));
    ui.set(el, ".js-clock", ui.clock(now));
    var list = activeList();
    ui.set(el, ".js-dots", list.map(function (s) { return "<i" + (s.id === def.id ? ' class="on"' : "") + "></i>"; }).join(""));
    ui.set(el, ".js-device", deviceStatus());
  }

  function setPill(def, state, text) {
    var pill = def.el.querySelector(".js-pill");
    if (!pill) return;
    pill.className = "searchbox js-pill" + (state === "ok" ? "" : " " + state);
    ui.set(def.el, ".js-pill-text", ui.esc(text));
  }


  /* Alarmas meteorológicas */
  var alarmAudio = null;

  document.addEventListener("touchstart", function () {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !alarmAudio) alarmAudio = new AC();
      if (alarmAudio) alarmAudio.resume();
    } catch (e) {}
  });

  function alarmSound() {
    if (!alarmAudio || alarmAudio.state !== "running") return;
    for (var i = 0; i < 3; i++) {
      var o = alarmAudio.createOscillator();
      var g = alarmAudio.createGain();
      var t = alarmAudio.currentTime + i * 0.55;
      o.frequency.value = 660;
      g.gain.value = 0.15;
      o.connect(g);
      g.connect(alarmAudio.destination);
      o.start(t);
      o.stop(t + 0.3);
    }
  }

  function weatherAlarm(res) {
    if (!res.data || res.stale || res.offline) return;
    var c = res.data.current;
    if (!c) return;

    var now = new Date();
    var day = now.getFullYear() + "-" +
      (now.getMonth() + 1) + "-" + now.getDate();

    var alerts = [
      {id:"heat", value:c.max, limit:32,
       title:"Alerta de alta temperatura",
       color:"#ef5b5b"},
      {id:"cold", value:c.min, limit:5,
       title:"Alerta de baja temperatura",
       color:"#4ea4f0"}
    ];

    alerts.forEach(function(a) {
      if (typeof a.value !== "number" || !isFinite(a.value)) return;
      if (a.id === "heat" && a.value < a.limit) return;
      if (a.id === "cold" && a.value > a.limit) return;

      var key = "sp.alarm." + a.id;
      try {
        if (localStorage.getItem(key) === day) return;
        localStorage.setItem(key, day);
      } catch(e) {}

      recordNotice("weather:" + a.id, a.title + ": " + a.value + " °C", "weather");
      var box = document.createElement("div");
      box.style.cssText =
        "position:fixed;left:50%;top:50%;" +
        "transform:translate(-50%,-50%);" +
        "z-index:9999;background:#15263a;" +
        "padding:28px;border-radius:18px;" +
        "width:340px;max-width:90%;text-align:center;" +
        "box-shadow:0 0 0 200vmax rgba(0,0,0,.65);" +
        "border:2px solid " + a.color;

      box.innerHTML =
        '<h2 style="color:' + a.color + '">' +
        a.title + '</h2>' +
        '<div style="font-size:64px;margin:18px 0">' +
        a.value + ' °C</div>' +
        '<p>Temperatura pronosticada para hoy</p>' +
        '<button style="margin-top:20px;padding:12px 28px;' +
        'border:0;border-radius:10px;font-size:18px;' +
        'background:#334e68;color:white">Aceptar</button>';

      box.querySelector("button").onclick = function() {

        var nat = SP.api.native();
        if (nat && nat.stopAlarm) nat.stopAlarm();
        box.parentNode.removeChild(box);

      };

      document.body.appendChild(box);

      var nat = SP.api.native();
      if (nat && nat.playAlarm) {
        nat.playAlarm(localStorage.getItem("sp.sound." + a.id) || "");
      } else {
        alarmSound();
      }

    });
  }

  function fetchScreen(def, force) {
    if (!def.endpoint) { if (def.update) def.update(def.el, null); return; }
    var now = Date.now();
    if (!force && lastFetch[def.id] && now - lastFetch[def.id] < (def.refreshMs || 60000)) return;
    lastFetch[def.id] = now;
    SP.api.get(def.endpoint).then(function (res) {
      if (def.id === "weather") weatherAlarm(res);
      if (res.data) def.update(def.el, res.data);
      if (res.offline) {
        setPill(def, "err", "Sin conexión · datos " + ui.ago(res.updatedAt));
        toast("Servidor no disponible. Mostrando últimos datos recibidos.");
      } else if (res.stale) {
        setPill(def, "warn", (res.error || "Fuente sin respuesta") + " · " + ui.ago(res.updatedAt));
      } else {
        setPill(def, "ok", "Actualizado " + ui.ago(res.updatedAt));
        hideToast();
      }
    }, function (err) {
      setPill(def, "err", err.message);
      toast(err.message + ". Reintentando…");
      lastFetch[def.id] = now - (def.refreshMs || 60000) + 15000; // reintento en 15 s
    });
  }

  /* ---------- Navegación ---------- */
  function show(id, dir) {
    var def = byId[id];
    if (!def || id === current) return;
    var prev = current ? byId[current] : null;
    current = id;
    if (prev) {
      prev.el.className = "screen";
    }
    var el = def.el;
    el.className = "screen active " + (dir < 0 ? "enter-from-left" : "enter-from-right");
    refreshChrome(def);
    fetchScreen(def, false);
    // forzar reflow para que la transición se aplique
    void el.offsetWidth;
    el.className = "screen active";
  }

  function step(delta) {
    var list = activeList();
    var idx = 0;
    for (var i = 0; i < list.length; i++) if (list[i].id === current) idx = i;
    var next = list[(idx + delta + list.length) % list.length];
    show(next.id, delta);
  }

  function restartCarousel() {
    if (carouselTimer) clearInterval(carouselTimer);
    carouselTimer = null;
    if (S.mode === "carousel" && activeList().length > 1) {
      carouselTimer = setInterval(function () {
        if (!settingsOpen() && !blackoutOn && (!noticePanel || noticePanel.style.display === "none")) step(1);
      }, S.interval * 1000);
    }
  }

  function applyMode() {
    if (S.mode === "fixed") {
      var id = byId[S.fixed] ? S.fixed : screens[0].id;
      current = null; show(id, 1);
    } else if (!current || !S.enabled[current]) {
      current = null; show(activeList()[0].id, 1);
    } else {
      refreshChrome(byId[current]);
    }
    restartCarousel();
  }

  /* ---------- Gestos: deslizar y pulsación larga ---------- */
  function bindGestures() {
    var vp = document.getElementById("viewport");
    var sx = 0, sy = 0, st = 0, longTimer = null, moved = false;
    vp.addEventListener("touchstart", function (e) {
      var t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); moved = false;
      wakeFromBlackout();
      longTimer = setTimeout(function () { if (!moved) openSettings(); }, 900);
    }, { passive: true });
    vp.addEventListener("touchmove", function (e) {
      var t = e.touches[0];
      if (Math.abs(t.clientX - sx) > 12 || Math.abs(t.clientY - sy) > 12) { moved = true; clearTimeout(longTimer); }
    }, { passive: true });
    vp.addEventListener("touchend", function (e) {
      clearTimeout(longTimer);
      if (settingsOpen()) return;
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Date.now() - st < 800 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (S.mode === "fixed") return;
        step(dx < 0 ? 1 : -1);
        restartCarousel();
      }
    });
    // Escritorio / pruebas: flechas del teclado y clic en "Ajustes"
    document.addEventListener("keydown", function (e) {
      if (e.keyCode === 39) { step(1); restartCarousel(); }
      if (e.keyCode === 37) { step(-1); restartCarousel(); }
      if (e.keyCode === 83) { settingsOpen() ? closeSettings() : openSettings(); }
    });
    document.addEventListener("click", function (e) {
      var n = e.target;
      while (n && n !== document) {
        if (n.className && String(n.className).indexOf("js-open-settings") >= 0) { openSettings(); return; }
        n = n.parentNode;
      }
    });
  }

  /* ---------- Panel de ajustes ---------- */
  function settingsOpen() { return document.getElementById("settings").className === "open"; }
  function openSettings() { renderSettings(); document.getElementById("settings").className = "open"; }
  function closeSettings() {
    document.getElementById("settings").className = "";
    saveSettings(); applyMode(); applySchedule();
  }


  function soundSettings() {
    var nat = SP.api.native();
    if (!nat || !nat.getAlarmSounds) {
      return '<div class="hint">Requiere actualizar la app Android.</div>';
    }
    var sounds = [];
    try { sounds = JSON.parse(nat.getAlarmSounds()); } catch(e) {}
    return ["heat", "cold"].map(function(type) {
      var selected = localStorage.getItem("sp.sound." + type) || "";
      var options = '<option value="">Predeterminado del sistema</option>';
      sounds.forEach(function(sound) {
        options += '<option value="' + ui.esc(sound.uri) + '"' +
          (selected === sound.uri ? ' selected' : '') + '>' +
          ui.esc(sound.name) + '</option>';
      });
      return '<div style="margin:10px 0">' +
        '<div style="margin-bottom:6px">' +
        (type === "heat" ? "Alarma de calor" : "Alarma de frío") +
        '</div><select style="width:65%;padding:8px;background:#20364c;color:white;border-radius:8px" ' +
        'onchange="localStorage.setItem(\'sp.sound.' + type + '\',this.value)">' +
        options + '</select> ' +
        '<button style="padding:8px" onclick="SmartPanelNative.playAlarm(localStorage.getItem(\'sp.sound.' +
        type + '\') || \'\')">Probar</button></div>';
    }).join("") +
    '<button style="padding:8px" onclick="SmartPanelNative.stopAlarm()">Detener sonido</button>';
  }

  function renderSettings() {
    var root = document.getElementById("settings");
    var list = activeList();
    var cycle = list.length * S.interval;
    var seg = function (key, opts) {
      return '<div class="seg">' + opts.map(function (o) {
        return '<a data-set="' + key + '" data-val="' + o[0] + '"' + (String(S[key]) === String(o[0]) ? ' class="on"' : "") + ">" + o[1] + "</a>";
      }).join("") + "</div>";
    };
    var checks = screens.map(function (s) {
      var on = !!S.enabled[s.id];
      return '<a class="chk' + (on ? " on" : "") + (S.mode === "fixed" && S.fixed === s.id ? " fixed" : "") + '" data-toggle="' + s.id + '"><i></i>' + ui.esc(s.name) + "</a>";
    }).join("");
    var stepper = function (path, label, min, max, unit) {
      var v = path.split(".").reduce(function (o, k) { return o[k]; }, S);
      return '<div class="stepper"><span class="k">' + label + '</span><a data-step="' + path + '" data-d="-1" data-min="' + min + '" data-max="' + max + '">−</a><b>' + v + (unit || "") +
        '</b><a data-step="' + path + '" data-d="1" data-min="' + min + '" data-max="' + max + '">+</a></div>';
    };
    var nat = SP.api.native();
    root.innerHTML = '<div class="sheet"><h2>Ajustes de SmartPanel</h2><a class="close" data-close="1">Guardar y cerrar</a>' +
      '<div class="set-cols"><div class="set-col a">' +
        '<div class="set-block"><div class="lbl">Modo de visualización</div>' + seg("mode", [["manual", "Manual"], ["carousel", "Carrusel"], ["fixed", "Fijo"]]) +
          '<div class="hint">' + (S.mode === "fixed" ? "Pulsa una pantalla de la lista para fijarla (borde amarillo)." : S.mode === "manual" ? "Desliza a izquierda o derecha para cambiar de pantalla." : "Rotación automática entre las pantallas activas.") + "</div></div>" +
        '<div class="set-block"><div class="lbl">Tiempo de permanencia por pantalla</div>' + seg("interval", [[15, "15 s"], [30, "30 s"], [60, "1 min"], [300, "5 min"]]) + "</div>" +
        '<div class="set-block"><div class="lbl">Resumen</div><div class="set-summary">Pantallas seleccionadas: <b>' + list.length + " de " + screens.length +
          "</b><br>Duración del ciclo completo: <b>" + fmtCycle(cycle) + "</b></div></div>" +
        '<div class="set-block"><div class="lbl">Brillo nocturno</div>' +
          '<a class="chk' + (S.night.enabled ? " on" : "") + '" data-flag="night.enabled"><i></i>Reducir brillo por la noche</a>' +
          stepper("night.from", "Desde las", 0, 23, ":00") + stepper("night.to", "Hasta las", 0, 23, ":00") + stepper("night.brightness", "Brillo", 1, 100, " %") + "</div>" +
      '</div><div class="set-col b">' +
        '<div class="set-block"><div class="lbl">Pantallas activas</div><div class="checks">' + checks + "</div></div>" +
        '<div class="set-block"><div class="lbl">Apagado de pantalla programado</div>' +
          '<a class="chk' + (S.off.enabled ? " on" : "") + '" data-flag="off.enabled"><i></i>Pantalla en negro en este horario (toca para despertar)</a>' +
          stepper("off.from", "Desde las", 0, 23, ":00") + stepper("off.to", "Hasta las", 0, 23, ":00") + "</div>" +
        '<div class="set-block"><a class="chk' + (S.pixelShift ? " on" : "") + '" data-flag="pixelShift"><i></i>Protección contra imágenes estáticas (desplazamiento de píxeles)</a></div>' +
        '<div class="set-block"><div class="lbl">Sonidos y alarmas</div>' + soundSettings() + '</div>' +
        '<div class="hint">' + (nat ? "App Android conectada · " + ui.esc(nat.getServerUrl ? nat.getServerUrl() : "") + (nat.openSetup ? ' · <a data-native-setup="1" style="color:var(--cyan)">Cambiar servidor / código</a>' : "") : "Modo navegador: el brillo se simula atenuando la imagen.") + "</div>" +
      "</div></div></div>";
  }

  function fmtCycle(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m ? m + " min " : "") + (s ? s + " s" : (m ? "" : "0 s"));
  }

  function bindSettings() {
    var root = document.getElementById("settings");
    root.addEventListener("click", function (e) {
      var a = e.target;
      while (a && a !== root && !(a.getAttribute && (a.getAttribute("data-set") || a.getAttribute("data-toggle") || a.getAttribute("data-flag") || a.getAttribute("data-step") || a.getAttribute("data-close") || a.getAttribute("data-native-setup")))) a = a.parentNode;
      if (!a || a === root) return;
      if (a.getAttribute("data-close")) { closeSettings(); return; }
      if (a.getAttribute("data-native-setup")) { SP.api.native().openSetup(); return; }
      var k = a.getAttribute("data-set");
      if (k) { var v = a.getAttribute("data-val"); S[k] = k === "interval" ? parseInt(v, 10) : v; }
      var t = a.getAttribute("data-toggle");
      if (t) {
        if (S.mode === "fixed") { S.fixed = t; S.enabled[t] = true; }
        else { S.enabled[t] = !S.enabled[t]; }
      }
      var f = a.getAttribute("data-flag");
      if (f) { var p = f.split("."); if (p.length === 2) S[p[0]][p[1]] = !S[p[0]][p[1]]; else S[f] = !S[f]; }
      var st = a.getAttribute("data-step");
      if (st) {
        var q = st.split("."), min = +a.getAttribute("data-min"), max = +a.getAttribute("data-max"), d = +a.getAttribute("data-d");
        var stepSize = q[1] === "brightness" ? 5 : 1;
        var nv = S[q[0]][q[1]] + d * stepSize;
        if (q[1] === "brightness") nv = Math.max(min, Math.min(max, nv));
        else nv = (nv + 24) % 24;
        S[q[0]][q[1]] = nv;
      }
      renderSettings();
    });
  }

  /* ---------- Horarios: brillo nocturno y apagado ---------- */
  var blackoutOn = false, wakeUntil = 0, lastBrightness = null;
  function inRange(h, from, to) { return from <= to ? (h >= from && h < to) : (h >= from || h < to); }

  function applySchedule() {
    var h = new Date().getHours();
    var nat = SP.api.native();
    var off = S.off.enabled && inRange(h, S.off.from, S.off.to) && Date.now() > wakeUntil;
    var night = S.night.enabled && inRange(h, S.night.from, S.night.to);
    blackoutOn = off;
    if (noticeButton) noticeButton.style.display = off ? "none" : "";
    if (off && noticePanel) noticePanel.style.display = "none";
    document.getElementById("blackout").className = off ? "on" : "";
    var b = off ? 0 : (night ? S.night.brightness : -1); // -1 = brillo del sistema
    if (b !== lastBrightness) {
      lastBrightness = b;
      if (nat && nat.setBrightness) nat.setBrightness(b);
      else document.getElementById("stage").style.filter = (b >= 0 && b < 100) ? "brightness(" + Math.max(0.25, b / 100 + 0.2) + ")" : "";
    }
  }
  function wakeFromBlackout() {
    if (blackoutOn) { wakeUntil = Date.now() + 60000; applySchedule(); }
  }

  /* ---------- Estado del teléfono (batería y temperatura) ---------- */
  var battery = null;
  function readBattery() {
    var nat = SP.api.native();
    if (nat && nat.getBattery) { try { battery = JSON.parse(nat.getBattery()); } catch (e) { battery = null; } }
  }
  function deviceStatus() {
    if (!battery) return "";
    var hot = battery.temp >= 45;
    var html = SP.icons.battery + '<span' + (battery.level <= 20 ? ' class="c-warn"' : "") + ">" + battery.level + "%" + (battery.charging ? " ⚡" : "") + "</span>";
    if (battery.temp) html += '<span style="margin-left:8px"' + (hot ? ' class="c-err"' : "") + ">" + Math.round(battery.temp) + "°C</span>";
    if (hot) toast("El teléfono está a " + Math.round(battery.temp) + " °C. Comprueba la ventilación y el cargador.");
    return html;
  }

  /* ---------- Desplazamiento de píxeles anti-quemado ---------- */
  function pixelShift() {
    if (!S.pixelShift) { shift.x = 0; shift.y = 0; }
    else { shift.x = Math.round(Math.random() * 6 - 3); shift.y = Math.round(Math.random() * 6 - 3); }
    fit();
  }

  /* ---------- Avisos ---------- */
  var notices = [];
  var noticeButton = null, noticePanel = null;
  try { notices = JSON.parse(localStorage.getItem("sp.notices.v1") || "[]"); } catch(e) {}
  if (!Array.isArray(notices)) notices = [];
  function saveNotices() {
    try { localStorage.setItem("sp.notices.v1", JSON.stringify(notices)); } catch(e) {}
    if (noticeButton) noticeButton.textContent = "Avisos (" + notices.filter(function(n){return !n.read;}).length + ")";
    if (noticePanel && noticePanel.style.display !== "none") renderNotices();
  }
  function recordNotice(key, message, kind) {
    var now = Date.now();
    if (notices.some(function(n){return n.key === key && now - n.time < 3600000;})) return;
    notices.unshift({key:key,message:String(message),kind:kind,time:now,read:false});
    notices = notices.slice(0,100);
    saveNotices();
  }
  function renderNotices() {
    var list = noticePanel.querySelector(".notice-list");
    list.textContent = "";
    if (!notices.length) list.textContent = "No hay notificaciones.";
    notices.forEach(function(n){
      var item = document.createElement("div");
      item.style.cssText = "padding:12px 0;border-bottom:1px solid #334e68;";
      var title = document.createElement("div");
      title.textContent = (n.read ? "" : "• ") + n.message;
      var date = document.createElement("small");
      date.style.color = "#a9bed0";
      date.textContent = new Date(n.time).toLocaleString();
      item.appendChild(title); item.appendChild(date); list.appendChild(item);
    });
  }
  function installNotices() {
    noticeButton = document.createElement("button");
    noticeButton.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:1000;background:#20364c;color:white;border:1px solid #45627b;border-radius:12px;padding:8px 12px;";
    noticePanel = document.createElement("div");
    noticePanel.style.cssText = "display:none;position:fixed;right:12px;bottom:54px;width:360px;max-width:90vw;max-height:75vh;overflow:auto;z-index:1001;background:#15263a;color:white;border:1px solid #45627b;border-radius:16px;padding:16px;box-sizing:border-box;";
    noticePanel.innerHTML = '<h2 style="margin:0 0 12px">Notificaciones</h2><div class="notice-list"></div><div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button data-n="read">Marcar leídas</button><button data-n="clear">Borrar historial</button><button data-n="close">Cerrar</button></div>';
    noticePanel.onclick = function(e) {
      var action = e.target.getAttribute("data-n");
      if (action === "read") { notices.forEach(function(n){n.read=true;}); saveNotices(); }
      if (action === "clear" && window.confirm("¿Borrar el historial de notificaciones?")) { notices=[]; saveNotices(); }
      if (action === "close") noticePanel.style.display="none";
    };
    noticeButton.onclick = function() {
      noticePanel.style.display = noticePanel.style.display === "none" ? "block" : "none";
      if (noticePanel.style.display === "block") renderNotices();
    };
    document.body.appendChild(noticeButton); document.body.appendChild(noticePanel);
    saveNotices();
  }

  var toastTimer = null;
  function toast(msg) {
    recordNotice(msg.indexOf("El teléfono está") === 0 ? "device:heat" : "toast:" + msg, msg, "system");
    var t = document.getElementById("toast");
    t.innerHTML = ui.esc(msg); t.className = "show";
    clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 12000);
  }
  function hideToast() { document.getElementById("toast").className = ""; }

  /* ---------- Arranque ---------- */
  function tick() {
    if (byId.weather && current !== "weather") {
      fetchScreen(byId.weather, false);
    }

    if (current) {
      var def = byId[current];
      refreshChrome(def);
      fetchScreen(def, false);
    }
  }

  // Orden oficial de las 9 pantallas
  var ORDER = ["weather", "systemcheck", "cloudmonitor", "nextcloud", "securityhub", "netmonitor", "powermonitor", "dockercluster", "logaudit"];

  SP.start = function () {
    screens.sort(function (a, b) { return ORDER.indexOf(a.id) - ORDER.indexOf(b.id); });
    SP.installDefs();
    build();
    bindGestures();
    bindSettings();
    installNotices();
    window.addEventListener("resize", fit);
    fit();
    readBattery();
    applyMode();
    applySchedule();
    setInterval(tick, 5000);


    setInterval(applySchedule, 30000);
    setInterval(readBattery, 60000);
    setInterval(pixelShift, 180000);
    // Cuando Android recupera la red, la app llama a SP.onNetworkBack()
    SP.onNetworkBack = function () { lastFetch = {}; tick(); };
    // Precarga discreta del resto de pantallas activas para tener caché
    setTimeout(function () { activeList().forEach(function (d) { if (d.id !== current) fetchScreen(d, false); }); }, 4000);
  };
})(window.SP = window.SP || {});
