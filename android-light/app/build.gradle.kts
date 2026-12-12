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
        versionCode = 2
        versionName = "0.2.0"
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
