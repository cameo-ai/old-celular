plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "org.smartpanel.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "org.smartpanel.app"
        minSdk = 24          // Android 7.0
        targetSdk = 34
        versionCode = 1
        versionName = "0.1.0"
    }

    // Firma opcional de la versión release mediante variables de entorno (GitHub Secrets).
    val ksPath = System.getenv("SMARTPANEL_KEYSTORE")
    signingConfigs {
        if (ksPath != null) {
            create("release") {
                storeFile = file(ksPath)
                storePassword = System.getenv("SMARTPANEL_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("SMARTPANEL_KEY_ALIAS")
                keyPassword = System.getenv("SMARTPANEL_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (ksPath != null) signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    lint {
        abortOnError = false
        checkReleaseBuilds = false
    }
}

// Sin dependencias de Google Play Services ni AndroidX: solo el SDK de Android y Kotlin.
