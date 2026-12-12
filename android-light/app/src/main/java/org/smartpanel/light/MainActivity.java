package org.smartpanel.light;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.UriPermission;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.DocumentsContract;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

public final class MainActivity extends Activity {
    private static final int PICK = 501;
    private static final String HOST = "appassets.androidplatform.net";
    private static final String ENTRY = "https://" + HOST + "/light/index.html";
    private static final String TREE = "photo-folder";
    private final Object lock = new Object();
    private final Map<String, Photo> photos = new HashMap<>();
    private SharedPreferences prefs;
    private WebView web;
    private boolean picking;
    private String notice = "";

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        prefs = getSharedPreferences("smartpanel-light", MODE_PRIVATE);
        picking = saved != null && saved.getBoolean("picking");
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_SECURE);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new LocalFolder(), "SmartPanelLightNative");
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                if (!ENTRY.equals(url))return;
                view.evaluateJavascript("(function(){var n=document.querySelector('nav');if(!n||document.getElementById('open-spotify-light'))return;var b=document.createElement('button');b.id='open-spotify-light';b.type='button';b.textContent='Spotify';b.onclick=function(){SmartPanelLightNative.openSpotify();};n.appendChild(b);})()",null);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return true; }
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) { return true; }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (!"GET".equals(request.getMethod())) return missing();
                return local(request.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, String url) { return local(Uri.parse(url)); }
        });
        setContentView(web);
        web.loadUrl(ENTRY);
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        out.putBoolean("picking",picking);
        super.onSaveInstanceState(out);
    }

    private WebResourceResponse local(Uri uri) {
        if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getHost()) || uri.getPort() != -1) return missing();
        String path = uri.getEncodedPath();
        try {
            if ("/light/index.html".equals(path)) return response("text/html","UTF-8",getAssets().open("light/index.html"));
            if ("/light/light.js".equals(path)) return response("application/javascript","UTF-8",getAssets().open("light/light.js"));
            if ("/light/light.css".equals(path)) return response("text/css","UTF-8",getAssets().open("light/light.css"));
            if (path != null && path.matches("/local-photo/[a-f0-9]{32}")) {
                final Photo p;
                synchronized (lock) { p=photos.get(path.substring("/local-photo/".length())); }
                if (p != null) {
                    InputStream in = getContentResolver().openInputStream(p.uri);
                    if (in != null) return response(p.mime,null,in);
                }
            }
        } catch (Exception ignored) { /* A revoked or removed document is not served. */ }
        return missing();
    }
    private static WebResourceResponse response(String mime,String encoding,InputStream in) {
        return new WebResourceResponse(mime, encoding, 200, "OK", Collections.singletonMap("Cache-Control","no-store"), in);
    }
    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(new byte[0]));
    }
    private void redraw() {
        if (web != null) web.evaluateJavascript("if(window.smartPanelLightFolderChanged)window.smartPanelLightFolderChanged()",null);
    }
    private boolean canRead(Uri value) {
        for (UriPermission p:getContentResolver().getPersistedUriPermissions())
            if (p.isReadPermission() && value.equals(p.getUri())) return true;
        return false;
    }
    private void revoke(String uri) {
        if (uri == null) return;
        try {getContentResolver().releasePersistableUriPermission(Uri.parse(uri),Intent.FLAG_GRANT_READ_URI_PERMISSION);}
        catch (SecurityException ignored) { }
    }
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent result) {
        super.onActivityResult(requestCode,resultCode,result);
        if (requestCode!=PICK) return;
        picking=false;
        if (resultCode!=RESULT_OK || result==null || result.getData()==null) return;
        Uri next=result.getData();
        // The panel reads only storage on the phone, never an account or cloud provider.
        if (!"content".equals(next.getScheme()) || !"com.android.externalstorage.documents".equals(next.getAuthority()) ||
                !DocumentsContract.isTreeUri(next) || DocumentsContract.getTreeDocumentId(next).endsWith(":")) {
            synchronized(lock){notice="Selecciona una carpeta del almacenamiento interno o de la tarjeta SD.";}
            redraw();return;
        }
        try {
            if ((result.getFlags() & Intent.FLAG_GRANT_READ_URI_PERMISSION)==0) throw new SecurityException();
            getContentResolver().takePersistableUriPermission(next,Intent.FLAG_GRANT_READ_URI_PERMISSION);
            String old=prefs.getString(TREE,null);
            synchronized(lock) {
                if (!prefs.edit().putString(TREE,next.toString()).commit()) {
                    if (!next.toString().equals(old)) revoke(next.toString());
                    throw new IllegalStateException("No se pudo guardar la carpeta");
                }
                photos.clear();
                notice="";
            }
            if (!next.toString().equals(old)) revoke(old);
        } catch (RuntimeException rejected) {
            synchronized(lock){notice="Android no concedió acceso de lectura a esa carpeta.";}
        }
        redraw();
    }
    private static String imageMime(String n) {
        if (n==null) return null;
        String s=n.toLowerCase(Locale.ROOT);
        if (s.endsWith(".jpg")||s.endsWith(".jpeg"))return "image/jpeg";
        if (s.endsWith(".png"))return "image/png";
        if (s.endsWith(".webp"))return "image/webp";
        if (s.endsWith(".gif"))return "image/gif";
        return null;
    }
    private static final class Photo {
        final Uri uri;final String mime;
        Photo(Uri uri,String mime){this.uri=uri;this.mime=mime;}
    }
    private final class LocalFolder {
        @JavascriptInterface public void openSpotify() {
            runOnUiThread(() -> startActivity(new Intent(MainActivity.this, SpotifyActivity.class)));
        }
        @JavascriptInterface public void choose() {
            runOnUiThread(() -> {
                if (picking) return;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
                i.putExtra(Intent.EXTRA_LOCAL_ONLY,true);
                picking=true;
                try {startActivityForResult(i,PICK);} catch (RuntimeException e) {
                    picking=false;
                    synchronized(lock){notice="Android no tiene disponible el selector de carpetas.";}
                    redraw();
                }
            });
        }
        @JavascriptInterface public void forget() {
            String old;
            synchronized(lock){old=prefs.getString(TREE,null);prefs.edit().remove(TREE).apply();photos.clear();notice="";}
            revoke(old);
        }
        @JavascriptInterface public String list() {
            synchronized(lock) {
                photos.clear();
                try {
                    JSONObject result=new JSONObject();
                    if (!notice.isEmpty()) {result.put("error",notice);notice="";return result.toString();}
                    String value=prefs.getString(TREE,null);
                    if (value==null) return "{\"files\":[]}";
                    Uri tree=Uri.parse(value);
                    if (!canRead(tree)) return "{\"error\":\"El acceso se revocó. Elige la carpeta de nuevo.\"}";
                    String id=DocumentsContract.getTreeDocumentId(tree);
                    if (id.endsWith(":"))return "{\"error\":\"Crea y elige una carpeta específica para las fotos.\"}";
                    Uri directory=DocumentsContract.buildDocumentUriUsingTree(tree,id);
                    Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(tree,id);
                    String folder="Carpeta seleccionada";
                    String[] nameOnly={DocumentsContract.Document.COLUMN_DISPLAY_NAME};
                    try (Cursor c=getContentResolver().query(directory,nameOnly,null,null,null)){
                        if(c!=null&&c.moveToFirst()&&c.getString(0)!=null)folder=c.getString(0);
                    }
                    JSONArray rows=new JSONArray();
                    String[] columns={DocumentsContract.Document.COLUMN_DOCUMENT_ID,DocumentsContract.Document.COLUMN_DISPLAY_NAME,DocumentsContract.Document.COLUMN_MIME_TYPE};
                    try (Cursor c=getContentResolver().query(children,columns,null,null,null)){
                        if(c==null)throw new IllegalStateException();
                        while(c.moveToNext()&&rows.length()<2000) {
                            String doc=c.getString(0),name=c.getString(1),type=c.getString(2);
                            String mime=imageMime(name);
                            if(doc==null||mime==null||type==null||(!mime.equalsIgnoreCase(type)&&!"application/octet-stream".equalsIgnoreCase(type)))continue;
                            String opaque=UUID.randomUUID().toString().replace("-","");
                            photos.put(opaque,new Photo(DocumentsContract.buildDocumentUriUsingTree(tree,doc),mime));
                            rows.put(new JSONObject().put("id",opaque).put("name",name));
                        }
                    }
                    return result.put("folder",folder).put("files",rows).toString();
                } catch (Exception e) {
                    photos.clear();
                    return "{\"error\":\"No se puede leer esa carpeta. Elige otra para continuar.\"}";
                }
            }
        }
    }
}
