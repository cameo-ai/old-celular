package org.smartpanel.app

import android.content.Context

/** Configuración guardada en el teléfono. No se guarda ninguna credencial SSH:
 *  solo la dirección del servidor y el código de acceso (token) de solo lectura. */
class Prefs(context: Context) {
    private val sp = context.getSharedPreferences("smartpanel", Context.MODE_PRIVATE)

    var server: String
        get() = sp.getString("server", "") ?: ""
        set(v) = sp.edit().putString("server", v.trim()).apply()

    var token: String
        get() = sp.getString("token", "") ?: ""
        set(v) = sp.edit().putString("token", v.trim()).apply()

    var pinApp: Boolean
        get() = sp.getBoolean("pin_app", false)
        set(v) = sp.edit().putBoolean("pin_app", v).apply()

    var startOnBoot: Boolean
        get() = sp.getBoolean("start_on_boot", true)
        set(v) = sp.edit().putBoolean("start_on_boot", v).apply()

    val isConfigured: Boolean get() = server.isNotEmpty() && token.isNotEmpty()

    /** URL base normalizada, p. ej. "http://192.168.1.10:8765/". */
    val baseUrl: String
        get() = normalize(server)

    companion object {
        const val DEFAULT_PORT = 8765

        fun normalize(input: String): String {
            var s = input.trim().trimEnd('/')
            if (s.isEmpty()) return ""
            if (!s.startsWith("http://") && !s.startsWith("https://")) s = "http://$s"
            val afterScheme = s.substringAfter("://")
            val hostPart = afterScheme.substringBefore('/')
            // Añade el puerto por defecto si no se indicó (ignora IPv6 entre corchetes)
            val hasPort = if (hostPart.startsWith("[")) hostPart.contains("]:") else hostPart.contains(':')
            if (!hasPort) s = s.replaceFirst(hostPart, "$hostPart:$DEFAULT_PORT")
            return "$s/"
        }
    }
}
