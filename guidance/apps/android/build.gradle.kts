import com.android.build.api.dsl.ApplicationExtension
import com.android.build.api.variant.ApplicationAndroidComponentsExtension

buildscript {
    dependencies.add(
        "classpath",
        fileTree("${rootDir}/.local/proto-act-001/agp-classpath") {
            include("*.jar")
        },
    )
}

apply(plugin = "com.android.application")

configure<ApplicationExtension> {
    namespace = "org.nyayasaathi.prototype.solod0"
    compileSdk = 36
    buildToolsVersion = "36.0.0"

    defaultConfig {
        applicationId = "org.nyayasaathi.prototype.solod0"
        minSdk = 26
        targetSdk = 36
        versionCode = 25
        versionName = "0.23.0-useful-guidance-sandbox"
    }

    signingConfigs {
        create("ephemeralDebug") {
            storeFile = file(
                providers.environmentVariable("PROTO_ACT_001_DEBUG_KEYSTORE").get(),
            )
            storePassword = providers.environmentVariable("PROTO_ACT_001_STORE_PASSWORD").get()
            keyAlias = providers.environmentVariable("PROTO_ACT_001_KEY_ALIAS").get()
            keyPassword = providers.environmentVariable("PROTO_ACT_001_KEY_PASSWORD").get()
        }
    }

    buildTypes {
        getByName("debug") {
            isDebuggable = true
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("ephemeralDebug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
}

// no_production_variant_or_release_task
configure<ApplicationAndroidComponentsExtension> {
    beforeVariants(selector().all()) { variantBuilder ->
        variantBuilder.enable = variantBuilder.buildType == "debug"
    }
}
