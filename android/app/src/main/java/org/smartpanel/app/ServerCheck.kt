package org.smartpanel.app

import java.net.HttpURLConnection
import java.net.URL

/** Comprobación de conexión con SmartPanel Server (GET /api/ping con token). */
object ServerCheck {
    data class Result(val ok: Boolean, val message: String)

    fun ping(baseUrl: String, token: String): Result {
        if (baseUrl.isEmpty()) return Result(false, "Falta la dirección del servidor")
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(baseUrl + "api/ping").openConnection() as HttpURLConnection).apply {
                connectTimeout = 5000
                readTimeout = 5000
                useCaches = false
                setRequestProperty("Authorization", "Bearer $token")
            }
            when (val code = conn.responseCode) {
                200 -> Result(true, "Conexión correcta")
                401 -> Result(false, "El código de acceso no es correcto")
                403 -> Result(false, "El servidor rechaza esta red (revisa SMARTPANEL_ALLOWED_NETWORKS)")
                503 -> Result(false, "El servidor no tiene código de acceso configurado")
                else -> Result(false, "Respuesta inesperada del servidor ($code)")
            }
        } catch (e: java.net.SocketTimeoutException) {
            Result(false, "El servidor no responde (tiempo agotado)")
        } catch (e: java.net.ConnectException) {
            Result(false, "No se puede conectar. ¿IP y puerto correctos? ¿Servidor encendido?")
        } catch (e: Exception) {
            Result(false, "Error: " + (e.message ?: e.javaClass.simpleName))
        } finally {
            conn?.disconnect()
        }
    }
}
