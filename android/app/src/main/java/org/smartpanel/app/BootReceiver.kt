package org.smartpanel.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Inicia el panel al encender el teléfono (o tras actualizar la app).
 * En EMUI hay que permitir además el "Inicio automático" de SmartPanel en
 * Ajustes > Batería > Inicio de aplicaciones (ver docs/instalacion.md).
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val prefs = Prefs(context)
        if (!prefs.startOnBoot || !prefs.isConfigured) return
        val launch = Intent(context, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        try {
            context.startActivity(launch)
        } catch (_: Exception) {
            // Android 10+ puede bloquear el arranque desde segundo plano; en ese caso
            // se recomienda el modo "pantalla de inicio" (HomeAlias).
        }
    }
}
