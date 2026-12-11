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
  var carouselTimer = null, carouselDue = 0, carouselRemaining = null;
  var carouselAnchor = null;  // última pantalla activa distinta de El Tiempo
  var shift = { x: 0, y: 0 };

  /* ---------- Ajustes persistentes ---------- */
  var LS_SETTINGS = "sp.settings.v1";
  var DEFAULTS = {
    mode: "carousel",            // manual | carousel | fixed
    enabled: { weather: true, weatherforecast: true, clocktools: true, agenda: true, radio: true, music: true, photos: true, cloudmonitor: true, cloudtemps: true, cloudservices: true },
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
    delete s.interval; // ajuste antiguo
    if (!s.networkMigrated) {s.enabled.netmonitor=true;s.enabled.netconnect=true;s.networkMigrated=true;}
    if (!s.phoneThermal) s.phoneThermal={warn:40,critical:45};
    if (!s.monitorQuiet) s.monitorQuiet = {enabled:true,from:22,to:10};
    if (typeof s.enabled.cloudtemps === "undefined") s.enabled.cloudtemps = !!s.enabled.cloudmonitor;
    if (typeof s.enabled.cloudservices === "undefined") s.enabled.cloudservices = !!s.enabled.cloudmonitor;
    if (typeof s.enabled.weatherforecast === "undefined") s.enabled.weatherforecast = !!s.enabled.weather;
    if(typeof s.enabled.clocktools === 'undefined') s.enabled.clocktools=true;
    if(typeof s.enabled.agenda === 'undefined') s.enabled.agenda=true;
    if(typeof s.enabled.radio === 'undefined') s.enabled.radio=true;
    if(typeof s.enabled.music === 'undefined') s.enabled.music=true;
    if(typeof s.enabled.photos === 'undefined') s.enabled.photos=true;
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
    var insideWeather = current === "weather" && weatherHeader;
    var viewport = document.getElementById("viewport");
    viewport.classList.toggle("sp-shared-backdrop", current !== null && !insideWeather);
    var sysHeader = current === "cloudtemps" ? tempsHeader : current === "cloudmonitor" ? monitorHeader : current === "cloudservices" ? servicesHeader : current === "systemcheck" ? pcHeader : null;
    var sysAnchor = current === "cloudtemps" ? tempsSettings : current === "cloudservices" ? servicesClock : current === "systemcheck" ? pcSettings : monitorClock;
    var insideSystem = w >= h && sysHeader;
    var host = insideWeather ? weatherHeader : insideSystem ? sysHeader : viewport;
    if (topControls.parentNode !== host) {
      if (insideWeather || insideSystem) host.insertBefore(topControls, insideWeather ? weatherSettings : sysAnchor);
      else host.appendChild(topControls);
    }
    var inset = insideWeather || insideSystem ? 0 : topControls.offsetHeight;
    var k = Math.min(w / 1280, Math.max(1, h - inset) / 720);
    var logicalWidth = w / k;
    stage.style.width = logicalWidth + "px";
    var free = Math.max(0, h - inset - 720 * k);
    var offset = Math.max(0, Math.min(free, free / 2 + shift.y));
    var ox = shift.x, oy = inset + offset;
    topControls.style.top = insideWeather || insideSystem ? "" : offset.toFixed(1) + "px";
    if (insideWeather) {
      weatherHeader.style.setProperty("--weather-control-height", Math.max(44, 36 / k) + "px");
      weatherHeader.style.setProperty("--weather-control-text", Math.max(15, 12 / k) + "px");
      weatherHeader.style.setProperty("--weather-control-pad", Math.max(10, 8 / k) + "px");
    }
    var t = "translate(" + ox.toFixed(1) + "px," + oy.toFixed(1) + "px) scale(" + k.toFixed(5) + ")";
    stage.style.webkitTransform = t;
    stage.style.transform = t;
    alignNoticePanel();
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
    if (def.refreshDevice) def.refreshDevice(el, battery);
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
    var tones = [];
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
      tones.push(o);
    }
    return tones;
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

  var monitorStates = {}, monitorLast = 0, monitorBusy = false;
  function monitorCheck(res, reachable, problem) {
    var now=Date.now(), d=res && !res.offline && !res.stale && res.data, items=[];
    function add(id,label,v,w,c,unit){if(typeof v==="number" && isFinite(v)) items.push({id:id,label:label,value:v+unit,level:v>=c?2:v>=w?1:0});}
    if(d){
      if(d.network && typeof d.network.loss==="number")add("internet","Pérdida ICMP",d.network.loss,30,100,"%");
      add("cpu","CPU",d.cpu.percent,85,95,"%"); add("ram","RAM",d.memory.percent,80,90,"%"); add("swap","SWAP",d.memory.swap_percent,70,90,"%");
      (d.disks||[]).filter(function(x){return x.mount==="/";}).forEach(function(x){add("disk","NVMe",x.percent,80,90,"%");});
      (d.temperatures||[]).forEach(function(t){add("temp:"+t.chip+":"+t.sensor,t.sensor,t.celsius,65,t.chip==="nvme"?75:80," °C");});
      (d.services||[]).forEach(function(t){items.push({id:"svc:"+t.name,label:t.name,value:t.state,level:t.state==="failed"||t.state==="inactive"?2:0});});
    }
    items.push({id:"connection",label:"Conexión Orange Pi",value:reachable?"Disponible":"Sin respuesta",level:reachable?0:2});
    if (reachable) {
      items.push({id:"telemetry",label:"Monitorización Orange Pi",
        value:d?"Datos actualizados":(problem || "Sin métricas actualizadas"),
        level:d?0:((res && res.errorKind === "access")?2:1)});
    }
    var audible=false;
    items.forEach(function(a){
      var st=monitorStates[a.id]||(monitorStates[a.id]={level:0,pending:0,since:now});
      if(st.pending!==a.level){st.pending=a.level;st.since=now;}
      if(st.level===a.level || (a.level && now-st.since<30000)) return;
      st.level=a.level;
      recordNotice("monitor:"+a.id+":"+a.level,a.label+": "+a.value+(a.level===2?" · Crítico":a.level===1?" · Advertencia":" · Normalizado"),"monitor");
      if(a.level===2) audible=true;
    });
    if(audible && !monitorSilent()) monitorSound();
  }
  function monitorSilent(){return S.monitorQuiet.enabled && inRange(new Date().getHours(),S.monitorQuiet.from,S.monitorQuiet.to);}
  var monitorToneNodes=[], monitorNativeTone=false, monitorToneRun=0;
  function monitorStop(){
    monitorToneRun++;
    monitorToneNodes.forEach(function(tone){try{tone.stop();}catch(e){}});
    monitorToneNodes=[];
    var nat=SP.api.native();
    if(monitorNativeTone && nat && nat.stopAlarm) nat.stopAlarm();
    monitorNativeTone=false;
  }
  function monitorSound(){
    monitorStop();
    var nat=SP.api.native(), run=monitorToneRun;
    if(nat && nat.playAlarm){
      try{nat.playAlarm("");monitorNativeTone=true;return;}catch(e){}
    }
    var fallback=function(){
      if(run!==monitorToneRun) return;
      recordNotice("monitor:audio:blocked","Aviso sonoro no disponible. Prueba el sonido desde Avisos.","monitor");
    };
    try{
      var AudioCtx=window.AudioContext||window.webkitAudioContext;
      if(!alarmAudio && AudioCtx)alarmAudio=new AudioCtx();
      if(!alarmAudio){fallback();return;}
      var play=function(){
        if(run===monitorToneRun && alarmAudio.state==="running")monitorToneNodes=alarmSound()||[];
      };
      if(alarmAudio.state==="running"){play();return;}
      var resume=alarmAudio.resume();
      if(resume && resume.then)resume.then(play,fallback);
      else play();
      setTimeout(function(){if(alarmAudio.state!=="running")fallback();},1600);
    }catch(e){fallback();}
  }
  function installMonitorTest(){
    var key="sp.monitor.test.v1", banner=document.createElement("div");
    banner.style.cssText="display:none;position:fixed;top:5px;left:50%;transform:translateX(-50%);z-index:1002;background:#59252b;color:white;border:2px solid #ef5350;border-radius:12px;padding:8px 16px;text-align:center;max-width:65vw";
    function render(){
      var saved;try{saved=JSON.parse(localStorage.getItem(key)||"null");}catch(e){}
      banner.style.display=saved?"block":"none";
      if(saved)banner.innerHTML='<strong>SIMULACIÓN · CPU 85 °C · CRÍTICO</strong><br><small>'+ui.esc(new Date(saved.time).toLocaleString())+' · '+(saved.silent?"Sin sonido (horario silencioso)":"Sonido solicitado")+'</small> <button>Confirmar</button>';
    }
    banner.onclick=function(e){if(e.target.tagName==="BUTTON"){localStorage.removeItem(key);render();}};
    document.body.appendChild(banner);render();
    noticePanel.insertAdjacentHTML("beforeend",'<div style="margin-top:16px;border-top:1px solid #45627b;padding-top:12px"><b>Pruebas de monitorización</b><br><button data-test="sound">Probar sonido</button> <button data-test="stop">Detener</button> <button data-test="visual">Simular CPU 85 °C</button></div>');
    noticePanel.addEventListener("click",function(e){
      var a=e.target.getAttribute("data-test"),n=SP.api.native();
      if(a==="sound")monitorSound();
      if(a==="stop")monitorStop();
      if(a==="visual"){
        var silent=monitorSilent(), now=Date.now();
        localStorage.setItem(key,JSON.stringify({time:now,silent:silent}));
        recordNotice("monitor:test:"+now,"SIMULACIÓN: CPU 85 °C · "+(silent?"Silencio nocturno":"Sonido solicitado"),"monitor");
        if(!silent)monitorSound();
        noticePanel.style.display="none";render();
      }
    });
  }
  function monitorPoll(){
    if(monitorBusy || Date.now()-monitorLast<5000)return;
    monitorBusy=true;monitorLast=Date.now();
    function finish(res, reachable, problem) {
      monitorBusy=false;
      if (SP.recordNetworkPoll) SP.recordNetworkPoll(res);
      monitorCheck(res, reachable, problem);
    }
    function probe(res, problem) {
      SP.api.ping().then(function(){finish(res,true,problem);},function(err){
        // HTTP (incluso un 401/403) prueba que el servidor está ahí.
        finish(res,err.kind!=="transport",problem || err.message);
      });
    }
    SP.api.get("system").then(function(res){
      if(res.offline){probe(res,"La consulta de métricas no respondió");return;}
      finish(res,true,res.error || (res.stale?"Métricas desactualizadas":""));
    },function(err){
      if(err.kind==="transport"){probe(null,"La consulta de métricas no respondió");return;}
      finish({data:null,errorKind:err.kind},true,err.message);
    });
  }
  function fetchScreen(def, force) {
    if (!def.endpoint) { if (def.update) def.update(def.el, null); return; }
    var now = Date.now();
    if (!force && lastFetch[def.id] && now - lastFetch[def.id] < (def.refreshMs || 60000)) return;
    lastFetch[def.id] = now;
    SP.api.get(def.endpoint).then(function (res) {
      if (def.id === "weather") weatherAlarm(res);
      if (res.data || def.id === "netmonitor" || def.id === "cloudmonitor" || def.id === "cloudservices" || def.id === "systemcheck") def.update(def.el, res.data || {}, res);
      if (res.offline) {
        setPill(def, "err", "Sin actualizar · datos " + ui.ago(res.updatedAt));
        // El monitor confirma el estado de la conexión; este mensaje es solo de pantalla.
        if (current === def.id) toast("No se pudo actualizar. Mostrando últimos datos recibidos.", true);
      } else if (res.stale) {
        setPill(def, "warn", (res.error || "Fuente sin respuesta") + " · " + ui.ago(res.updatedAt));
        if (def.endpoint === "weather" && res.errorKind && res.error) {
          recordNotice("weather:source:" + res.error, "El tiempo: " + res.error, "weather");
        }
      } else {
        setPill(def, "ok", "Actualizado " + ui.ago(res.updatedAt));
        hideToast();
      }
    }, function (err) {
      if (def.id === "netmonitor" || def.id === "cloudmonitor" || def.id === "cloudservices" || def.id === "systemcheck") def.update(def.el, {}, {offline:true});
      setPill(def, "err", err.message);
      if (def.endpoint === "weather" && err.kind !== "transport") {
        recordNotice("weather:source:" + err.message, "El tiempo: " + err.message, "weather");
      }
      if (current === def.id) toast(err.message + ". Reintentando…", true);
      lastFetch[def.id] = now - (def.refreshMs || 60000) + 15000; // reintento en 15 s
    });
  }

  /* ---------- Navegación ---------- */
  function show(id, dir) {
    var def = byId[id];
    if (!def || id === current) return;
    var prev = current ? byId[current] : null;
    current = id;
    if (id !== "weather" && S.enabled[id]) carouselAnchor = id;
    if (prev) {
      if (prev.id === "cloudservices" && SP.closeServiceRows) SP.closeServiceRows(prev.el, false);
      prev.el.className = "screen";
    }
    var el = def.el;
    el.className = "screen active " + (dir < 0 ? "enter-from-left" : "enter-from-right");
    refreshChrome(def);
    fetchScreen(def, def.id === "weatherforecast");
    // forzar reflow para que la transición se aplique
    void el.offsetWidth;
    el.className = "screen active";
    closeControlPanels();
    fit();
    restartCarousel();
  }

  function step(delta) {
    var list = activeList();
    var idx = 0;
    for (var i = 0; i < list.length; i++) if (list[i].id === current) idx = i;
    var next = list[(idx + delta + list.length) % list.length];
    show(next.id, delta);
  }

  function carouselUsesWeather(list) {
    return list.length > 1 && !!byId.weather && !!S.enabled.weather;
  }

  function stepCarousel() {
    var list = activeList();
    if (!carouselUsesWeather(list)) { step(1); return; }
    if (current !== "weather") { show("weather", 1); return; }
    var others = list.filter(function (s) { return s.id !== "weather"; });
    var index = -1;
    for (var i = 0; i < others.length; i++) {
      if (others[i].id === carouselAnchor) { index = i; break; }
    }
    show(others[(index + 1) % others.length].id, 1);
  }

  function screenSeconds(id) { return id === "weather" ? 15 : 10; }

  function servicesOpen() {
    return current === "cloudservices" && !!byId.cloudservices.el.querySelector(".ss-overlay:not([hidden])");
  }

  function carouselPaused() {
    return document.hidden || settingsOpen() || oneOpen() || servicesOpen() || blackoutOn ||
      (noticePanel && noticePanel.style.display !== "none") ||
      (toolsPanel && toolsPanel.style.display !== "none");
  }

  function syncCarouselTimer() {
    if (carouselRemaining === null) return;
    if (carouselPaused()) {
      if (carouselTimer !== null) {
        clearTimeout(carouselTimer);
        carouselTimer = null;
        carouselRemaining = Math.max(0, carouselDue - performance.now());
      }
      return;
    }
    if (carouselTimer !== null) return;
    carouselDue = performance.now() + carouselRemaining;
    carouselTimer = setTimeout(function () {
      carouselTimer = null;
      carouselRemaining = 0;
      if (!carouselPaused()) stepCarousel();
    }, carouselRemaining);
  }

  function restartCarousel() {
    if (carouselTimer !== null) clearTimeout(carouselTimer);
    carouselTimer = null;
    carouselRemaining = null;
    if (current && S.mode === "carousel" && activeList().length > 1) {
      carouselRemaining = screenSeconds(current) * 1000;
      syncCarouselTimer();
    }
  }

  function watchCarouselPauses() {
    SP.onServicesOverlayChange = function () {
      topControls.style.visibility = servicesOpen() || settingsOpen() ? "hidden" : "";
      syncCarouselTimer();
    };
    if (window.MutationObserver) {
      var observer = new MutationObserver(syncCarouselTimer);
      [[document.getElementById("settings"), "class"], [oneBack, "hidden"],
       [noticePanel, "style"], [toolsPanel, "style"], [document.getElementById("blackout"), "class"]].forEach(function (pair) {
        if (pair[0]) observer.observe(pair[0], {attributes:true, attributeFilter:[pair[1]]});
      });
    }
    document.addEventListener("visibilitychange", syncCarouselTimer);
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
    if (carouselRemaining === null || S.mode !== "carousel" || activeList().length < 2) restartCarousel();
    else syncCarouselTimer();
  }

  /* ---------- Selector de pantallas One UI ---------- */
  var oneBack = null, oneLaunch = null;
  var oneGroups = [
    ["Tiempo", ["weather","weatherforecast"]],
    ["Herramientas", ["clocktools","agenda","radio","music","photos"]],
    ["Servidor y red", ["cloudmonitor","cloudtemps","cloudservices","netmonitor","netconnect"]],
    ["Módulos por conectar", ["systemcheck","nextcloud","securityhub","powermonitor","dockercluster","logaudit"]]
  ];
  var oneIcons = {weather:"sun",weatherforecast:"rain",clocktools:"clock",agenda:"clock",radio:"pulse",music:"pulse",photos:"eye",cloudmonitor:"server",cloudtemps:"therm",cloudservices:"cloud",netmonitor:"wifi",netconnect:"network",systemcheck:"cpu",nextcloud:"cloud",securityhub:"shield",powermonitor:"battery",dockercluster:"process",logaudit:"check"};
  function oneOpen() { return !!(oneBack && !oneBack.hidden); }
  function oneClose(restore) {
    if (!oneBack) return;
    oneBack.hidden = true;
    oneLaunch.setAttribute("aria-expanded","false");
    if (restore !== false) oneLaunch.focus();
  }
  function installOneMenu() {
    var bar=document.createElement("button"), el=document.createElement("div"), I=SP.icons;
    bar.type="button";bar.className="one-dock";bar.setAttribute("aria-haspopup","dialog");bar.setAttribute("aria-expanded","false");bar.setAttribute("aria-controls","one-panel");
    bar.innerHTML=I.process+"Pantallas";
    el.className="one-back";el.hidden=true;
    el.innerHTML='<section class="one-menu" id="one-panel" role="dialog" aria-modal="true" aria-labelledby="one-title"><header class="one-menu-head"><h2 id="one-title">Pantallas</h2><button type="button" class="one-puck" data-one-close="1">Cerrar</button></header><div class="one-groups"></div></section>';
    oneBack=el;oneLaunch=bar;
    document.body.appendChild(bar);document.body.appendChild(el);
    function open() {
      var all=el.querySelector(".one-groups");
      all.innerHTML=oneGroups.map(function(group,index){
        return '<section><h3>'+ui.esc(group[0])+'</h3><div class="one-menu-grid">'+group[1].filter(function(id){return !!byId[id];}).map(function(id){
          var paused=!S.enabled[id]&&index!==3;
          return '<button type="button" class="one-menu-chip" data-one-screen="'+id+'" aria-current="'+(id===current)+'">'+(I[oneIcons[id]]||I.process)+'<span>'+ui.esc(byId[id].name)+(paused?'<small>Fuera del carrusel</small>':'')+'</span></button>';
        }).join("")+'</div></section>';
      }).join("");
      closeControlPanels();
      el.hidden=false;bar.setAttribute("aria-expanded","true");
      (el.querySelector('[aria-current="true"]')||el.querySelector("[data-one-close]")).focus();
    }
    bar.addEventListener("click",function(){if(oneOpen())oneClose();else open();});
    el.addEventListener("click",function(e){
      if(e.target===el){oneClose();return;}
      var t=e.target;
      while(t&&t!==el){
        var k=t.getAttribute&&t.getAttribute("data-one-screen");
        if(k&&byId[k]){oneClose(false);show(k,1);bar.focus();return;}
        if(t.getAttribute&&t.getAttribute("data-one-close")){oneClose();return;}
        t=t.parentNode;
      }
    });
    el.addEventListener("keydown",function(e){
      if(e.key==="Escape"||e.keyCode===27){e.preventDefault();e.stopPropagation();oneClose();return;}
      if(e.key!=="Tab"&&e.keyCode!==9)return;
      var keys=el.querySelectorAll("button"), first=keys[0], last=keys[keys.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    });
  }

  /* ---------- Gestos: deslizar y pulsación larga ---------- */
  function bindGestures() {
    var vp = document.getElementById("viewport");
    var sx = 0, sy = 0, st = 0, longTimer = null, moved = false, editing = false;
    function editable(t){return t && ( /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName) || t.isContentEditable || topControls.contains(t) );}
    vp.addEventListener("touchstart", function (e) {
      editing = editable(e.target) || servicesOpen(); if(editing){clearTimeout(longTimer);return;}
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
      if (editing || settingsOpen() || servicesOpen()) return;
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Date.now() - st < 800 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (S.mode === "fixed") return;
        step(dx < 0 ? 1 : -1);
      }
    });
    // Escritorio / pruebas: flechas del teclado y clic en "Ajustes"
    document.addEventListener("keydown", function (e) {
      if(editable(e.target) || oneOpen() || servicesOpen()) return;
      if (e.keyCode === 39) { step(1); }
      if (e.keyCode === 37) { step(-1); }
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
  function openSettings() {
    closeControlPanels();
    topControls.style.visibility = "hidden";
    renderSettings(); document.getElementById("settings").className = "open";
  }
  function closeSettings() {
    document.getElementById("settings").className = "";
    topControls.style.visibility = "";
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
    var interleave = S.mode === "carousel" && carouselUsesWeather(list);
    var cycle = interleave ? (list.length - 1) * (screenSeconds("weather") + screenSeconds("")) :
      list.reduce(function (seconds, item) { return seconds + screenSeconds(item.id); }, 0);
    var carouselRunning = S.mode === "carousel" && list.length > 1;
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
          '<div class="hint">' + (S.mode === "fixed" ? "Pulsa una pantalla de la lista para fijarla (borde amarillo)." : S.mode === "manual" ? "Desliza a izquierda o derecha para cambiar de pantalla." : interleave ? "El Tiempo se intercala entre las pantallas activas." : "Rotación automática entre las pantallas activas.") + "</div></div>" +
        '<div class="set-block"><div class="lbl">Tiempo en el carrusel</div><div class="hint">El tiempo: <b>15 s</b> · Otras pantallas: <b>10 s</b></div></div>' +
        '<div class="set-block"><div class="lbl">Resumen</div><div class="set-summary">Pantallas seleccionadas: <b>' + list.length + " de " + screens.length +
          "</b><br>Duración del ciclo completo: <b>" + (carouselRunning ? fmtCycle(cycle) : "Sin rotación") + "</b></div></div>" +
        '<div class="set-block"><div class="lbl">Brillo nocturno</div>' +
          '<a class="chk' + (S.night.enabled ? " on" : "") + '" data-flag="night.enabled"><i></i>Reducir brillo por la noche</a>' +
          stepper("night.from", "Desde las", 0, 23, ":00") + stepper("night.to", "Hasta las", 0, 23, ":00") + stepper("night.brightness", "Brillo", 1, 100, " %") + "</div>" +
      '</div><div class="set-col b">' +
        '<div class="set-block"><div class="lbl">Pantallas activas</div><div class="checks">' + checks + "</div></div>" +
        '<div class="set-block"><div class="lbl">Apagado de pantalla programado</div>' +
          '<a class="chk' + (S.off.enabled ? " on" : "") + '" data-flag="off.enabled"><i></i>Pantalla en negro en este horario (toca para despertar)</a>' +
          stepper("off.from", "Desde las", 0, 23, ":00") + stepper("off.to", "Hasta las", 0, 23, ":00") + "</div>" +
        '<div class="set-block"><a class="chk' + (S.pixelShift ? " on" : "") + '" data-flag="pixelShift"><i></i>Protección contra imágenes estáticas (desplazamiento de píxeles)</a></div>' +
        '<div class="set-block"><div class="lbl">Temperatura del celular</div>' + stepper("phoneThermal.warn","Advertencia",30,44," °C") + stepper("phoneThermal.critical","Crítico",41,50," °C") + '</div>' +
        '<div class="set-block"><div class="lbl">Silencio de monitorización</div><a class="chk' + (S.monitorQuiet.enabled ? " on" : "") + '" data-flag="monitorQuiet.enabled"><i></i>Silenciar alertas del servidor</a>' + stepper("monitorQuiet.from","Desde",0,23,":00") + stepper("monitorQuiet.to","Hasta",0,23,":00") + '</div>' +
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
      if (k) { var v = a.getAttribute("data-val"); S[k] = v; }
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
        if (q[0] === "phoneThermal") { nv=Math.max(min,Math.min(max,nv)); if(q[1]==="warn")nv=Math.min(nv,S.phoneThermal.critical-1);else nv=Math.max(nv,S.phoneThermal.warn+1); }
        else if (q[1] === "brightness") nv = Math.max(min, Math.min(max, nv));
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
    document.getElementById("viewport").classList.toggle("sp-blackout", off);
    if (off && oneOpen()) oneClose(false);
    if (off && servicesOpen() && SP.closeServiceRows) SP.closeServiceRows(byId.cloudservices.el, false);
    if (off) closeControlPanels();
    document.getElementById("blackout").className = off ? "on" : "";
    var b = off ? 0 : (night ? S.night.brightness : -1); // -1 = brillo del sistema
    if (b !== lastBrightness) {
      lastBrightness = b;
      if (nat && nat.setBrightness) nat.setBrightness(b);
      else {
        var dim = b >= 0 && b < 100 ? Math.max(0.25, b / 100 + 0.2) : 1;
        document.getElementById("stage").style.filter = dim < 1 ? "brightness(" + dim + ")" : "";
        document.getElementById("viewport").style.setProperty("--sp-backdrop-brightness", dim);
      }
    }
  }
  function wakeFromBlackout() {
    if (blackoutOn) { wakeUntil = Date.now() + 60000; applySchedule(); }
  }

  /* ---------- Estado del teléfono (batería y temperatura) ---------- */
  var battery = null;
  var phoneLevel=0;
  function readBattery() {
    var nat = SP.api.native();
    if (nat && nat.getBattery) { try { battery = JSON.parse(nat.getBattery()); } catch (e) { battery = null; } }
    if (byId.systemcheck && byId.systemcheck.refreshDevice) byId.systemcheck.refreshDevice(byId.systemcheck.el, battery);
    if(!battery || typeof battery.temp!=="number" || !isFinite(battery.temp) || battery.temp<=0)return;
    var level=battery.temp>=S.phoneThermal.critical?2:battery.temp>=S.phoneThermal.warn?1:0;
    if(level!==phoneLevel){phoneLevel=level;recordNotice("phone:thermal:"+level,"Batería del celular: "+battery.temp+" °C · "+(level===2?"CRÍTICO: revisar cargador y ventilación":level===1?"Advertencia":"Normalizada"),"monitor");if(level===2&&!monitorSilent())monitorSound();}
  }
  function deviceStatus() {
    if (!battery) return "";
    var hot = battery.temp >= S.phoneThermal.critical;
    var html = SP.icons.battery + '<span' + (battery.level <= 20 ? ' class="c-warn"' : "") + ">" + battery.level + "%" + (battery.charging ? " ⚡" : "") + "</span>";
    if (battery.temp) html += '<span style="margin-left:8px"' + (hot ? ' class="c-err"' : battery.temp >= S.phoneThermal.warn ? ' class="c-warn"' : "") + ">" + Math.round(battery.temp) + "°C</span>";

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
  var topControls = null, toolsButton = null, toolsPanel = null;
  var weatherHeader = null, weatherSettings = null, tempsHeader = null, tempsSettings = null, monitorHeader = null, monitorClock = null, servicesHeader = null, servicesClock = null, pcHeader = null, pcSettings = null;

  function installTopControls() {
    topControls = document.createElement("nav");
    topControls.className = "sp-top-controls";
    topControls.setAttribute("aria-label", "Controles de SmartPanel");
    [toolsButton, oneLaunch, noticeButton].forEach(function (button) {
      topControls.appendChild(button);
    });
    document.getElementById("viewport").appendChild(topControls);
    tempsHeader = byId.cloudtemps && byId.cloudtemps.el.querySelector(".tp-tools");
    if (tempsHeader) tempsSettings = tempsHeader.querySelector(".js-open-settings");
    monitorHeader = byId.cloudmonitor && byId.cloudmonitor.el.querySelector(".tp-tools");
    if (monitorHeader) monitorClock = monitorHeader.querySelector(".js-clock");
    servicesHeader = byId.cloudservices && byId.cloudservices.el.querySelector(".tp-tools");
    if (servicesHeader) servicesClock = servicesHeader.querySelector(".js-clock");
    pcHeader = byId.systemcheck && byId.systemcheck.el.querySelector(".sc-actions");
    if (pcHeader) pcSettings = pcHeader.querySelector(".js-open-settings");
    weatherHeader = byId.weather && byId.weather.el.querySelector(".spw-top");
    if (weatherHeader) {
      weatherSettings = weatherHeader.querySelector(".js-open-settings");
      weatherHeader.parentNode.addEventListener("scroll", alignNoticePanel, {passive:true});
    }
  }

  function closeControlPanels() {
    if (noticePanel) noticePanel.style.display = "none";
    if (toolsPanel) toolsPanel.style.display = "none";
  }

  function alignNoticePanel() {
    if (!noticePanel || noticePanel.style.display === "none") return;
    var box = noticeButton.getBoundingClientRect();
    var top = box.bottom + 7;
    noticePanel.style.top = top + "px";
    noticePanel.style.right = Math.max(8, window.innerWidth - box.right) + "px";
    noticePanel.style.maxHeight = Math.min(window.innerHeight * 0.75, window.innerHeight - top - 8) + "px";
  }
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
    noticeButton.className = "one-puck";
    noticeButton.type = "button";
    noticePanel = document.createElement("div");
    noticePanel.className = "one-float sp-notice-float";
    noticePanel.style.cssText = "display:none;position:fixed;right:12px;bottom:54px;width:360px;max-width:90vw;max-height:75vh;overflow:auto;z-index:1001;background:#15263a;color:white;border:1px solid #45627b;border-radius:16px;padding:16px;box-sizing:border-box;";
    noticePanel.innerHTML = '<h2 style="margin:0 0 12px">Notificaciones</h2><div class="notice-list"></div><div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button data-n="read">Marcar leídas</button><button data-n="clear">Borrar historial</button><button data-n="close">Cerrar</button></div>';
    noticePanel.onclick = function(e) {
      var action = e.target.getAttribute("data-n");
      if (action === "read") { notices.forEach(function(n){n.read=true;}); saveNotices(); }
      if (action === "clear" && window.confirm("¿Borrar el historial de notificaciones?")) { notices=[]; saveNotices(); }
      if (action === "close") noticePanel.style.display="none";
    };
    noticeButton.onclick = function() {
      toolsPanel.style.display = "none";
      noticePanel.style.display = noticePanel.style.display === "none" ? "block" : "none";
      if (noticePanel.style.display === "block") {
        alignNoticePanel();
        renderNotices();
      }
    };
    document.body.appendChild(noticeButton); document.body.appendChild(noticePanel);
    saveNotices();
    installMonitorTest();
  }

  var toastTimer = null;
  function toast(msg, transient) {
    if (!transient) recordNotice(msg.indexOf("El teléfono está") === 0 ? "device:heat" : "toast:" + msg, msg, "system");
    var t = document.getElementById("toast");
    t.innerHTML = ui.esc(msg); t.className = "show";
    clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 12000);
  }
  function hideToast() { document.getElementById("toast").className = ""; }


  /* Herramientas personales: almacenamiento local, sin dependencias. */
  function installTools() {
    var key = "sp.tools.v1", data = {items:[], stations:[], nara:""}, panel, list, audio, timer, active = null;
    try { var saved = JSON.parse(localStorage.getItem(key)); if(saved && Array.isArray(saved.items)) data=saved; } catch(e){}
    if(!Array.isArray(data.stations)) data.stations=[];
    function save(){try{localStorage.setItem(key,JSON.stringify(data));}catch(e){}}
    function node(tag,txt,parent){var n=document.createElement(tag);if(txt)n.textContent=txt;if(parent)parent.appendChild(n);return n;}
    function button(txt,fn,parent){var b=node("button",txt,parent);b.style.cssText="padding:9px;margin:4px;border-radius:8px;background:#20364c;color:white;border:1px solid #45627b";b.onclick=fn;return b;}
    function input(type,placeholder,parent){var n=node("input","",parent);n.type=type;n.placeholder=placeholder;n.style.cssText="padding:8px;margin:4px;background:#20364c;color:white;border:1px solid #45627b;border-radius:8px;max-width:90%";return n;}
    function add(kind,label,when,repeat){data.items.push({id:String(Date.now())+Math.random(),kind:kind,label:label,when:when,repeat:repeat,done:false});save();render();}
    function localDate(t){return new Date(t).toLocaleString();}
    function render(){
      list.textContent="";
      data.items.slice().sort(function(a,b){return a.when-b.when;}).forEach(function(a){
        var row=node("div","",list);row.style.cssText="padding:8px;border-bottom:1px solid #45627b";
        node("span",a.kind+" · "+a.label+" · "+localDate(a.when)+(a.repeat?" · Diario":"")+(a.done?" · Finalizado":""),row);
        if(!a.done && a.kind==="Temporizador") {var remaining=Math.max(0,Math.ceil((a.when-Date.now())/1000));node("span"," · "+Math.floor(remaining/60)+":"+("0"+remaining%60).slice(-2),row);}
        button("Eliminar",function(){data.items=data.items.filter(function(x){return x.id!==a.id;});save();render();},row);
      });
    }
    function ring(a){
      recordNotice("tool:"+a.id+":"+a.when,a.kind+": "+a.label,"personal");
      var nat=SP.api.native(), tone=a.sound||localStorage.getItem("sp.sound.personal")||"", pulse=null; if(nat&&nat.playAlarmLoop)nat.playAlarmLoop(tone);else {function beep(){if(nat&&nat.playAlarm)nat.playAlarm(tone);else alarmSound();}beep();pulse=setInterval(beep,5000);}
      var overlay=node("div","",document.body);overlay.style.cssText="position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center";
      var card=node("div","",overlay);card.style.cssText="background:#15263a;color:white;padding:24px;border-radius:16px;text-align:center";
      node("h2",a.kind,card);node("p",a.label,card);
      function stop(){clearInterval(pulse);if(nat&&nat.stopAlarm)nat.stopAlarm();document.body.removeChild(overlay);active=null;}
      button("Detener",stop,card);button("Posponer 5 min",function(){data.items.push({id:String(Date.now())+Math.random(),kind:a.kind,label:a.label,when:Date.now()+300000,repeat:false,done:false,sound:tone});save();stop();},card);
      active=overlay;
    }
    function tickTools(){
      if(!active){var now=Date.now();var due=data.items.filter(function(a){return !a.done&&!a.disabled&&a.when<=now;}).sort(function(a,b){return a.when-b.when;})[0];
      if(due){ring(due);if(due.repeat){var d=new Date(due.when);do{d.setDate(d.getDate()+1);}while(d.getTime()<=now||(due.days&&due.days.indexOf(d.getDay())<0));due.when=d.getTime();}else due.done=true;save();}}
      if(panel.style.display!=="none")render();
    }
    panel=node("div","",document.body);panel.style.cssText="display:none;position:fixed;inset:5%;z-index:1002;background:#15263a;color:white;border:1px solid #45627b;border-radius:16px;padding:16px;overflow:auto";
    button("Cerrar",function(){panel.style.display="none";},panel);
    node("h2","Herramientas SmartPanel",panel);
    var alarm=node("div","",panel);node("h3","Despertador",alarm);var at=input("time","",alarm), daily=input("checkbox","",alarm);daily.checked=true;node("span","Repetir diariamente",alarm);
    button("Crear alarma",function(){if(!at.value)return;var p=at.value.split(":"),d=new Date();d.setHours(+p[0],+p[1],0,0);if(d.getTime()<=Date.now())d.setDate(d.getDate()+1);add("Despertador","Alarma "+at.value,d.getTime(),daily.checked);},alarm);
    var tm=node("div","",panel);node("h3","Temporizador",tm);var mins=input("number","Minutos",tm);mins.min="0";var secs=input("number","Segundos",tm);secs.min="0";button("Iniciar",function(){var n=Number(mins.value)*60+Number(secs.value);if(isFinite(n)&&n>0&&n<=604800)add("Temporizador","Tiempo terminado",Date.now()+n*1000,false);},tm);
    var ev=node("div","",panel);node("h3","Recordatorios y calendario",ev);var label=input("text","Nombre",ev), date=input("datetime-local","",ev);
    function event(kind){var t=new Date(date.value).getTime();if(label.value.trim()&&isFinite(t)&&t>Date.now()){add(kind,label.value.trim(),t,false);label.value="";}}
    button("Añadir recordatorio",function(){event("Recordatorio");},ev);button("Añadir evento",function(){event("Calendario");},ev);
    list=node("div","",panel);
    var media=node("div","",panel);node("h3","Radio y música",media);audio=node("audio","",media);audio.controls=true;audio.style.maxWidth="100%";
    var url=input("url","URL de audio o radio HTTPS",media),name=input("text","Nombre de emisora",media),stations=node("div","",media);
    function validUrl(v){return /^https?:\/\//i.test(v);}
    function play(v){if(!validUrl(v))return;audio.src=v;var p=audio.play();if(p&&p.catch)p.catch(function(){recordNotice("media:error","No se pudo reproducir el audio","media");});}
    function stationList(){stations.textContent="";data.stations.forEach(function(st,i){button(st.name,function(){play(st.url);},stations);button("Quitar",function(){data.stations.splice(i,1);save();stationList();},stations);});}
    button("Reproducir URL",function(){play(url.value);},media);button("Guardar emisora",function(){if(validUrl(url.value)&&name.value.trim()){data.stations.push({name:name.value.trim(),url:url.value});save();stationList();}},media);
    var file=input("file","",media);file.accept="audio/*";var objectUrl=null;file.onchange=function(){if(file.files&&file.files[0]){if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(file.files[0]);audio.src=objectUrl;audio.play();}};
    stationList();
    var clockEl=byId.clocktools.el, clockList=clockEl.querySelector(".ct-list"), ctTime=clockEl.querySelector(".ct-time"), ctLabel=clockEl.querySelector(".ct-label"), ctTone=clockEl.querySelector(".ct-tone"), ctDays=clockEl.querySelector(".ct-days"), ctStatus=clockEl.querySelector(".ct-status"), swStart=0,swElapsed=0,ctDirty=true;
    var native=SP.api.native(), tones=[];try{if(native&&native.getAlarmSounds)tones=JSON.parse(native.getAlarmSounds());}catch(e){}
    function option(value,label){var o=node("option",label,ctTone);o.value=value;}
    option("","Predeterminado del sistema");tones.forEach(function(t){option(t.uri,t.name);});ctTone.value=localStorage.getItem("sp.sound.personal")||"";
    ctTone.onchange=function(){localStorage.setItem("sp.sound.personal",ctTone.value);};
    [1,2,3,4,5,6,0].forEach(function(day,i){var l=node("label","",ctDays),c=node("input","",l);c.type="checkbox";c.value=day;node("span",["L","M","X","J","V","S","D"][i],l);});
    function action(sel,fn){clockEl.querySelector(sel).onclick=fn;}
    function fmt(ms){var n=Math.max(0,Math.floor(ms/1000));return ("0"+Math.floor(n/3600)).slice(-2)+":"+("0"+Math.floor(n/60)%60).slice(-2)+":"+("0"+n%60).slice(-2);}
    function clockRender(){clockList.textContent="";data.items.filter(function(a){return !a.done&&(a.kind==="Despertador"||a.kind==="Temporizador");}).sort(function(a,b){return a.when-b.when;}).forEach(function(a){var r=node("div","",clockList);r.className="ct-item";var info=node("div","",r);node("strong",a.kind==="Temporizador"?"Temporizador":ui.clock(new Date(a.when)),info);node("div",a.label+(a.repeat?" · Repetir":"")+(a.disabled?" · Pausada":""),info);if(a.kind==="Temporizador"){var count=node("span","",info);count.className="ct-count";count.setAttribute("data-when",a.when);}button(a.disabled?"Activar":"Pausar",function(){a.disabled=!a.disabled;if(!a.disabled&&a.when<=Date.now()){var d=new Date(a.when);do{d.setDate(d.getDate()+1);}while(d.getTime()<=Date.now()||(a.days&&a.days.indexOf(d.getDay())<0));a.when=d.getTime();}save();clockRender();},r);button("Eliminar",function(){data.items=data.items.filter(function(x){return x.id!==a.id;});save();clockRender();},r);});if(!clockList.children.length)node("p","No hay alarmas activas",clockList);}
    action(".ct-add",function(){if(!ctTime.value){ctStatus.textContent="Selecciona una hora";return;}var p=ctTime.value.split(":"),d=new Date(),days=[];Array.prototype.forEach.call(ctDays.querySelectorAll("input:checked"),function(c){days.push(+c.value);});d.setHours(+p[0],+p[1],0,0);while(d.getTime()<=Date.now()||(days.length&&days.indexOf(d.getDay())<0))d.setDate(d.getDate()+1);data.items.push({id:String(Date.now())+Math.random(),kind:"Despertador",label:ctLabel.value||"Despertar",when:d.getTime(),repeat:!!days.length,days:days.length?days:null,sound:ctTone.value,done:false});save();clockRender();ctStatus.textContent="Alarma guardada";});
    action(".ct-test",function(){if(native&&native.playAlarm)native.playAlarm(ctTone.value);else alarmSound();});
    action(".ct-stop",function(){if(native&&native.stopAlarm)native.stopAlarm();});
    action(".ct-timer",function(){var m=+clockEl.querySelector(".ct-min").value,sec=+clockEl.querySelector(".ct-sec").value,n=m*60+sec;if(n>0&&n<=604800&&m>=0&&sec>=0){data.items.push({id:String(Date.now())+Math.random(),kind:"Temporizador",label:"Tiempo terminado",when:Date.now()+n*1000,repeat:false,sound:ctTone.value,done:false});save();clockRender();ctStatus.textContent="Temporizador iniciado";}});
    action(".ct-sw",function(){if(swStart){swElapsed+=Date.now()-swStart;swStart=0;this.textContent="Continuar";}else{swStart=Date.now();this.textContent="Pausar";}});
    action(".ct-reset",function(){swStart=0;swElapsed=0;clockEl.querySelector(".ct-sw").textContent="Iniciar";});
    var oldRender=render;render=function(){oldRender();clockRender();};clockRender();
    setInterval(function(){clockEl.querySelector(".ct-now").textContent=ui.clock(new Date());clockEl.querySelector(".ct-watch").textContent=fmt(swElapsed+(swStart?Date.now()-swStart:0));Array.prototype.forEach.call(clockEl.querySelectorAll(".ct-count"),function(c){c.textContent=fmt(+c.getAttribute("data-when")-Date.now());});var signature=JSON.stringify(data.items);if(signature!==clockEl._ctSignature){clockEl._ctSignature=signature;clockRender();}},500);
    var ag=byId.agenda.el, selected=new Date(), month=new Date(selected.getFullYear(),selected.getMonth(),1);
    function agKey(d){return d.getFullYear()+"-"+d.getMonth()+"-"+d.getDate();}
    var agLastToday=agKey(new Date());
    var agGoogle=null, agGoogleState="", agLastFetch=0, agFetching=false;
    function agIso(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());}
    function pad(n){return (n<10?"0":"")+n;}
    function agItems(d){
      var local=data.items.filter(function(a){
        return (a.kind==="Calendario"||a.kind==="Recordatorio")&&agKey(new Date(a.when))===agKey(d);
      });
      var fromGoogle=agGoogle && agGoogle.days && agGoogle.days[agIso(d)] || [];
      fromGoogle.forEach(function (event) {
        var when=new Date(d), part=event.at&&event.at.split(":");
        when.setHours(part?+part[0]:0,part?+part[1]:0,0,0);
        local.push({kind:"Google Calendar",label:event.title,when:when.getTime(),allDay:!part,google:true});
      });
      return local.sort(function(a,b){return a.when-b.when;});
    }
    function agFetchGoogle(){
      if(agFetching || !ag.classList.contains("active") || Date.now()-agLastFetch<60000)return;
      agFetching=true;agLastFetch=Date.now();
      SP.api.googleAgenda().then(function(res){
        agFetching=false;
        agGoogle=res&&res.configured?res:null;
        agGoogleState="";
        agRender();
      },function(){
        agFetching=false;agGoogle=null;agGoogleState="Copia de Google Calendar no disponible";
        agRender();
      });
    }
    function agRender(){var grid=ag.querySelector(".ag-days");grid.textContent="";ag.querySelector(".ag-month").textContent=month.toLocaleDateString("es-CL",{month:"long",year:"numeric"});["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"].forEach(function(x){node("span",x,grid);});var offset=(month.getDay()+6)%7,total=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();for(var i=0;i<offset;i++)node("span","",grid);for(var n=1;n<=total;n++){(function(d){var b=node("button",String(d.getDate()),grid), dayItems=agItems(d);
      var isToday=agKey(d)===agLastToday, isSelected=agKey(d)===agKey(selected);
      var hasEvent=dayItems.some(function(item){return item.kind==="Calendario"||item.google;});
      var hasReminder=dayItems.some(function(item){return item.kind==="Recordatorio";});
      b.className=(isSelected?"selected ":"")+(isToday?"today ":"")+(dayItems.length?"has ":"")+(hasEvent?"has-event":"");
      if(isToday)b.setAttribute("aria-current","date");
      b.setAttribute("aria-pressed",String(isSelected));
      b.setAttribute("aria-label",d.toLocaleDateString("es-CL",{weekday:"long",day:"numeric",month:"long"})+(hasEvent?", con eventos":"")+(hasReminder?", con recordatorios":""));
      b.onclick=function(){selected=d;agRender();};})(new Date(month.getFullYear(),month.getMonth(),n));}ag.querySelector(".ag-date").textContent=selected.toLocaleDateString("es-CL",{weekday:"long",day:"numeric",month:"long"});var googleStatus=ag.querySelector(".ag-google-status"), sel=agIso(selected);
      googleStatus.textContent=agGoogleState||(agGoogle&&sel>=agGoogle.from&&sel<agGoogle.until
        ?"Google Calendar · copia del "+agGoogle.captured.split("-").reverse().join("/")
        :(agGoogle?"Sin copia de Google Calendar para este día":""));
      googleStatus.hidden=!googleStatus.textContent;
      var list=ag.querySelector(".ag-list");list.textContent="";agItems(selected).forEach(function(a){var r=node("div","",list);r.className="ag-entry";var info=node("div","",r);node("strong",(a.allDay?"Todo el día":ui.clock(new Date(a.when)))+" · "+a.label,info);node("div",a.kind+(a.done?" · Finalizado":""),info);if(a.google)return;var b=node("button","Eliminar",r);b.onclick=function(){data.items=data.items.filter(function(x){return x.id!==a.id;});save();agRender();};});if(!list.children.length)node("p","No hay eventos para este día.",list);}
    if(window.MutationObserver)new MutationObserver(agFetchGoogle).observe(ag,{attributes:true,attributeFilter:["class"]});
    ag.querySelector(".ag-prev").onclick=function(){month=new Date(month.getFullYear(),month.getMonth()-1,1);selected=new Date(month);agRender();};ag.querySelector(".ag-next").onclick=function(){month=new Date(month.getFullYear(),month.getMonth()+1,1);selected=new Date(month);agRender();};ag.querySelector(".ag-today").onclick=function(){selected=new Date();month=new Date(selected.getFullYear(),selected.getMonth(),1);agRender();};
    ag.querySelector(".ag-add").onclick=function(){var label=ag.querySelector(".ag-label"),time=ag.querySelector(".ag-time").value,kind=ag.querySelector(".ag-kind").value,status=ag.querySelector(".ag-status");if(!label.value.trim()||!time){status.textContent="Completa el título y la hora.";return;}var p=time.split(":"),d=new Date(selected);d.setHours(+p[0],+p[1],0,0);if(d.getTime()<=Date.now()){status.textContent="Selecciona una fecha y hora futuras.";return;}add(kind,label.value.trim(),d.getTime(),false);label.value="";status.textContent="Guardado";agRender();};agRender();setInterval(function(){
      agFetchGoogle();
      var now=new Date(), day=agKey(now), changed=day!==agLastToday;
      if(changed){
        if(agKey(selected)===agLastToday){selected=now;month=new Date(now.getFullYear(),now.getMonth(),1);}
        agLastToday=day;
      }
      var sig=JSON.stringify(data.items);
      if(changed||ag._sig!==sig){ag._sig=sig;agRender();}
    },1000);
    var rd=byId.radio.el,rdNative=SP.api.native(),rdSelected=null,rdAudio=document.createElement("audio"),rdState=rd.querySelector(".rd-state"),rdVolume=rd.querySelector(".rd-volume"),rdPlaying=false;
    rdAudio.preload="none";rdAudio.volume=.7;
    function rdValid(v){return /^https:\/\/[^\s]+$/i.test(v);}
    function rdStop(){rdPlaying=false;if(rdNative&&rdNative.stopRadio)rdNative.stopRadio();rdAudio.pause();rdAudio.removeAttribute("src");rdAudio.load();rdState.textContent="Detenido";}
    function rdPlay(st){if(typeof ma!=="undefined"&&ma)ma.pause();if(!st||!rdValid(st.url)){rdState.textContent="Introduce una URL HTTPS directa";return;}rdStop();rdSelected=st;rd.querySelector(".rd-now").textContent=st.name;rdState.textContent="Conectando";rdPlaying=true;if(rdNative&&rdNative.playRadio){rdNative.playRadio(st.url);rdNative.setRadioVolume(+rdVolume.value);}else{rdAudio.src=st.url;var p=rdAudio.play();if(p&&p.catch)p.catch(function(){if(rdPlaying)rdState.textContent="No se pudo reproducir; verifica la URL";});}}
    rdAudio.onplaying=function(){if(rdPlaying)rdState.textContent="Reproduciendo";};rdAudio.onwaiting=function(){if(rdPlaying)rdState.textContent="Conectando";};rdAudio.onerror=function(){if(rdPlaying)rdState.textContent="Error de conexión o formato";};
    function rdRender(){var list=rd.querySelector(".rd-list");list.textContent="";data.stations.forEach(function(st,i){var row=node("div","",list);row.className="rd-station";node("span",st.name,row);button("Escuchar",function(){rdPlay(st);},row);button("Quitar",function(){data.stations.splice(i,1);save();rdRender();stationList();},row);});if(!list.children.length)node("p","Agrega tus emisoras favoritas.",list);}
    function rdInput(){return {name:rd.querySelector(".rd-name").value.trim()||"Radio en directo",url:rd.querySelector(".rd-url").value.trim()};}
    rd.querySelector(".rd-add").onclick=function(){var st=rdInput();if(!rdValid(st.url)){rdState.textContent="URL HTTPS no válida";return;}data.stations.push(st);save();rdRender();stationList();};rd.querySelector(".rd-try").onclick=function(){rdPlay(rdInput());};rd.querySelector(".rd-play").onclick=function(){rdPlay(rdSelected||data.stations[0]);};rd.querySelector(".rd-stop").onclick=rdStop;rdVolume.oninput=function(){rdAudio.volume=+rdVolume.value/100;if(rdNative&&rdNative.setRadioVolume)rdNative.setRadioVolume(+rdVolume.value);};rdRender();setInterval(function(){if(rdPlaying&&rdNative&&rdNative.getRadioState)rdState.textContent=rdNative.getRadioState();var sig=JSON.stringify(data.stations);if(rd._sig!==sig){rd._sig=sig;rdRender();}},1000);
    var mu=byId.music.el,ma=document.createElement("audio"),tracks=[],mi=-1,shuffle=false,repeat=false;
    function mq(q){return mu.querySelector(q);}
    function mt(t){t=isFinite(t)?Math.floor(t):0;return Math.floor(t/60)+":"+("0"+t%60).slice(-2);}
    function ml(){var l=mq(".mu-list");l.textContent="";tracks.forEach(function(t,i){var r=node("div","",l);r.className="mu-track";node("span",(i===mi?"▶ ":"")+t.name,r);button("Escuchar",function(){mp(i);},r);button("Quitar",function(){if(i===mi){if(t.native&&!rdPlaying&&rdNative)rdNative.stopRadio();ma.pause();ma.removeAttribute("src");ma.load();mi=-1;mq(".mu-title").textContent="Selecciona una canción";}else if(i<mi)mi--;if(!t.native)URL.revokeObjectURL(t.url);tracks.splice(i,1);ml();},r);});}
    function mp(i){if(!tracks.length)return;mi=(i+tracks.length)%tracks.length;rdStop();if(tracks[mi].native&&rdNative&&rdNative.playMusic){rdNative.playMusic(tracks[mi].url);rdNative.setRadioVolume(+mq(".mu-vol").value);mq(".mu-title").textContent=tracks[mi].name;ml();return;}ma.src=tracks[mi].url;mq(".mu-title").textContent=tracks[mi].name;var p=ma.play();if(p&&p.catch)p.catch(function(){mq(".mu-status").textContent="No se pudo reproducir el archivo.";});ml();}
    function mn(){mp(shuffle&&tracks.length>1?(mi+1+Math.floor(Math.random()*(tracks.length-1)))%tracks.length:mi+1);}
    SP.importMusic=function(items){items.forEach(function(t){tracks.push({name:t.name,url:t.url,native:true});});mq(".mu-status").textContent=tracks.length+" canciones en esta sesión";ml();};
    var muLast="";
    setInterval(function(){if(mi<0||!tracks[mi]||!tracks[mi].native||rdPlaying||!rdNative||!rdNative.musicProgress)return;var state=rdNative.getRadioState();mq(".mu-play").textContent=state==="Reproduciendo"?"Pausar":"Reproducir";try{var p=JSON.parse(rdNative.musicProgress());mq(".mu-time").textContent=mt(p.position/1000)+" / "+mt(p.duration/1000);mq(".mu-seek").value=p.duration?1000*p.position/p.duration:0;}catch(e){}if(state==="Finalizado"&&muLast!==state){if(repeat)mp(mi);else if(shuffle||mi<tracks.length-1)mn();}muLast=state;},500);
    mq(".mu-pick").onclick=function(){mq(".mu-files").click();};
    mq(".mu-files").onchange=function(){Array.prototype.forEach.call(this.files,function(f){tracks.push({name:f.name,url:URL.createObjectURL(f)});});this.value="";mq(".mu-status").textContent=tracks.length+" canciones en esta sesión";ml();};
    mq(".mu-play").onclick=function(){if(mi<0)mp(0);else if(tracks[mi].native&&rdNative&&rdNative.playMusic){if(rdPlaying){mp(mi);}else if(rdNative.getRadioState()==="Reproduciendo")rdNative.pauseMusic();else if(rdNative.getRadioState()==="Pausado")rdNative.resumeMusic();else mp(mi);}else if(ma.paused){rdStop();var p=ma.play();if(p&&p.catch)p.catch(function(){mq(".mu-status").textContent="No se pudo reproducir";});}else ma.pause();};mq(".mu-prev").onclick=function(){mp(mi-1);};mq(".mu-next").onclick=mn;mq(".mu-shuffle").onclick=function(){shuffle=!shuffle;this.textContent="Aleatorio: "+(shuffle?"sí":"no");};mq(".mu-repeat").onclick=function(){repeat=!repeat;this.textContent="Repetir: "+(repeat?"sí":"no");};ma.onended=function(){if(repeat){ma.currentTime=0;ma.play();}else if(shuffle||mi<tracks.length-1)mn();};ma.onplay=function(){mq(".mu-play").textContent="Pausar";};ma.onpause=function(){mq(".mu-play").textContent="Reproducir";};ma.onerror=function(){mq(".mu-status").textContent="Formato no compatible o archivo inaccesible";};ma.ontimeupdate=function(){mq(".mu-time").textContent=mt(ma.currentTime)+" / "+mt(ma.duration);mq(".mu-seek").value=isFinite(ma.duration)&&ma.duration>0?1000*ma.currentTime/ma.duration:0;};mq(".mu-seek").oninput=function(){if(mi>=0&&tracks[mi].native&&rdNative&&rdNative.seekMusic){try{rdNative.seekMusic(Math.floor(JSON.parse(rdNative.musicProgress()).duration*this.value/1000));}catch(e){}}else if(isFinite(ma.duration))ma.currentTime=ma.duration*this.value/1000;};ma.volume=.7;mq(".mu-vol").oninput=function(){ma.volume=this.value/100;if(mi>=0&&tracks[mi].native&&rdNative&&!rdPlaying)rdNative.setRadioVolume(+this.value);};ml();
    var ph=byId.photos.el,pl=[],pi=-1,layer=0,playing=true,random=false,cover=false,lastPhoto=0,imgs=ph.querySelectorAll(".ph-image");
    var imageRequest=null,listRequest=null,urls=[null,null];
    function pq(s){return ph.querySelector(s);}
    function photoFetch(path,req){
      return fetch(path,{cache:"no-store",mode:"same-origin",redirect:"error",signal:req.signal,
        headers:{Authorization:"Bearer "+SP.api.token()}}).then(function(r){
        if(r.ok)return r;
        var err=new Error("No se pudo cargar");
        err.denied=r.status===401||r.status===403||r.status===503;
        throw err;
      });
    }
    function photoRelease(i){
      imgs[i].onload=imgs[i].onerror=null;
      imgs[i].removeAttribute("src");
      if(urls[i]){URL.revokeObjectURL(urls[i]);urls[i]=null;}
    }
    function photoClear(message){
      if(imageRequest){imageRequest.abort();imageRequest=null;}
      pl=[];pi=-1;layer=0;
      for(var i=0;i<imgs.length;i++){imgs[i].classList.remove("on");photoRelease(i);}
      pq(".ph-empty").style.display="";
      pq(".ph-count").textContent=message;
    }
    function photoShow(i){
      if(!pl.length)return;
      if(imageRequest)imageRequest.abort();
      var req=new AbortController(),next=1-layer;
      imageRequest=req;pi=(i+pl.length)%pl.length;lastPhoto=Date.now();
      photoFetch("photo/"+encodeURIComponent(pl[pi]),req).then(function(r){return r.blob();}).then(function(blob){
        if(imageRequest!==req)return;
        if(!/^image\/(jpeg|png|webp|gif)$/i.test(blob.type))throw new Error("Formato de imagen inválido");
        photoRelease(next);
        urls[next]=URL.createObjectURL(blob);
        imgs[next].onload=function(){
          if(imageRequest!==req)return;
          imgs[next].classList.add("on");imgs[layer].classList.remove("on");layer=next;
          pq(".ph-empty").style.display="none";pq(".ph-count").textContent=(pi+1)+" / "+pl.length;
        };
        imgs[next].onerror=function(){
          if(imageRequest===req){photoRelease(next);pq(".ph-count").textContent="Error de imagen";}
        };
        imgs[next].src=urls[next];
      }).catch(function(err){
        if(imageRequest!==req)return;
        if(err.denied)photoClear("Acceso no autorizado");
        else pq(".ph-count").textContent="Error de imagen";
      });
    }
    function photoNext(){photoShow(random&&pl.length>1?(pi+1+Math.floor(Math.random()*(pl.length-1)))%pl.length:pi+1);}
    function photoRefresh(){
      if(listRequest)listRequest.abort();
      var req=new AbortController();listRequest=req;
      photoFetch("photos-list",req).then(function(r){return r.json();}).then(function(d){
        if(listRequest!==req)return;
        if(!Array.isArray(d.photos))throw new Error("Lista inválida");
        pl=d.photos;
        if(pl.length)photoShow(0);else photoClear("0 fotos");
      }).catch(function(err){
        if(listRequest===req)photoClear(err.denied?"Acceso no autorizado":"No se pudo cargar el álbum");
      });
    }
    pq(".ph-prev").onclick=function(){photoShow(pi-1);};pq(".ph-next").onclick=photoNext;pq(".ph-play").onclick=function(){playing=!playing;this.textContent=playing?"Pausar":"Continuar";lastPhoto=Date.now();};pq(".ph-random").onclick=function(){random=!random;this.textContent="Aleatorio: "+(random?"sí":"no");};pq(".ph-fit").onclick=function(){cover=!cover;for(var i=0;i<imgs.length;i++)imgs[i].style.objectFit=cover?"cover":"contain";this.textContent=cover?"Rellenar":"Ajustar";};pq(".ph-refresh").onclick=photoRefresh;pq(".ph-interval").value=localStorage.getItem("sp.photo.interval")||"10";pq(".ph-interval").onchange=function(){localStorage.setItem("sp.photo.interval",this.value);lastPhoto=Date.now();};photoRefresh();setInterval(function(){if(current==="photos"&&playing&&pl.length&&Date.now()-lastPhoto>=1000*Number(pq(".ph-interval").value))photoNext();},1000);
    var nara=node("div","",panel);node("h3","Nara",nara);node("p","Acceso a la interfaz de Nara en la red local.",nara);var nu=input("url","URL de Nara",nara);nu.value=data.nara||"";
    button("Guardar dirección",function(){if(validUrl(nu.value)){data.nara=nu.value;save();}},nara);
    button("Abrir Nara",function(){if(validUrl(data.nara||""))window.open(data.nara,"_blank");},nara);
    toolsPanel = panel;
    toolsButton = button("Herramientas",function(){
      noticePanel.style.display = "none";
      panel.style.display = panel.style.display === "none" ? "block" : "none";
      render();
    },document.body);
    toolsButton.className="one-puck";
    toolsButton.type="button";
    toolsButton.removeAttribute("style");
    panel.className="one-float";
    setInterval(tickTools,1000);
  }

  /* ---------- Arranque ---------- */
  function tick() {
    monitorPoll();
    if (byId.weather && current !== "weather") {
      fetchScreen(byId.weather, false);
    }

    if (current) {
      var def = byId[current];
      refreshChrome(def);
      fetchScreen(def, false);
    }
  }

  // Orden de pantallas
  SP.registerScreen({id:'clocktools',name:'Despertador',accent:'#8cbcf5',render:function(){return "<style>#screen-clocktools{background:radial-gradient(ellipse at 10% 0,#345b80,transparent 65%),linear-gradient(140deg,#192f49,#0c1829);color:white;padding:28px 36px 70px}.ct-head{display:flex;justify-content:space-between;align-items:center;font-size:22px;margin-bottom:20px}.ct-grid{display:grid;grid-template-columns:1fr 1.2fr 1fr;grid-gap:16px;height:540px}.ct-card{background:#ffffff12;border:1px solid #ffffff25;border-radius:22px;padding:20px;overflow:auto}.ct-card h2{font-size:23px;margin:0 0 16px}.ct-now{font-size:70px;letter-spacing:-3px}.ct-watch{font-size:48px;font-variant-numeric:tabular-nums}.ct-card input,.ct-card select,.ct-card button,.ct-head button{background:#203b56;color:white;border:1px solid #ffffff35;border-radius:9px;padding:10px;font-size:17px;margin:4px 0;max-width:100%}.ct-card input[type=number]{width:90px}.ct-card input[type=text],.ct-card select{width:100%}.ct-card .ct-primary{background:#3975b5}.ct-days{display:flex;justify-content:space-between;margin:10px 0}.ct-days label{display:flex;flex-direction:column;align-items:center}.ct-item{padding:12px 0;border-bottom:1px solid #ffffff25}.ct-item strong{font-size:30px}.ct-item button{font-size:14px;margin-right:5px}.ct-status{color:#a6d8ff;min-height:24px}.ct-count{display:block;font-size:24px}</style><div class=\"ct-head\"><span>Despertador y temporizador</span><span class=\"js-date\"></span><button class=\"js-open-settings\">Ajustes</button></div><div class=\"ct-grid\"><section class=\"ct-card\"><h2>Hora actual</h2><div class=\"ct-now\"></div><h2>Nueva alarma</h2><input class=\"ct-time\" type=\"time\"><input class=\"ct-label\" type=\"text\" placeholder=\"Nombre de alarma\"><div>Repetir (sin selección: una vez)</div><div class=\"ct-days\"></div><select class=\"ct-tone\"></select><button class=\"ct-test\">Probar tono</button> <button class=\"ct-stop\">Detener</button><button class=\"ct-add ct-primary\">Guardar alarma</button><p class=\"ct-status\"></p></section><section class=\"ct-card\"><h2>Alarmas y temporizadores</h2><div class=\"ct-list\"></div></section><section class=\"ct-card\"><h2>Temporizador</h2><input class=\"ct-min\" type=\"number\" min=\"0\" placeholder=\"Min\"><input class=\"ct-sec\" type=\"number\" min=\"0\" max=\"59\" placeholder=\"Seg\"><button class=\"ct-timer ct-primary\">Iniciar</button><hr><h2>Cronómetro</h2><div class=\"ct-watch\">00:00:00</div><button class=\"ct-sw ct-primary\">Iniciar</button> <button class=\"ct-reset\">Reiniciar</button></section></div>";}});
  SP.registerScreen({id:'agenda',name:'Calendario',accent:'#8cbcf5',render:function(){return "<style>#screen-agenda{background:radial-gradient(ellipse at 10% 0,#345b80,transparent 65%),linear-gradient(140deg,#192f49,#0c1829);color:white;padding:28px 36px 70px}.ag-head{display:flex;justify-content:space-between;align-items:center;font-size:22px;margin-bottom:20px}.ag-grid{display:grid;grid-template-columns:1.4fr 1fr;grid-gap:16px;height:540px}.ag-card{background:#ffffff12;border:1px solid #ffffff25;border-radius:22px;padding:20px;overflow:auto}.ag-nav{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}.ag-month{font-size:27px;text-transform:capitalize}.ag-days{display:grid;grid-template-columns:repeat(7,1fr);grid-gap:5px;text-align:center}.ag-days button{height:56px;position:relative}.ag-days .today{border-color:#83c9ff}.ag-days .selected{background:#3975b5}.ag-days .has:after{content:\"\";position:absolute;bottom:5px;left:48%;width:6px;height:6px;background:#ffd36b;border-radius:50%}.ag-card button,.ag-card input,.ag-card select,.ag-head button{background:#203b56;color:white;border:1px solid #ffffff35;border-radius:9px;padding:9px;font-size:17px}.ag-card input[type=text]{width:100%;margin:8px 0}.ag-card h2{font-size:23px;margin:0 0 12px}.ag-entry{border-bottom:1px solid #ffffff25;padding:10px 0;display:flex;align-items:center;justify-content:space-between}.ag-entry button{font-size:14px}.ag-list{max-height:230px;overflow:auto}.ag-status{color:#a6d8ff}.ag-google-status{color:var(--text-2,#dfebff);font-size:14px;margin:0 0 8px}.ag-form{margin-top:15px}.ag-form button{background:#3975b5}</style><div class=\"ag-head\"><span class=\"utility-title\">Calendario y recordatorios</span><span class=\"js-date\"></span><button class=\"js-open-settings\">Ajustes</button></div><div class=\"ag-grid\"><section class=\"ag-card\"><div class=\"ag-nav\"><button class=\"ag-prev\">‹</button><span class=\"ag-month\"></span><button class=\"ag-next\">›</button><button class=\"ag-today\">Hoy</button></div><div class=\"ag-days\"></div></section><section class=\"ag-card\"><h2 class=\"ag-date\"></h2><p class=\"ag-google-status\" hidden></p><div class=\"ag-list\"></div><div class=\"ag-form\"><h2>Nuevo evento o recordatorio</h2><input class=\"ag-label\" type=\"text\" placeholder=\"Título\"><input class=\"ag-time\" type=\"time\" value=\"09:00\"> <select class=\"ag-kind\"><option>Recordatorio</option><option>Calendario</option></select> <button class=\"ag-add\">Guardar</button><p class=\"ag-status\"></p></div></section></div>";}});
  SP.registerScreen({id:'radio',name:'Radio',accent:'#8cbcf5',render:function(){return "<style>#screen-radio{background:radial-gradient(ellipse at 10% 0,#345b80,transparent 65%),linear-gradient(140deg,#192f49,#0c1829);color:white;padding:28px 36px 70px}.rd-head{display:flex;justify-content:space-between;align-items:center;font-size:22px;margin-bottom:20px}.rd-grid{display:grid;grid-template-columns:1fr 1fr;grid-gap:16px;height:540px}.rd-card{background:#ffffff12;border:1px solid #ffffff25;border-radius:22px;padding:24px;overflow:auto}.rd-card h2{font-size:24px;margin:0 0 15px}.rd-art{width:160px;height:160px;border-radius:35px;background:linear-gradient(145deg,#4c9ad4,#233b6b);margin:10px auto 20px;display:flex;align-items:center;justify-content:center}.rd-art svg{width:100px;height:100px}.rd-now{font-size:30px;text-align:center}.rd-state{text-align:center;color:#a6d8ff;margin:12px}.rd-controls{text-align:center}.rd-card button,.rd-card input,.rd-head button{background:#203b56;color:white;border:1px solid #ffffff35;border-radius:9px;padding:10px;font-size:17px;margin:5px 0}.rd-card input[type=text],.rd-card input[type=url]{width:100%}.rd-card input[type=range]{width:80%}.rd-station{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #ffffff25;padding:8px 0}.rd-station span{flex:1;overflow:hidden;text-overflow:ellipsis}.rd-station button{margin-left:6px}.rd-card .rd-primary{background:#3975b5}.rd-note{font-size:15px;color:#b6d1e8}</style><div class=\"rd-head\"><span class=\"utility-title\">Radio en directo</span><span class=\"js-date\"></span><button class=\"js-open-settings\">Ajustes</button></div><div class=\"rd-grid\"><section class=\"rd-card\"><div class=\"rd-art\"><svg viewBox=\"0 0 100 100\" fill=\"none\" stroke=\"white\" stroke-width=\"4\" stroke-linecap=\"round\"><rect x=\"12\" y=\"34\" width=\"76\" height=\"52\" rx=\"9\"/><path d=\"M20 34L75 12M23 46H77M23 54H77\"/><circle cx=\"65\" cy=\"70\" r=\"9\"/><path d=\"M24 66H40M24 74H40\"/></svg></div><div class=\"rd-now\">Selecciona una emisora</div><div class=\"rd-state\">Detenido</div><div class=\"rd-controls\"><button class=\"rd-play rd-primary\">Reproducir</button> <button class=\"rd-stop\">Detener</button><div>Volumen</div><input class=\"rd-volume\" type=\"range\" min=\"0\" max=\"100\" value=\"70\"></div></section><section class=\"rd-card\"><h2>Emisoras favoritas</h2><div class=\"rd-list\"></div><h2 style=\"margin-top:20px\">Añadir emisora</h2><input class=\"rd-name\" type=\"text\" placeholder=\"Nombre de emisora\"><input class=\"rd-url\" type=\"text\" inputmode=\"url\" style=\"user-select:text;-webkit-user-select:text\" placeholder=\"https://… URL directa de audio\"><button class=\"rd-add rd-primary\">Guardar</button> <button class=\"rd-try\">Probar URL</button><p class=\"rd-note\">Utiliza una dirección directa de streaming HTTPS, no una página web.</p></section></div>";}});
  SP.registerScreen({id:'music',name:'Música',accent:'#8cbcf5',render:function(){return "<style>#screen-music{background:linear-gradient(135deg,#28465e,#101c2b);color:white;padding:28px 36px 70px}.mu-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;height:540px}.mu-card{background:#ffffff12;border:1px solid #ffffff25;border-radius:22px;padding:24px;overflow:auto}.mu-card button,.mu-card input{color:white;background:#203b56;border:1px solid #ffffff35;border-radius:9px;padding:10px;font-size:17px}.mu-art{width:180px;height:180px;margin:10px auto;border-radius:30px;background:linear-gradient(145deg,#68a6a8,#284568);display:grid;place-items:center;font-size:100px}.mu-title{text-align:center;font-size:25px;margin:20px 0;overflow-wrap:anywhere}.mu-controls{text-align:center}.mu-card input[type=range]{width:90%}.mu-track{display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #ffffff25;gap:10px}.mu-track span{overflow-wrap:anywhere;flex:1}.mu-status{color:#b6d1e8}.mu-card .mu-files{position:absolute;width:1px;height:1px;opacity:0}.mu-card .mu-pick{display:block;width:100%;min-height:60px;font-size:23px;background:#3975b5;margin:12px 0}.mu-controls button{min-height:48px;font-size:19px;padding:12px 18px}</style><div style=\"display:flex;justify-content:space-between;margin-bottom:20px;font-size:22px\"><span class=\"utility-title\">Mi música</span><button class=\"js-open-settings\">Ajustes</button></div><div class=\"mu-grid\"><section class=\"mu-card\"><div class=\"mu-art\">♫</div><div class=\"mu-title\">Selecciona una canción</div><div class=\"mu-controls\"><input class=\"mu-seek\" type=\"range\" min=\"0\" max=\"1000\" value=\"0\"><div class=\"mu-time\">0:00 / 0:00</div><button class=\"mu-prev\">Anterior</button> <button class=\"mu-play\">Reproducir</button> <button class=\"mu-next\">Siguiente</button><p><button class=\"mu-shuffle\">Aleatorio: no</button> <button class=\"mu-repeat\">Repetir: no</button></p><span>Volumen</span><input class=\"mu-vol\" type=\"range\" min=\"0\" max=\"100\" value=\"70\"></div></section><section class=\"mu-card\"><h2>Lista de reproducción</h2><button class=\"mu-pick\">Seleccionar archivos de música</button><input class=\"mu-files\" type=\"file\" accept=\"audio/*,.mp3,.flac,.wav,.m4a,.ogg\" multiple><p class=\"mu-status\">Selecciona archivos de audio del dispositivo.</p><div class=\"mu-list\"></div></section></div>";}});
  SP.registerScreen({id:'photos',name:'Fotografías',accent:'#8cbcf5',render:function(){return "<style>#screen-photos{background:#101c2b;color:white;padding:0;position:relative}.ph-image{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;transition:opacity .8s}.ph-image.on{opacity:1}.ph-bar{position:absolute;bottom:55px;left:50%;transform:translateX(-50%);background:#101c2bdd;border-radius:18px;padding:12px;display:flex;align-items:center;gap:10px;white-space:nowrap}.ph-bar button,.ph-bar select{background:#263e55;color:white;border:1px solid #ffffff55;border-radius:8px;padding:12px;font-size:18px}.ph-empty{position:absolute;top:40%;width:100%;text-align:center;font-size:26px}.ph-settings{position:absolute;right:25px;top:25px;z-index:2}</style><img class=\"ph-image\"><img class=\"ph-image\"><div class=\"ph-empty\">Marco de fotografías<br><small>Agrega imágenes a la carpeta del servidor.</small></div><button class=\"ph-settings js-open-settings\">Ajustes</button><div class=\"ph-bar\"><button class=\"ph-prev\">Anterior</button><button class=\"ph-play\">Pausar</button><button class=\"ph-next\">Siguiente</button><select class=\"ph-interval\"><option value=\"5\">5 s</option><option value=\"10\">10 s</option><option value=\"30\">30 s</option><option value=\"60\">60 s</option></select><button class=\"ph-random\">Aleatorio: no</button><button class=\"ph-fit\">Ajustar</button><button class=\"ph-refresh\">Actualizar</button><span class=\"ph-count\"></span></div>";}});
  var ORDER = ["weather", "weatherforecast", "clocktools", "agenda", "radio", "music", "photos", "systemcheck", "cloudmonitor", "cloudtemps", "cloudservices", "nextcloud", "securityhub", "netmonitor", "netconnect", "powermonitor", "dockercluster", "logaudit"];

  SP.start = function () {
    screens.sort(function (a, b) { return ORDER.indexOf(a.id) - ORDER.indexOf(b.id); });
    SP.installDefs();
    build();
    bindGestures();
    bindSettings();
    installNotices();
    installTools();
    installOneMenu();
    installTopControls();
    watchCarouselPauses();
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

