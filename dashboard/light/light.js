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
    if(window.SmartPanelLightNative)return;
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
  const native=window.SmartPanelLightNative;
  let files=[], index=0, rawURL="", playing=false, expanded=false, timer=null, current=0, folder="", handle=null;
  const picture=$("picture");
  function note(title,hint){text("photo-title",title);text("photo-help",hint);$("photo-empty").hidden=false;}
  function clearPhoto(){current++;picture.onerror=picture.onload=null;picture.hidden=true;picture.removeAttribute("src");if(rawURL)URL.revokeObjectURL(rawURL);rawURL="";}
  function controls(){
    $("previous").disabled=$("next").disabled=$("play").disabled=files.length<2;
    $("expand").disabled=!files.length&&!expanded;
    $("lock").hidden=!folder;
    $("reload").hidden=!(folder&&(native||handle));
    $("folder-name").hidden=!folder;text("folder-name",folder);
    text("choose",folder?"Cambiar carpeta":"Elegir carpeta");
  }
  function pause(){playing=false;clearTimeout(timer);timer=null;text("play","Reproducir");}
  function schedule(){
    clearTimeout(timer);timer=null;
    if(playing&&!document.hidden&&active==="photos"&&files.length>1)timer=setTimeout(()=>show(index+1),9000);
  }
  function show(n){
    if(!files.length||active!=="photos")return;
    clearPhoto();const id=current;
    index=(n+files.length)%files.length;
    const entry=files[index];
    picture.onload=()=>{if(id!==current)return;picture.hidden=false;$("photo-empty").hidden=true;text("photo-count",(index+1)+" de "+files.length);schedule();};
    picture.onerror=()=>{if(id!==current)return;note("No se pudo mostrar la foto","Puedes pasar a la siguiente.");text("photo-count","Error de imagen");schedule();};
    if(entry.file){rawURL=URL.createObjectURL(entry.file);picture.src=rawURL;}
    else picture.src="/local-photo/"+entry.id;
    picture.alt="Fotografía "+(index+1)+" de "+files.length;
  }
  function supported(n){return typeof n==="string"&&/\.(jpe?g|png|webp|gif)$/i.test(n);}
  function setFolder(label,entries){
    pause();clearPhoto();folder=label||"";files=entries.filter(e=>e&&supported(e.name)).slice(0,2000).sort((a,b)=>a.name.localeCompare(b.name,"es",{numeric:true}));index=0;
    controls();
    if(files.length){text("photo-count","Cargando…");show(0);}
    else if(folder){note("La carpeta no tiene fotos compatibles","Formatos: JPG, PNG, WebP y GIF.");text("photo-count","0 fotos");}
    else{note("Elige una carpeta","Solo se muestran fotos de esa carpeta.");text("photo-count","—");}
  }
  function nativeRefresh(){
    if(!native||active!=="photos")return;
    try{
      const d=JSON.parse(native.list());
      if(d.error){setFolder("",[]);note("No se pudo leer la carpeta",d.error);return;}
      setFolder(d.folder,(d.files||[]).filter(e=>/^[a-f0-9]{32}$/.test(e.id)));
    }catch(e){setFolder("",[]);note("Carpeta no disponible","Vuelve a elegirla en el teléfono.");}
  }
  // El puente solo existe en la aplicación Android, nunca en el panel del servidor.
  window.smartPanelLightFolderChanged=function(){nativeRefresh();};
  async function browserList(){
    if(!handle||active!=="photos")return;
    const h=handle, out=[];
    try{
      for await(const entry of h.values()){
        if(entry.kind==="file"&&supported(entry.name)){
          try{out.push({name:entry.name,file:await entry.getFile()});}catch(e){}
        }
        if(out.length>=2000)break;
      }
      if(h===handle)setFolder(h.name,out);
    }catch(e){if(h===handle){handle=null;setFolder("",[]);note("Carpeta no disponible","Vuelve a elegirla.");}}
  }
  $("choose").onclick=async()=>{
    if(native){native.choose();return;}
    if(typeof window.showDirectoryPicker==="function") {
      try{
        const h=await window.showDirectoryPicker({id:"smartpanel-light-photos",mode:"read"});
        handle=h;await browserList();return;
      }catch(e){if(e&&e.name==="AbortError")return;}
    }
    const picker=$("folder-input");
    if(!("webkitdirectory" in picker)){note("Este navegador no puede elegir carpetas","Usa SmartPanel Light para Android.");return;}
    picker.click();
  };
  $("folder-input").onchange=function(){
    const selected=Array.prototype.slice.call(this.files||[]);
    this.value="";
    if(!selected.length)return;
    if(!selected[0].webkitRelativePath){note("Este navegador no entregó una carpeta","Usa SmartPanel Light para Android.");return;}
    handle=null;
    const base=selected[0].webkitRelativePath.split("/")[0];
    setFolder(base,selected.filter(f=>f.webkitRelativePath.split("/").length===2).map(f=>({name:f.name,file:f})));
  };
  $("reload").onclick=()=>{if(native)nativeRefresh();else browserList();};
  $("lock").onclick=()=>{
    if(native)native.forget();
    handle=null;setFolder("",[]);
    if(expanded)$("expand").click();
  };
  $("previous").onclick=()=>show(index-1);$("next").onclick=()=>show(index+1);
  $("play").onclick=()=>{if(playing){pause();return;}playing=true;text("play","Pausar");schedule();};
  $("expand").onclick=()=>{
    expanded=!expanded;$("photos").classList.toggle("expanded",expanded);text("expand",expanded?"Volver":"Ampliar");$("expand").setAttribute("aria-pressed",String(expanded));controls();
  };
  document.addEventListener("keydown",e=>{
    if(active!=="photos"||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
    if(e.key==="Escape"&&expanded)$("expand").click();
    if(e.key==="ArrowLeft"&&files.length>1){e.preventDefault();show(index-1);}
    if(e.key==="ArrowRight"&&files.length>1){e.preventDefault();show(index+1);}
  });
  document.addEventListener("visibilitychange",schedule);
  window.addEventListener("pagehide",()=>{pause();clearPhoto();});
  const tabs=document.querySelectorAll("[data-screen]");
  Array.prototype.forEach.call(tabs,btn=>{btn.onclick=()=>{
    const next=btn.getAttribute("data-screen");if(next===active)return;
    if(expanded)$("expand").click();
    active=next;Array.prototype.forEach.call(tabs,b=>b.setAttribute("aria-pressed",String(b===btn)));
    $("calendar").hidden=next!=="calendar";$("photos").hidden=next!=="photos";
    if(next==="photos"){if(native)nativeRefresh();else if(files.length)show(index);}
    else{pause();clearPhoto();render();refreshCalendar();}
  };});
  render();controls();refreshCalendar();
})();
