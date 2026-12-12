(function(){
 "use strict";
 var bridge=window.LightSpotify;
 var $=function(id){return document.getElementById(id)};
 function txt(id,v){$(id).textContent=v;}
 function show(){
  var x={};try{x=JSON.parse(bridge.state());}catch(e){}
  var on=x.phase==="connected", pending=x.phase==="connecting";
  txt("link-state",on?"Conectado":pending?"Conectando…":"Sin conectar");
  txt("playing-state",x.track?(x.paused?"EN PAUSA":"SONANDO AHORA"):"EN SPOTIFY");
  txt("track",x.track||"Sin canción");
  txt("artist",x.artist||(on?"Elige una canción en Spotify.":"Conecta Spotify para ver qué está sonando."));
  txt("notice",x.notice||(on?"Los controles actúan sobre Spotify.":"Abre Spotify e inicia sesión antes de conectar."));
  txt("toggle",x.paused?"Reproducir":"Pausar");
  $("toggle").disabled=!on||!x.track;
  $("previous").disabled=!on||!x.prev;
  $("next").disabled=!on||!x.next;
  $("open-track").disabled=!x.track;
  $("config").hidden=on; $("dev").hidden=on;
  txt("fingerprint",x.fingerprint||"No disponible");
  $("connect").disabled=pending;
  $("disconnect").hidden=!on;
  if(x.client&&!$("client").value)$("client").value=x.client;
 }
 window.lightSpotifyStateChanged=show;
 $("back").onclick=function(){if(bridge)bridge.close();};
 $("app").onclick=function(){if(bridge)bridge.open(false);};
 $("open-track").onclick=function(){if(bridge)bridge.open(true);};
 $("previous").onclick=function(){if(bridge)bridge.command("previous");};
 $("next").onclick=function(){if(bridge)bridge.command("next");};
 $("toggle").onclick=function(){if(bridge)bridge.command("toggle");};
 $("disconnect").onclick=function(){if(bridge)bridge.disconnect();};
 $("config").onsubmit=function(e){
  e.preventDefault();
  var c=$("client").value.trim();
  if(!/^[a-f0-9]{32}$/i.test(c)){txt("notice","Pega el Client ID de 32 caracteres, no el Client Secret.");return;}
  if(bridge)bridge.connect(c);
 };
 show();
})();
