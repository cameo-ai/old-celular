# Mantener los métodos expuestos a JavaScript
-keepclassmembers class org.smartpanel.app.NativeBridge {
    @android.webkit.JavascriptInterface <methods>;
}
