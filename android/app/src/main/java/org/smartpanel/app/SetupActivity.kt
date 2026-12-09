package org.smartpanel.app

import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.TextView

/** Paso 3 de la instalación: dirección de la Orange Pi + código de acceso. */
class SetupActivity : Activity() {

    private lateinit var prefs: Prefs
    private lateinit var server: EditText
    private lateinit var token: EditText
    private lateinit var status: TextView
    private lateinit var boot: CheckBox
    private lateinit var home: CheckBox
    private lateinit var pin: CheckBox

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_setup)
        prefs = Prefs(this)

        server = findViewById(R.id.server)
        token = findViewById(R.id.token)
        status = findViewById(R.id.status)
        boot = findViewById(R.id.boot)
        home = findViewById(R.id.home)
        pin = findViewById(R.id.pin)

        server.setText(prefs.server)
        token.setText(prefs.token)
        boot.isChecked = prefs.startOnBoot
        home.isChecked = isHomeEnabled()
        pin.isChecked = prefs.pinApp

        findViewById<Button>(R.id.test).setOnClickListener { test(saveAfter = false) }
        findViewById<Button>(R.id.save).setOnClickListener { test(saveAfter = true) }
    }

    private fun test(saveAfter: Boolean) {
        val url = Prefs.normalize(server.text.toString())
        val tk = token.text.toString().trim()
        status.setTextColor(getColor(R.color.text2))
        status.text = getString(R.string.testing)
        Thread {
            val r = ServerCheck.ping(url, tk)
            runOnUiThread {
                status.setTextColor(getColor(if (r.ok) R.color.ok else R.color.err))
                status.text = if (r.ok) "${r.message} · $url" else r.message
                if (r.ok && saveAfter) save(url, tk)
            }
        }.start()
    }

    private fun save(url: String, tk: String) {
        prefs.server = url
        prefs.token = tk
        prefs.startOnBoot = boot.isChecked
        prefs.pinApp = pin.isChecked
        setHomeEnabled(home.isChecked)

        startActivity(
            Intent(this, MainActivity::class.java)
                .putExtra(MainActivity.EXTRA_RELOAD, true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        )
        finish()
    }

    private fun homeAlias() = ComponentName(this, "$packageName.HomeAlias")

    private fun isHomeEnabled(): Boolean =
        packageManager.getComponentEnabledSetting(homeAlias()) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED

    private fun setHomeEnabled(on: Boolean) {
        packageManager.setComponentEnabledSetting(
            homeAlias(),
            if (on) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP
        )
    }
}
