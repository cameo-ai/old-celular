/* Nextcloud service monitor: consumes the existing private system feed. */
(function (SP) {
  "use strict";
  var I=SP.icons, esc=SP.ui.esc;
  var css=[
    '#stage #screen-nextcloud .nc-page{box-sizing:border-box;height:100%;min-height:0;overflow:auto;display:flex;flex-direction:column;padding:25px 36px 48px;color:#f6fbff;gap:19px}',
    '#stage #screen-nextcloud .nc-head{display:flex;align-items:center;justify-content:space-between;gap:12px}',
    '#stage #screen-nextcloud .nc-title{display:flex;align-items:center;gap:13px} #stage #screen-nextcloud .nc-title svg{width:40px;height:40px;color:#8addff}',
    '#stage #screen-nextcloud .nc-title h2{font-size:43px;line-height:1;margin:0} #stage #screen-nextcloud .nc-tag{color:#c2e9ff;font-size:21px;font-weight:700;border:1px solid #8addff4a;border-radius:100px;padding:7px 15px}',
    '#stage #screen-nextcloud .nc-hero{display:flex;flex-wrap:wrap;align-items:center;gap:15px 25px}',
    '#stage #screen-nextcloud .nc-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px;width:min(100%,520px)}',
    '#stage #screen-nextcloud .nc-stat{padding:13px 18px 15px;border-radius:19px;border:1px solid #94cfff55;background:#0a213fd9;min-width:0}',
    '#stage #screen-nextcloud .nc-stat small{font-size:20px;color:#d1e6f6;font-weight:700;display:block}',
    '#stage #screen-nextcloud .nc-figure{font-size:64px;line-height:1.03;font-weight:800;color:#b5ecff;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '#stage #screen-nextcloud .nc-hero[data-tone=bad] .nc-stat:first-child,#stage #screen-nextcloud .nc-cell[data-tone=bad]{background:#572e3de5;border-color:#ffa899aa}',
    '#stage #screen-nextcloud .nc-hero[data-tone=bad] .nc-stat:first-child .nc-figure,#stage #screen-nextcloud .nc-hero[data-tone=bad] .nc-value{color:#ffcbbe}',
    '#stage #screen-nextcloud .nc-summary{min-width:0;flex:1 1 300px} #stage #screen-nextcloud .nc-value{font-size:30px;line-height:1.1;margin:0} #stage #screen-nextcloud .nc-detail{margin:7px 0 0;font-size:22px;color:#d1e6f6;overflow-wrap:anywhere}',
    '#stage #screen-nextcloud .nc-services h3{font-size:25px;margin:0 0 11px} #stage #screen-nextcloud .nc-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:13px}',
    '#stage #screen-nextcloud .nc-cell{min-width:0;border-radius:17px;background:#142f51e8;padding:12px 15px;display:grid;gap:8px;align-content:start;border:1px solid #95d5fa44}',
    '#stage #screen-nextcloud .nc-cell b{font-size:23px;overflow-wrap:anywhere} #stage #screen-nextcloud .nc-pill{font-size:20px;font-weight:700;color:#d1e6f6} #stage #screen-nextcloud .nc-pill[data-tone=ok]{color:#9cedc7} #stage #screen-nextcloud .nc-pill[data-tone=warning]{color:#ffda9a} #stage #screen-nextcloud .nc-pill[data-tone=bad]{color:#ffc1b6}',
    '#stage #screen-nextcloud .nc-empty,#stage #screen-nextcloud .nc-foot{color:#d1e6f6;font-size:18px;line-height:1.25;margin:0}',
    '@media(orientation:portrait){#stage #screen-nextcloud .nc-page{padding:24px 21px 46px;gap:17px} #stage #screen-nextcloud .nc-summary{flex-basis:100%} #stage #screen-nextcloud .nc-list{grid-template-columns:repeat(2,minmax(0,1fr))}}'
  ].join('\n');
  var names={apache:"Servidor web",mysql:"Base de datos",redis:"Redis","redis-server":"Redis","php-fpm":"PHP", "nextcloud-cron":"Tareas programadas","nextcloud-fixer":"Mantenimiento","renew-certs":"Renovación de certificados"};
  function name(raw) {var n=raw.replace(/^snap\.nextcloud\./i,"").replace(/\.service$/i,"");return Object.prototype.hasOwnProperty.call(names,n)?names[n]:n;}
  function state(s){
    if(s==="active")return ["Activo","ok"];
    if(s==="failed")return ["Con fallo","bad"];
    if(s==="inactive")return ["Inactivo","warning"];
    if(s==="activating")return ["Iniciando","warning"];
    if(s==="deactivating")return ["Deteniéndose","warning"];
    return ["Sin lectura","neutral"];
  }
  function priority(s){
    if(s==="failed")return 0;
    if(s==="inactive")return 1;
    if(s==="activating"||s==="deactivating")return 2;
    return s==="active"?4:3;
  }
  function render(){
    return '<style>'+css+'</style><main class="nc-page" aria-label="Nextcloud">'+
      '<header class="nc-head"><div class="nc-title">'+I.nextcloud+'<h2>Nextcloud</h2></div><span class="nc-tag">Orange Pi</span></header>'+
      '<section class="nc-hero" aria-label="Estado de servicios"><div class="nc-stats"><div class="nc-stat"><small>Fallos detectados</small><div class="nc-figure" data-nc="failures">—</div></div>'+
      '<div class="nc-stat"><small>Servicios activos</small><div class="nc-figure" data-nc="count">—</div></div></div>'+
      '<div class="nc-summary" role="status"><h3 class="nc-value" data-nc="status">Esperando lectura</h3><p class="nc-detail" data-nc="detail">Consultando el monitor de la Orange Pi.</p></div></section>'+
      '<section class="nc-services"><h3>Servicios de Nextcloud</h3><div class="nc-list" data-nc="list"><p class="nc-empty">Aún no hay datos.</p></div></section>'+
      '<p class="nc-foot">Mide servicios del servidor. No comprueba acceso web, archivos ni sincronización.</p></main>';
  }
  function update(el,d,res){
    var root=el.querySelector(".nc-page");
    var offline=!res||res.offline||res.stale||!d||!Array.isArray(d.services);
    var rows=offline?[]:d.services.filter(function(s){return s&&typeof s.name==="string"&&/^snap\.nextcloud\.[a-z0-9-]+(?:\.service)?$/i.test(s.name);});
    function put(k,v){root.querySelector('[data-nc="'+k+'"]').textContent=v;}
    rows.sort(function(a,b){return priority(a.state)-priority(b.state)||name(a.name).localeCompare(name(b.name),"es");});
    var active=rows.filter(function(s){return s.state==="active";}).length;
    var incidents=rows.filter(function(s){return s.state==="failed";});
    var failed=incidents.length;
    root.querySelector(".nc-hero").setAttribute("data-tone",failed?"bad":"normal");
    var known=rows.filter(function(s){return ["active","inactive","failed","activating","deactivating"].indexOf(s.state)>=0;}).length;
    put("status",offline?"Sin lectura reciente":!rows.length?"Sin servicios registrados":failed?(failed===1?"1 servicio con fallo":failed+" servicios con fallo"):active===rows.length?"Servicios activos":known?"Estado parcial":"Sin estado disponible");
    put("detail",offline?"El monitor de la Orange Pi no entregó datos recientes.":!rows.length?"La lectura actual no incluye unidades de Nextcloud.":failed?"Revisar: "+incidents.slice(0,3).map(function(s){return name(s.name);}).join(", ")+(failed>3?" y "+(failed-3)+" más":""):"Lectura local. Algunas tareas se ejecutan solo cuando corresponde.");
    put("failures",known?String(failed):"—");
    put("count",known?active+" / "+rows.length:"—");
    var list=root.querySelector('[data-nc="list"]');
    list.innerHTML=rows.map(function(s){var v=state(s.state);return '<div class="nc-cell" data-tone="'+v[1]+'"><b title="'+esc(s.name)+'">'+esc(name(s.name))+'</b><span class="nc-pill" data-tone="'+v[1]+'">'+v[0]+'</span></div>';}).join("")||
      '<p class="nc-empty">No hay estados de servicios para mostrar.</p>';
  }
  SP.registerScreen({id:"nextcloud",name:"Nextcloud",accent:"#8addff",endpoint:"system",refreshMs:30000,render:render,update:update});
})(window.SP);
