package org.smartpanel.app

import android.content.Intent
import android.content.IntentFilter
import android.media.RingtoneManager
import android.media.MediaPlayer
import android.media.AudioAttributes
import android.net.Uri
import android.os.BatteryManager
import android.view.WindowManager
import android.webkit.JavascriptInterface
import org.json.JSONObject

/**
 * Funciones nativas expuestas a la interfaz web como `window.SmartPanelNative`.
 * Solo lectura del estado del teléfono y control de brillo: no ejecuta comandos.
 */
class NativeBridge(private val activity: MainActivity) {

    private val musicUris = java.util.Collections.synchronizedSet(mutableSetOf<String>())
    fun registerMusic(uri: Uri) { musicUris.add(uri.toString()) }
    @JavascriptInterface
    fun playMusic(uri: String) {
        if (!musicUris.contains(uri)) return
        activity.runOnUiThread {
            releaseRadio()
            radioState = "Conectando"
            try {
                val p = MediaPlayer()
                radio = p
                p.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                p.setDataSource(activity, Uri.parse(uri))
                p.setOnPreparedListener { if (radio === it) { it.start(); radioState = "Reproduciendo" } }
                p.setOnCompletionListener { if (radio === it) radioState = "Finalizado" }
                p.setOnErrorListener { player, _, _ -> if (radio === player) { releaseRadio(); radioState = "Error de audio" }; true }
                p.prepareAsync()
            } catch (_: Exception) { releaseRadio(); radioState = "Error de audio" }
        }
    }
    @JavascriptInterface
    fun pauseMusic() { activity.runOnUiThread { try { radio?.pause(); radioState = "Pausado" } catch (_: Exception) {} } }
    @JavascriptInterface
    fun resumeMusic() { activity.runOnUiThread { try { radio?.start(); radioState = "Reproduciendo" } catch (_: Exception) {} } }
    @JavascriptInterface
    fun musicProgress(): String {
        return try { JSONObject().put("position", radio?.currentPosition ?: 0).put("duration", radio?.duration ?: 0).toString() } catch (_: Exception) { "{}" }
    }
    @JavascriptInterface
    fun seekMusic(ms: Int) { activity.runOnUiThread { try { radio?.seekTo(ms.coerceAtLeast(0)) } catch (_: Exception) {} } }

    private var alarm: MediaPlayer? = null

    private fun releaseAlarm() {
        try { alarm?.release() } catch (_: Exception) {}
        alarm = null
    }

    @JavascriptInterface
    fun getAlarmSounds(): String {
        val result = org.json.JSONArray()
        try {
            val manager = RingtoneManager(activity)
            manager.setType(RingtoneManager.TYPE_ALARM)
            val cursor = manager.cursor
            try {
                while (cursor.moveToNext()) {
                    result.put(JSONObject()
                        .put("name", cursor.getString(RingtoneManager.TITLE_COLUMN_INDEX))
                        .put("uri", manager.getRingtoneUri(cursor.position).toString()))
                }
            } finally { cursor.close() }
        } catch (_: Exception) {}
        return result.toString()
    }

    @JavascriptInterface
    fun playAlarm(sound: String) = startAlarm(sound, false)

    @JavascriptInterface
    fun playAlarmLoop(sound: String) = startAlarm(sound, true)

    private fun startAlarm(sound: String, loop: Boolean) {
        activity.runOnUiThread {
            releaseAlarm()
            try {
                var uri = RingtoneManager.getActualDefaultRingtoneUri(activity, RingtoneManager.TYPE_ALARM)
                    ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                val sounds = org.json.JSONArray(getAlarmSounds())
                for (i in 0 until sounds.length()) {
                    val candidate = sounds.getJSONObject(i).getString("uri")
                    if (candidate == sound) { uri = Uri.parse(candidate); break }
                }
                val player = MediaPlayer()
                alarm = player
                player.setAudioAttributes(AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                player.setDataSource(activity, uri)
                player.isLooping = loop
                player.setOnPreparedListener { if (alarm === it) it.start() }
                player.setOnErrorListener { p, _, _ -> if (alarm === p) releaseAlarm(); true }
                player.prepareAsync()
            } catch (_: Exception) { releaseAlarm() }
        }
    }

    @JavascriptInterface
    fun stopAlarm() {
        activity.runOnUiThread { releaseAlarm() }
    }

    private var radio: MediaPlayer? = null
    @Volatile private var radioState = "Detenido"

    private fun releaseRadio() {
        try { radio?.release() } catch (_: Exception) {}
        radio = null
    }

    @JavascriptInterface
    fun playRadio(url: String) {
        activity.runOnUiThread {
            releaseRadio()
            radioState = "Conectando"
            try {
                val uri = Uri.parse(url)
                require(uri.scheme == "https" && !uri.host.isNullOrBlank())
                val p = MediaPlayer()
                radio = p
                p.setAudioAttributes(AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                p.setDataSource(url)
                p.setOnPreparedListener { if (radio === it) { it.start(); radioState = "Reproduciendo" } }
                p.setOnErrorListener { player, _, _ -> if (radio === player) { releaseRadio(); radioState = "Error de conexión o formato" }; true }
                p.setOnCompletionListener { if (radio === it) { releaseRadio(); radioState = "Finalizado" } }
                p.prepareAsync()
            } catch (_: Exception) { releaseRadio(); radioState = "No se pudo abrir la emisora" }
        }
    }

    @JavascriptInterface
    fun stopRadio() { activity.runOnUiThread { releaseRadio(); radioState = "Detenido" } }

    @JavascriptInterface
    fun getRadioState(): String = radioState

    @JavascriptInterface
    fun setRadioVolume(value: Int) {
        activity.runOnUiThread {
            val v = value.coerceIn(0, 100) / 100f
            try { radio?.setVolume(v, v) } catch (_: Exception) {}
        }
    }

    @JavascriptInterface
    fun getToken(): String = activity.prefs.token

    @JavascriptInterface
    fun getServerUrl(): String = activity.prefs.baseUrl

    @JavascriptInterface
    fun getAppVersion(): String = BuildConfigCompat.versionName(activity)

    /** pct: 0–100 para fijar brillo; -1 para volver al brillo del sistema. */
    @JavascriptInterface
    fun setBrightness(pct: Int) {
        activity.runOnUiThread {
            val lp = activity.window.attributes
            lp.screenBrightness = when {
                pct < 0 -> WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
                pct == 0 -> 0.01f
                else -> (pct.coerceAtMost(100) / 100f)
            }
            activity.window.attributes = lp
        }
    }

    /** {"level":87,"charging":true,"temp":31.5} */
    @JavascriptInterface
    fun getBattery(): String {
        val i: Intent = activity.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            ?: return "{}"
        val level = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
        val scale = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100)
        val plugged = i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0)
        val temp = i.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10.0
        return JSONObject()
            .put("level", if (level >= 0 && scale > 0) level * 100 / scale else JSONObject.NULL)
            .put("charging", plugged != 0)
            .put("temp", temp)
            .toString()
    }

    /** Abre la pantalla de configuración (servidor y código de acceso). */
    @JavascriptInterface
    fun openSetup() {
        activity.runOnUiThread { activity.openSetup() }
    }
}

object BuildConfigCompat {
    fun versionName(activity: MainActivity): String = try {
        @Suppress("DEPRECATION")
        activity.packageManager.getPackageInfo(activity.packageName, 0).versionName ?: ""
    } catch (e: Exception) {
        ""
    }
}
