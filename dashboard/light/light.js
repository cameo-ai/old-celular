(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const dFmt = new Intl.DateTimeFormat("es-CL",{weekday:"long",day:"numeric",month:"long"});
  const mFmt = new Intl.DateTimeFormat("es-CL",{month:"long",year:"numeric"});
  const tFmt = new Intl.DateTimeFormat("es-CL",{hour:"2-digit",minute:"2-digit",hour12:false});
  const pad = x => ("0"+x).slice(-2);
  const key = d => d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
  const same = (a,b) => key(a)===key(b);
  function text(id,value){$(id).textContent=value;}
  function node(tag,value,parent){const e=document.createElement(tag);e.textContent=value;if(parent)parent.appendChild(e);return e;}
  function stored(k){try{return localStorage.getItem(k)||"";}catch(e){return "";}}
  function nativeToken(){try{return window.SmartPanelNative && window.SmartPanelNative.getToken() || "";}catch(e){return "";}}
  const dbKey="sp.tools.v1";
  function readEvents(){const raw=stored(dbKey);try{const parsed=JSON.parse(raw);if(parsed && Array.isArray(parsed.items))return parsed;}catch(e){}return {items:[]};}
  let today=new Date(), chosen=new Date(today), month=new Date(today.getFullYear(),today.getMonth(),1);
  let snapshot=null, calendarAuth=0, sessionCode="", locked=false, localFingerprint=stored(dbKey);
  let active="calendar";
  function code(){return sessionCode || nativeToken() || stored("sp.token");}
  async function request(path, token, signal){
    if(!token)throw Object.assign(new Error("Sin código"),{status:401});
    const r=await fetch(path,{headers:{Authorization:"Bearer "+token},cache:"no-store",credentials:"same-origin",mode:"same-origin",redirect:"error",signal});
    if(!r.ok)throw Object.assign(new Error("No disponible"),{status:r.status});
    return r;
  }
  function itemsOfDay(date,local){
    const iso=key(date);
    const source=local.filter(x=>x && (x.kind==="Calendario"||x.kind==="Recordatorio") &&
      typeof x.when==="number" && Number.isFinite(x.when) && typeof x.label==="string" && key(new Date(x.when))===iso);
    const rows=source.map(x=>({title:x.label,at:tFmt.format(new Date(x.when)),order:x.when,provider:x.kind==="Recordatorio"?"Recordatorio":""}));
    const other=snapshot && snapshot.days && snapshot.days[iso];
    if(Array.isArray(other)) other.filter(x=>x && typeof x.title==="string").forEach(x=>{
      const t=new Date(date.getFullYear(),date.getMonth(),date.getDate());
      const at=typeof x.at==="string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x.at) ? x.at : "";
      if(at)t.setHours(+at.slice(0,2),+at.slice(3));
      rows.push({title:x.title,at:at||"Todo el día",order:t.getTime(),provider:"Google Calendar",allDay:!at});
    });
    return rows.sort((x,y)=>x.order-y.order);
  }
  function render(focus){
    const original=readEvents().items;
    text("month-name",mFmt.format(month));text("day-name",dFmt.format(chosen));
    const target=$("days");target.textContent="";
    const offset=(month.getDay()+6)%7, count=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
    const total=Math.ceil((offset+count)/7)*7;
    for(let i=0;i<total;i++){
      const n=i-offset+1;
      if(n<1||n>count){const blank=node("span","",target);blank.className="day blank";continue;}
      const date=new Date(month.getFullYear(),month.getMonth(),n), events=itemsOfDay(date,original);
      const button=node("button",String(n),target);button.type="button";button.className="day"+(events.length?" has":"");
      button.setAttribute("aria-label",dFmt.format(date)+(events.length?", con eventos":""));button.setAttribute("aria-pressed",String(same(date,chosen)));
      if(same(date,today))button.setAttribute("aria-current","date");
      button.onclick=()=>{chosen=date;render(true);};
      if(focus && same(date,chosen))button.focus();
    }
    const list=$("event-list"), entries=itemsOfDay(chosen,original);list.textContent="";
    for(const e of entries){const row=node("li","",list);row.className="event";node("time",e.at,row);const label=node("div","",row);node("strong",e.title,label);if(e.provider)node("em",e.provider,label);}
    $("event-empty").hidden=entries.length!==0;
    $("snapshot").hidden=!snapshot;
    if(snapshot)text("snapshot",key(chosen)>=snapshot.from&&key(chosen)<snapshot.until?"Google Calendar · copia del "+snapshot.captured.split("-").reverse().join("/"):"Este día está fuera de la copia de Google Calendar.");
    const upcoming=[];
    const after=Date.now();
    for(const e of original){
      if(e && !e.done && !e.disabled && (e.kind==="Calendario"||e.kind==="Recordatorio") && typeof e.when==="number" && Number.isFinite(e.when) && e.when>=after && typeof e.label==="string"){
        const dt=new Date(e.when);
        if(!same(dt,chosen))upcoming.push({title:e.label,order:e.when,at:tFmt.format(dt),date:dt});
      }
    }
    if(snapshot) for(const iso of Object.keys(snapshot.days)){
      const parts=iso.split("-").map(Number), dt=new Date(parts[0],parts[1]-1,parts[2]);
      if(!same(dt,chosen))for(const e of itemsOfDay(dt,[])) if(e.order>=after || (e.allDay && same(dt,today)))upcoming.push(Object.assign(e,{date:dt}));
    }
    $("upcoming").hidden=!upcoming.length;
    const upList=$("up-list");upList.textContent="";
    upcoming.sort((a,b)=>a.order-b.order).slice(0,3).forEach(up=>{
      const btn=node("button","",upList);btn.className="jump";btn.type="button";
      node("strong",up.title,btn);node("small",dFmt.format(up.date)+" · "+up.at,btn);
      btn.onclick=()=>{chosen=up.date;month=new Date(chosen.getFullYear(),chosen.getMonth(),1);render(true);};
    });
  }
  function changeMonth(i){month=new Date(month.getFullYear(),month.getMonth()+i,1);chosen=new Date(month);render();}
  $("back").onclick=()=>changeMonth(-1);$("forward").onclick=()=>changeMonth(1);
  $("today").onclick=()=>{today=new Date();chosen=today;month=new Date(today.getFullYear(),today.getMonth(),1);render(true);};
  function form(show){$("event-form").hidden=!show;$("add").setAttribute("aria-expanded",String(show));if(show){$("cal-status").hidden=true;$("event-title").focus();}}
  $("add").onclick=()=>form($("event-form").hidden);
  $("cancel").onclick=()=>{form(false);$("add").focus();};
  $("event-form").onsubmit=e=>{
    e.preventDefault();
    const title=$("event-title").value.trim(), at=$("event-time").value;
    if(!title || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(at))return;
    const eventDate=new Date(chosen);eventDate.setHours(+at.slice(0,2),+at.slice(3),0,0);
    const all=readEvents();
    all.items.push({id:String(Date.now())+Math.random(),kind:"Calendario",label:title,when:eventDate.getTime(),repeat:false,done:false});
    try{
      localStorage.setItem(dbKey,JSON.stringify(all));localFingerprint=stored(dbKey);
      $("event-form").reset();form(false);render();$("add").focus();text("cal-status","Evento guardado en este dispositivo.");
    }catch(e){text("cal-status","No se pudo guardar el evento.");}
    $("cal-status").hidden=false;
  };
  async function refreshCalendar(){
    const t=code();if(!t)return;
    const serial=++calendarAuth;
    try{
      const r=await request("/api/agenda/google",t), d=await r.json();
      if(calendarAuth!==serial)return;
      snapshot=d && d.configured && d.days && typeof d.captured==="string" ? d : null;
    }catch(e){if(calendarAuth!==serial)return;snapshot=null;}
    render();
  }
  window.addEventListener("storage",e=>{if(e.key===dbKey){localFingerprint=stored(dbKey);render();}});
  setInterval(()=>{
    const now=new Date(), raw=stored(dbKey);
    if(!same(now,today)||raw!==localFingerprint){
      if(same(today,chosen)&&!same(now,today)){chosen=now;month=new Date(now.getFullYear(),now.getMonth(),1);}
      today=now;localFingerprint=raw;render();
    }
  },20000);
  setInterval(()=>{if(active==="calendar"&&!document.hidden)refreshCalendar();},120000);
  let files=[], index=0, showing=-1, galleryToken="", objURL="", jobs=0, controller=null, playing=false, slide=null, expanded=false;
  const photo=$("picture");
  function expandedState(next){expanded=next;$("photos").classList.toggle("expanded",next);text("expand",next?"Volver":"Ampliar");$("expand").setAttribute("aria-pressed",String(next));}
  function release(){
    photo.hidden=true;photo.removeAttribute("src");if(objURL)URL.revokeObjectURL(objURL);objURL="";showing=-1;
  }
  function controls(){
    $("previous").disabled=$("next").disabled=$("play").disabled=files.length<2;
    $("expand").disabled=showing<0&&!expanded;
    $("lock").hidden=!galleryToken&&!files.length;
  }
  function note(title,help){text("photo-title",title);text("photo-help",help);$("photo-empty").hidden=false;}
  function stop(){
    playing=false;if(slide)clearTimeout(slide);slide=null;text("play","Reproducir");
  }
  function interrupt(){
    ++jobs;if(controller)controller.abort();controller=null;
  }
  function forget(){
    stop();interrupt();files=[];galleryToken="";release();expandedState(false);controls();text("photo-count","—");
  }
  function askCode(fail){
    forget();$("unlock-form").hidden=false;
    note("Álbum protegido",fail?"El código no fue aceptado.":"Usa el código de acceso de SmartPanel.");
  }
  function queue(){
    if(slide)clearTimeout(slide);slide=null;
    if(playing&&!document.hidden&&files.length>1&&active==="photos")slide=setTimeout(()=>show(index+1),9000);
  }
  function acceptedName(n){return typeof n==="string" && n.length<256 && !/[\\/\u0000-\u001f]/.test(n) && /\.(jpe?g|png|webp|gif)$/i.test(n);}
  async function refreshPhotos(explicit){
    if(active!=="photos")return;
    const t=explicit || galleryToken || (!locked&&code());
    if(!t){askCode(false);return;}
    stop();interrupt();const id=jobs;
    controller=new AbortController();
    $("unlock-form").hidden=true;
    if(showing<0)note("Abriendo el álbum","");text("photo-count","Cargando…");
    try{
      const r=await request("/photos-list",t,controller.signal), d=await r.json();
      if(id!==jobs)return;
      if(!Array.isArray(d.photos))throw new Error("Lista inválida");
      galleryToken=t;locked=false;
      if(explicit){sessionCode=t;refreshCalendar();}
      files=d.photos.filter(acceptedName).slice(0,2000);
      if(files.length){show(0);return;}
      release();controls();note("Todavía no hay fotos","El álbum se llena con fotos de la Orange Pi.");text("photo-count","0 fotos");
    }catch(e){
      if(id!==jobs)return;
      if(e.status===401||e.status===403){locked=true;askCode(true);}
      else{forget();note("No se pudo abrir el álbum","Prueba con Actualizar.");}
    }
  }
  async function show(n){
    if(!files.length||active!=="photos")return;
    interrupt();const id=jobs;controller=new AbortController();
    const signal=controller.signal;
    index=(n+files.length)%files.length;
    try{
      const r=await request("/photo/"+encodeURIComponent(files[index]),galleryToken,signal);
      const blob=await r.blob();
      if(id!==jobs)return;
      if(!/^image\/(jpeg|png|webp|gif)$/i.test(blob.type))throw new Error("No es una imagen admitida");
      const url=URL.createObjectURL(blob);
      const test=new Image();
      try{await new Promise((ok,err)=>{
        if(signal.aborted){err(new Error("Cancelado"));return;}
        const cancel=()=>{test.src="";err(new Error("Cancelado"));};
        signal.addEventListener("abort",cancel,{once:true});
        test.onload=()=>{signal.removeEventListener("abort",cancel);ok();};
        test.onerror=()=>{signal.removeEventListener("abort",cancel);err(new Error("No se pudo mostrar"));};
        test.src=url;
      });}catch(e){URL.revokeObjectURL(url);throw e;}
      if(id!==jobs){URL.revokeObjectURL(url);return;}
      release();objURL=url;photo.src=url;photo.alt="Fotografía "+(index+1)+" de "+files.length;photo.hidden=false;showing=index;
      $("photo-empty").hidden=true;text("photo-count",(index+1)+" de "+files.length);controls();queue();
    }catch(e){
      if(id!==jobs)return;
      if(e.status===401||e.status===403){locked=true;askCode(true);}
      else{if(showing<0)note("No se pudo mostrar esta foto","Prueba con la siguiente.");text("photo-count","Error de imagen");controls();queue();}
    }
  }
  $("unlock-form").onsubmit=e=>{e.preventDefault();const value=$("code").value.trim();$("code").value="";if(value)refreshPhotos(value);};
  $("reload").onclick=()=>refreshPhotos();
  $("lock").onclick=()=>{sessionCode="";locked=true;askCode(false);$("code").focus();};
  $("previous").onclick=()=>show(index-1);$("next").onclick=()=>show(index+1);
  $("play").onclick=()=>{if(playing){stop();return;}playing=true;text("play","Pausar");queue();};
  $("expand").onclick=()=>expandedState(!expanded);
  document.addEventListener("keydown",e=>{
    if(active!=="photos"||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
    if(e.key==="Escape"&&expanded){expandedState(false);return;}
    if(e.key==="ArrowLeft"&&files.length>1){e.preventDefault();show(index-1);}
    if(e.key==="ArrowRight"&&files.length>1){e.preventDefault();show(index+1);}
  });
  document.addEventListener("visibilitychange",queue);
  window.addEventListener("pagehide",forget);
  const tabs=document.querySelectorAll("[data-screen]");
  Array.prototype.forEach.call(tabs,btn=>{btn.onclick=()=>{
    const next=btn.getAttribute("data-screen");if(next===active)return;
    active=next;Array.prototype.forEach.call(tabs,b=>b.setAttribute("aria-pressed",String(b===btn)));
    $("calendar").hidden=next!=="calendar";$("photos").hidden=next!=="photos";
    if(next==="photos")refreshPhotos();
    else{forget();render();refreshCalendar();}
  };});
  render();refreshCalendar();
})();
