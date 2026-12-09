package org.smartpanel.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.ConnectivityManager
import android.net.Network
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebChromeClient
import android.webkit.ValueCallback
import android.webkit.WebViewClient
import android.widget.FrameLayout

/**
 * Pantalla del panel: un WebView a pantalla completa que carga la interfaz desde
 * SmartPanel Server. Las interfaces se actualizan en el servidor sin reinstalar el APK.
 */
class MainActivity : Activity() {

    lateinit var prefs: Prefs
        private set

    private lateinit var root: FrameLayout
    private var webView: WebView? = null
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var nativeBridge: NativeBridge? = null
    private val handler = Handler(Looper.getMainLooper())

    private var loadedOnce = false   // la interfaz se cargó al menos una vez (hay caché)
    private var inError = false
    private var triedCache = false
    private var retryDelayMs = 5_000L
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = Prefs(this)

        if (!prefs.isConfigured) {
            openSetup()
            finish()
            return
        }

        window.addFlags(
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
        )
        root = FrameLayout(this).apply { setBackgroundColor(Color.parseColor("#0C1825")) }
        setContentView(root)
        createWebView()
        loadPanel()
        registerNetworkWatcher()
    }

    override fun onResume() {
        super.onResume()
        enterImmersive()
        if (::prefs.isInitialized && prefs.pinApp) tryStartLockTask()
        webView?.onResume()
    }

    override fun onPause() {
        webView?.onPause()
        super.onPause()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) enterImmersive()
    }

    override fun onNewIntent(intent: Intent?) {
        super.onNewIntent(intent)
        if (intent?.getBooleanExtra(EXTRA_RELOAD, false) == true) {
            // Volvemos de la configuración: puede haber cambiado el servidor
            loadedOnce = false
            loadPanel()
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        // Modo kiosco: el botón Atrás no cierra el panel.
    }

    override fun onDestroy() {
        fileCallback?.onReceiveValue(null)
        fileCallback = null
        nativeBridge?.stopRadio()
        nativeBridge?.stopAlarm()
        handler.removeCallbacksAndMessages(null)
        networkCallback?.let {
            try {
                (getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager).unregisterNetworkCallback(it)
            } catch (_: Exception) {
            }
        }
        webView?.destroy()
        super.onDestroy()
    }

    fun openSetup() {
        startActivity(Intent(this, SetupActivity::class.java))
    }

    // ---------------------------------------------------------------- WebView

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    private fun createWebView() {
        nativeBridge?.stopAlarm()
        webView?.let { root.removeView(it); it.destroy() }
        val wv = WebView(this)
        wv.setBackgroundColor(Color.parseColor("#0C1825"))
        wv.layoutParams = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        wv.isVerticalScrollBarEnabled = false
        wv.isHorizontalScrollBarEnabled = false
        wv.overScrollMode = View.OVER_SCROLL_NEVER
        wv.isHapticFeedbackEnabled = false
        wv.isLongClickable = false
        wv.setOnLongClickListener { true }   // sin menú contextual: la pulsación larga la gestiona la web

        with(wv.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true          // ajustes y caché de los últimos datos
            @Suppress("DEPRECATION")
            databaseEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            textZoom = 100                    // ignora el tamaño de fuente del sistema
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            useWideViewPort = false
            loadWithOverviewMode = false
            mediaPlaybackRequiresUserGesture = true
            allowFileAccess = false
            allowContentAccess = true
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
        }

        val bridge = NativeBridge(this)
        nativeBridge = bridge
        wv.addJavascriptInterface(bridge, "SmartPanelNative")
        wv.webViewClient = PanelClient()
        wv.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                try {
                    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "audio/*"
                        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    startActivityForResult(intent, 702)
                } catch (_: Exception) { fileCallback = null; callback.onReceiveValue(null) }
                return true
            }
        }
        root.addView(wv, 0)
        webView = wv
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != 702) return
        val callback = fileCallback
        fileCallback = null
        val uris = mutableListOf<Uri>()
        if (resultCode == RESULT_OK && data != null) {
            data.clipData?.let { clip -> for (i in 0 until clip.itemCount) uris.add(clip.getItemAt(i).uri) }
            if (uris.isEmpty()) data.data?.let { uris.add(it) }
        }
        callback?.onReceiveValue(null)
        val items = org.json.JSONArray()
        for (uri in uris.filter { it.scheme == "content" }) {
            var name = "Audio"
            try {
                contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
                    if (it.moveToFirst()) name = it.getString(0) ?: name
                }
            } catch (_: Exception) {}
            nativeBridge?.registerMusic(uri)
            items.put(org.json.JSONObject().put("name", name).put("url", uri.toString()))
        }
        webView?.evaluateJavascript("window.SP && SP.importMusic && SP.importMusic(" + items.toString() + ")", null)
    }

    private fun loadPanel() {
        val wv = webView ?: return
        inError = false
        triedCache = false
        wv.settings.cacheMode = WebSettings.LOAD_DEFAULT
        wv.loadUrl(prefs.baseUrl)
    }

    private fun isPanelUrl(url: String?): Boolean =
        url != null && url.startsWith(prefs.baseUrl)

    private inner class PanelClient : WebViewClient() {

        // Solo se permite navegar dentro del servidor configurado.
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
            !isPanelUrl(request.url?.toString())

        @Deprecated("Deprecated in Java")
        override fun shouldOverrideUrlLoading(view: WebView, url: String?): Boolean = !isPanelUrl(url)

        override fun onPageFinished(view: WebView, url: String?) {
            if (isPanelUrl(url) && !inError) {
                loadedOnce = true
                retryDelayMs = 5_000L
            }
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) onMainFrameError()
        }

        @Deprecated("Deprecated in Java")
        override fun onReceivedError(view: WebView, errorCode: Int, description: String?, failingUrl: String?) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M && failingUrl == prefs.baseUrl) onMainFrameError()
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            // El motor del WebView se cerró (falta de memoria, etc.): se recrea en lugar de cerrar la app.
            createWebView()
            loadPanel()
            return true
        }
    }

    /**
     * El servidor no responde. Si la interfaz ya se cargó alguna vez se muestra desde la
     * caché (con los últimos datos guardados); si no, una pantalla de espera local.
     * En ambos casos se reintenta con espera creciente (5 s → 60 s).
     */
    private fun onMainFrameError() {
        val wv = webView ?: return
        if (inError) {
            // También falló la copia en caché: pantalla de espera local
            if (triedCache) {
                triedCache = false
                wv.loadUrl("file:///android_asset/offline.html?server=" + Uri.encode(prefs.baseUrl))
            }
            return
        }
        inError = true
        if (loadedOnce) {
            triedCache = true
            wv.settings.cacheMode = WebSettings.LOAD_CACHE_ELSE_NETWORK
            wv.loadUrl(prefs.baseUrl)
        } else {
            wv.loadUrl("file:///android_asset/offline.html?server=" + Uri.encode(prefs.baseUrl))
        }
        scheduleRetry()
    }

    private fun scheduleRetry() {
        handler.removeCallbacks(retryRunnable)
        handler.postDelayed(retryRunnable, retryDelayMs)
        retryDelayMs = (retryDelayMs * 2).coerceAtMost(60_000L)
    }

    private val retryRunnable = Runnable {
        Thread {
            val ok = ServerCheck.ping(prefs.baseUrl, prefs.token).ok
            handler.post {
                if (ok) loadPanel() else scheduleRetry()
            }
        }.start()
    }

    // ----------------------------------------------------------- Red (Wi-Fi)

    private fun registerNetworkWatcher() {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val cb = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                handler.postDelayed({
                    if (inError) {
                        retryDelayMs = 5_000L
                        handler.removeCallbacks(retryRunnable)
                        handler.post(retryRunnable)
                    } else {
                        webView?.evaluateJavascript("window.SP && SP.onNetworkBack && SP.onNetworkBack()", null)
                    }
                }, 3_000L)  // margen para que el DHCP termine
            }
        }
        try {
            cm.registerDefaultNetworkCallback(cb)
            networkCallback = cb
        } catch (_: Exception) {
        }
    }

    // ---------------------------------------------------------- Modo kiosco

    @Suppress("DEPRECATION")
    private fun enterImmersive() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_FULLSCREEN
                )
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
    }

    /** Anclaje de pantalla de Android: impide salir del panel sin el gesto de desanclar. */
    private fun tryStartLockTask() {
        try {
            val am = getSystemService(Context.ACTIVITY_SERVICE) as android.app.ActivityManager
            val pinned = am.lockTaskModeState != android.app.ActivityManager.LOCK_TASK_MODE_NONE
            if (!pinned) startLockTask()
        } catch (_: Exception) {
        }
    }

    companion object {
        const val EXTRA_RELOAD = "reload"
    }
}
