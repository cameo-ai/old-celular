plugins {
    id("com.android.application") version "8.5.2"
}

android {
    namespace = "org.smartpanel.light"
    compileSdk = 34
    defaultConfig {
        applicationId = "org.smartpanel.light"
        minSdk = 24
        targetSdk = 34
        versionCode = 4
        versionName = "0.3.0"
    }
    sourceSets.getByName("main").assets.srcDirs(layout.buildDirectory.dir("bundled-assets"))
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
val bundleLight by tasks.registering(Sync::class) {
    from(rootProject.layout.projectDirectory.dir("../dashboard/light"))
    into(layout.buildDirectory.dir("bundled-assets/light"))
}
tasks.matching { it.name == "preBuild" || it.name.startsWith("merge") && it.name.endsWith("Assets") }.configureEach {
    dependsOn(bundleLight)
}

dependencies {
    implementation(files("libs/spotify-app-remote-release-0.8.0.aar"))
    implementation("com.google.code.gson:gson:2.10.1")
}
