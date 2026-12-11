/* Mi PC Windows reads signed telemetry from the Orange Pi; Android battery is local. */
(function(SP){
  "use strict";
  var I=SP.icons,ui=SP.ui;
  var CSS=[
    '#stage #screen-systemcheck .sc-page{height:100%;min-height:0;display:flex;flex-direction:column;color:#f6f9ff;font-variant-numeric:tabular-nums}',
    '.sc-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:21px 30px;height:108px;flex:none}',
    '.sc-heading{display:flex;align-items:center;gap:16px;min-width:0}.sc-heading h1{font-size:39px;line-height:1.08;margin:0;letter-spacing:-.65px}',
    '.sc-heading svg{width:42px;height:42px;color:#a2ecfa;flex:none}.sc-actions{display:flex;gap:10px;white-space:nowrap}',
    '#stage #screen-systemcheck .sc-actions .sp-top-controls{position:static;padding:0;flex-wrap:nowrap}',
    '#stage #screen-systemcheck .sc-actions .sp-top-controls>button,#stage #screen-systemcheck .sc-actions .js-open-settings{background:#0a234749!important;color:#f7faff!important;border:1px solid var(--sp-rim,#a6c8fb64)!important;border-radius:26px;font:inherit;font-size:20px!important;font-weight:650;margin:0 3px;min-height:47px;padding:7px 16px!important}',
    '.sc-state{margin:0 27px 19px;display:flex;align-items:center;gap:14px;min-height:54px}.sc-state strong{border-radius:24px;padding:7px 14px;border:1px solid var(--sp-rim,#a8cff972);color:#ffe0a8;font-size:18px;white-space:nowrap}',
    '.sc-state strong[data-sc-status=live]{color:#a0f3c3}.sc-detail{font-size:19px;color:#d7e7fa;min-width:0}',
    '.sc-body{display:grid;grid-template-rows:minmax(0,1fr) minmax(0,1.13fr);gap:19px;flex:1;min-height:0;padding:0 27px 44px}',
    '.sc-top,.sc-bottom{display:grid;gap:16px;min-height:0}.sc-top{grid-template-columns:repeat(4,minmax(0,1fr))}.sc-bottom{grid-template-columns:repeat(2,minmax(0,1fr))}',
    '.sc-card{min-width:0;min-height:0;display:flex;flex-direction:column;justify-content:center;padding:22px 22px;border-radius:23px;background:linear-gradient(135deg,#7eb5e41d,transparent 54%),var(--sp-card,#102849e8);border:1px solid var(--sp-rim,#9cbff36a)}',
    '.sc-card h2{display:flex;align-items:center;gap:13px;font-size:23px;line-height:1.13;margin:0;color:#f4f8ff;min-width:0}.sc-card h2 svg{width:30px;height:30px;flex:none;color:#9cefff}',
    '.sc-metric{display:block;margin:14px 0 5px;text-align:center;font-size:58px;font-weight:720;line-height:1.13;letter-spacing:-1.2px;white-space:nowrap}',
    '.sc-ram .sc-metric{font-size:clamp(33px,3.6vw,54px)}.sc-extra{font-size:18px;text-align:center;color:#d9e9fa;min-height:22px;overflow-wrap:anywhere}',
    '.sc-bottom .sc-card{justify-content:space-between}.sc-bottom h2{font-size:28px}.sc-temps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin:0}',
    '.sc-temps>div{padding:0 9px;text-align:center}.sc-temps>div+div{border-left:1px solid var(--sp-rim,#a7c5f25b)}',
    '.sc-temps dt{min-height:48px;display:flex;align-items:flex-end;justify-content:center;font-size:19px;line-height:1.1;color:#e4effd;margin:0 0 9px}',
    '.sc-temps dd{font-size:45px;line-height:1.22;font-weight:700;white-space:nowrap;margin:0;letter-spacing:-.6px}.sc-health{text-align:center}',
    '.sc-health b{display:block;font-size:41px;line-height:1.12}.sc-health p{font-size:18px;line-height:1.24;color:#d5e5f7;margin:9px 0 0}.sc-health b[data-level=warn]{color:#ffda98}.sc-health b[data-level=bad]{color:#ffb2ab}',
    '@media(max-width:1300px){.sc-ram .sc-metric{font-size:37px}.sc-card h2{font-size:21px;gap:10px}.sc-temps dd{font-size:38px}.sc-head{gap:10px}}'
  ].join("");

  function resource(icon,title,id){
    return '<section class="sc-card sc-'+id+'"><h2>'+(icon||I.cpu)+title+'</h2><b class="sc-metric" data-sc="'+id+'">—</b><p class="sc-extra" data-sc="'+id+'-detail"></p></section>';
  }
  function temp(label,id){
    return '<div><dt>'+label+'</dt><dd data-sc="'+id+'">—</dd></div>';
  }
  function render(){
    return '<style>'+CSS+'</style><main class="sc-page" aria-label="Mi PC Windows">'+
      '<header class="sc-head"><div class="sc-heading">'+I.cpu+'<h1>Mi PC Windows</h1></div><div class="sc-actions"><button class="js-open-settings" type="button">Ajustes</button></div></header>'+
      '<div class="sc-state" role="status"><strong data-sc="state">Sin conexión al PC</strong><p class="sc-detail" data-sc="status-detail">Esperando lecturas del agente Windows.</p></div>'+
      '<div class="sc-body"><div class="sc-top">'+resource(I.cpu,"Procesador","cpu")+resource(I.display||I.process,"Tarjeta gráfica","gpu")+resource(I.memory,"Memoria RAM","ram")+resource(I.disk,"Unidad del sistema","disk")+'</div>'+
      '<div class="sc-bottom"><section class="sc-card"><h2>'+I.therm+'Temperaturas</h2><dl class="sc-temps">'+temp("CPU del PC","cpu-temp")+temp("GPU del PC","gpu-temp")+temp("Batería del celular","phone-temp")+'</dl></section>'+
      '<section class="sc-card"><h2>'+I.disk+'Salud del disco</h2><div class="sc-health"><b data-sc="health">Sin lectura</b><p data-sc="health-detail">Disponible si Windows reporta el estado.</p></div></section></div></div></main>';
  }
  function field(el,id){return el.querySelector('[data-sc="'+id+'"]');}
  function set(el,id,value){field(el,id).textContent=value===undefined||value===null?"—":value;}
  function n(v,places){return typeof v==="number"&&isFinite(v)?v.toFixed(places).replace(".",","):null;}
  function unit(v,u,places){var s=n(v,places);return s===null?null:s+" "+u;}
  function update(el,d,res){
    d=d||{};res=res||{};
    var metrics=d.metrics, live=d.state==="live"&&!res.stale&&!res.offline&&metrics;
    var offline=res.offline, expired=d.state==="stale"||res.stale;
    var flag=field(el,"state");flag.setAttribute("data-sc-status",live?"live":"waiting");
    flag.textContent=live?"PC conectado":offline?"Servidor no responde":expired?"Sin datos recientes":"Sin conexión al PC";
    set(el,"status-detail",live&&res.updatedAt?"Última lectura "+ui.ago(res.updatedAt):
      offline?"No se pueden actualizar las lecturas del PC.":expired?"El agente dejó de enviar datos.":"Esperando la primera lectura del agente Windows.");
    var m=live?metrics:{};
    set(el,"cpu",unit(m.cpu_pct,"%",0));set(el,"cpu-detail","Uso de CPU");
    set(el,"gpu",unit(m.gpu_pct,"%",0));set(el,"gpu-detail",m.gpu_name||"Uso de la tarjeta gráfica");
    var a=n(m.ram_used_gib,1),b=n(m.ram_total_gib,0);
    set(el,"ram",a!==null&&b!==null?a+" / "+b+" GB":null);set(el,"ram-detail","Memoria en uso");
    set(el,"disk",unit(m.disk_pct,"%",0));set(el,"disk-detail",m.drive?m.drive+" · Espacio ocupado":"Espacio ocupado");
    set(el,"cpu-temp",unit(m.cpu_c,"°C",0));set(el,"gpu-temp",unit(m.gpu_c,"°C",0));
    var disk={healthy:["Saludable",""],warning:["Requiere revisión","warn"],unhealthy:["Con problemas","bad"]};
    var status=Object.prototype.hasOwnProperty.call(disk,m.disk_health)?disk[m.disk_health]:null;
    field(el,"health").setAttribute("data-level",status?status[1]:"");
    set(el,"health",status?status[0]:"Sin lectura");
    set(el,"health-detail",status?"Estado reportado por Windows.":live?"Windows no reportó salud para esta unidad.":"Disponible si Windows reporta el estado.");
  }
  function refreshDevice(el,battery){
    var t=battery&&battery.temp;
    set(el,"phone-temp",typeof t==="number"&&t>0&&t<=100?unit(t,"°C",0):null);
  }
  SP.registerScreen({id:"systemcheck",name:"Mi PC Windows",accent:"#8be7fc",endpoint:"pc",refreshMs:10000,render:render,update:update,refreshDevice:refreshDevice});
})(window.SP = window.SP || {});
