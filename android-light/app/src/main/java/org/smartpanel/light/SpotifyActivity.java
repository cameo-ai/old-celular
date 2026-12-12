package org.smartpanel.light;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import com.spotify.android.appremote.api.ConnectionParams;
import com.spotify.android.appremote.api.Connector;
import com.spotify.android.appremote.api.SpotifyAppRemote;
import com.spotify.protocol.client.CallResult;
import com.spotify.protocol.client.Subscription;
import com.spotify.protocol.types.PlayerState;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.Collections;

public final class SpotifyActivity extends Activity {
    private static final String HOST="appassets.androidplatform.net";
    static final String REDIRECT="smartpanel-light://spotify/callback";
    private final Handler ui=new Handler(Looper.getMainLooper());
    private WebView web;
    private SharedPreferences prefs;
    private SpotifyAppRemote remote;
    private Subscription<PlayerState> subscription;
    private PlayerState last;
    private boolean pending, visible, wanted, authorized;
    private int generation;
    private String phase="idle", message="";
    private volatile String snapshot="{}";
    private String fingerprint="";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs=getSharedPreferences("light-spotify", MODE_PRIVATE);
        fingerprint=readFingerprint();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_SECURE);
        web=new WebView(this);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowContentAccess(false);
        s.setAllowFileAccess(false);
        s.setBlockNetworkLoads(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new Bridge(),"LightSpotify");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r){return true;}
            @Override public boolean shouldOverrideUrlLoading(WebView w,String url){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
                return "GET".equals(r.getMethod())?load(r.getUrl()):missing();
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w,String url){return load(Uri.parse(url));}
        });
        setContentView(web);
        publish();
        web.loadUrl("https://"+HOST+"/spotify/index.html");
    }
    private WebResourceResponse load(Uri uri) {
        if(!"https".equals(uri.getScheme())||!HOST.equals(uri.getHost())||uri.getPort()!=-1)return missing();
        String path=uri.getEncodedPath(), mime;
        if("/spotify/index.html".equals(path))mime="text/html";
        else if("/spotify/music.css".equals(path))mime="text/css";
        else if("/spotify/music.js".equals(path))mime="application/javascript";
        else return missing();
        try{
            InputStream in=getAssets().open(path.substring(1));
            return new WebResourceResponse(mime,"UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),in);
        }catch(Exception e){return missing();}
    }
    private static WebResourceResponse missing(){
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    @Override protected void onStart(){
        super.onStart();visible=true;
        if(wanted&&authorized&&!pending&&remote==null)connect(prefs.getString("client",""),false);
    }
    @Override protected void onStop(){
        visible=false;
        if(!pending){generation++;drop();publish();}
        super.onStop();
    }
    @Override protected void onDestroy(){
        wanted=false;generation++;pending=false;
        ui.removeCallbacksAndMessages(null);
        drop();
        if(web!=null){web.removeJavascriptInterface("LightSpotify");web.destroy();web=null;}
        super.onDestroy();
    }
    private void drop(){
        if(subscription!=null)subscription.cancel();subscription=null;
        if(remote!=null)SpotifyAppRemote.disconnect(remote);remote=null;
        last=null;phase="idle";
    }
    @SuppressWarnings("deprecation")
    private String readFingerprint(){
        try{
            android.content.pm.Signature[] signatures=getPackageManager().getPackageInfo(getPackageName(),android.content.pm.PackageManager.GET_SIGNATURES).signatures;
            if(signatures==null||signatures.length!=1)return "";
            byte[] digest=java.security.MessageDigest.getInstance("SHA-1").digest(signatures[0].toByteArray());
            StringBuilder out=new StringBuilder();
            for(byte x:digest){if(out.length()>0)out.append(':');out.append(String.format(java.util.Locale.ROOT,"%02X",x&255));}
            return out.toString();
        }catch(Exception ignored){return "";}
    }
    private void publish(){
        try{
            JSONObject s=new JSONObject().put("phase",phase).put("notice",message).put("client",prefs.getString("client","")).put("fingerprint",fingerprint);
            if(last!=null&&last.track!=null){
                s.put("track",last.track.name).put("artist",last.track.artist!=null?last.track.artist.name:"");
                s.put("paused",last.isPaused);
                s.put("prev",last.playbackRestrictions!=null&&last.playbackRestrictions.canSkipPrev);
                s.put("next",last.playbackRestrictions!=null&&last.playbackRestrictions.canSkipNext);
            }
            snapshot=s.toString();
        }catch(Exception ignored){snapshot="{}";}
        if(web!=null)web.evaluateJavascript("if(window.lightSpotifyStateChanged)window.lightSpotifyStateChanged()",null);
    }
    private void fail(int ticket,String error){
        if(ticket!=generation)return;
        ++generation; pending=false; wanted=false; authorized=false; drop();message=error;publish();
    }
    private void connect(String client,boolean interactive){
        if(!client.matches("[a-fA-F0-9]{32}")||pending)return;
        if(!SpotifyAppRemote.isSpotifyInstalled(this)){
            message="Instala la app de Spotify en este teléfono e inicia sesión.";publish();return;
        }
        drop();prefs.edit().putString("client",client).apply();
        int ticket=++generation;
        phase="connecting";message="Confirma la conexión en Spotify si te lo pide.";
        pending=true;wanted=true;publish();
        ConnectionParams params=new ConnectionParams.Builder(client).setRedirectUri(REDIRECT).showAuthView(interactive).build();
        ui.postDelayed(()->{if(pending)fail(ticket,"No hubo respuesta. Abre Spotify y vuelve a conectar.");},60000);
        try{
            SpotifyAppRemote.connect(this,params,new Connector.ConnectionListener(){
                @Override public void onConnected(SpotifyAppRemote app){
                    ui.post(()->{
                        if(ticket!=generation||!wanted||isFinishing()||isDestroyed()){SpotifyAppRemote.disconnect(app);return;}
                        pending=false;authorized=true;
                        if(!visible){SpotifyAppRemote.disconnect(app);phase="idle";return;}
                        remote=app;phase="connected";message="";publish();
                        subscription=app.getPlayerApi().subscribeToPlayerState();
                        subscription.setEventCallback(state->ui.post(()->{if(ticket==generation&&remote==app){last=state;message="";publish();}}));
                        subscription.setErrorCallback(e->ui.post(()->fail(ticket,"Se perdió la conexión con Spotify.")));
                    });
                }
                @Override public void onFailure(Throwable error){
                    ui.post(()->fail(ticket,"Spotify no autorizó la conexión. Revisa la sesión, el Client ID y los datos de Android en Spotify."));
                }
            });
        }catch(RuntimeException e){fail(ticket,"No se pudo conectar. Abre Spotify e inténtalo de nuevo.");}
    }
    private void command(String value){
        if(remote==null||!remote.isConnected()||last==null||last.track==null)return;
        CallResult<?> result=null;
        if("toggle".equals(value))result=last.isPaused?remote.getPlayerApi().resume():remote.getPlayerApi().pause();
        else if("next".equals(value)&&last.playbackRestrictions!=null&&last.playbackRestrictions.canSkipNext)result=remote.getPlayerApi().skipNext();
        else if("previous".equals(value)&&last.playbackRestrictions!=null&&last.playbackRestrictions.canSkipPrev)result=remote.getPlayerApi().skipPrevious();
        final int ticket=generation;
        if(result!=null)result.setErrorCallback(e->ui.post(()->{if(ticket==generation){message="Spotify no permitió ese control.";publish();}}));
    }
    private void open(boolean track){
        Uri uri=null;
        if(track&&last!=null&&last.track!=null&&last.track.uri!=null&&last.track.uri.matches("spotify:(track|episode):[0-9A-Za-z]{22}"))uri=Uri.parse(last.track.uri);
        Intent i=uri!=null?new Intent(Intent.ACTION_VIEW,uri).setPackage("com.spotify.music"):getPackageManager().getLaunchIntentForPackage("com.spotify.music");
        try{
            if(i==null)throw new ActivityNotFoundException();
            startActivity(i);
        }catch(ActivityNotFoundException e){message="No se encontró la app Spotify en este teléfono.";publish();}
    }
    private final class Bridge{
        @JavascriptInterface public String state(){return snapshot;}
        @JavascriptInterface public void close(){runOnUiThread(SpotifyActivity.this::finish);}
        @JavascriptInterface public void open(boolean track){runOnUiThread(()->SpotifyActivity.this.open(track));}
        @JavascriptInterface public void connect(String c){if(c!=null&&c.matches("[a-fA-F0-9]{32}"))runOnUiThread(()->SpotifyActivity.this.connect(c,true));}
        @JavascriptInterface public void command(String c){runOnUiThread(()->SpotifyActivity.this.command(c));}
        @JavascriptInterface public void disconnect(){runOnUiThread(()->{wanted=false; authorized=false; pending=false; generation++;drop();message="";publish();});}
    }
}
