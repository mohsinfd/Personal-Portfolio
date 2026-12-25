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
        versionCode = 82
        versionName = "0.80.0-free-remote-demo"
    }

    signingConfigs {
        create("ephemeralDebug") {
            storeFile = providers.environmentVariable("PROTO_ACT_001_DEBUG_KEYSTORE")
                .orNull?.let { file(it) }
            storePassword = providers.environmentVariable("PROTO_ACT_001_STORE_PASSWORD").orNull
            keyAlias = providers.environmentVariable("PROTO_ACT_001_KEY_ALIAS").orNull
            keyPassword = providers.environmentVariable("PROTO_ACT_001_KEY_PASSWORD").orNull
        }
    }

    buildTypes {
        getByName("debug") {
            isDebuggable = true
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("ephemeralDebug")
        }
        getByName("release") {
            isDebuggable = false
            isMinifyEnabled = false
            // External signing is performed by the checked direct builder.
            // Never silently fall back to a debug signing identity.
            signingConfig = null
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
}

// Private collaborator evaluation only; no production gate is waived.
configure<ApplicationAndroidComponentsExtension> {
    beforeVariants(selector().all()) { variantBuilder ->
        variantBuilder.enable = variantBuilder.buildType == "debug" ||
            (variantBuilder.buildType == "release" &&
                providers.environmentVariable("NYAYA_COLLABORATOR_RELEASE").orNull == "true")
    }
}
