plugins {
  id("com.android.application")
}

val host = providers.gradleProperty("host").getOrElse("task.plivix.tech")
val keystore = System.getenv("ANDROID_KEYSTORE_FILE")

android {
  namespace = "tech.plivix.tasks"
  compileSdk = 36

  defaultConfig {
    applicationId = "tech.plivix.tasks"
    minSdk = 23
    targetSdk = 36
    versionCode = 2
    versionName = "1.1"
    manifestPlaceholders["host"] = host
    resValue("string", "launch_url", "https://$host/")
    resValue(
      "string",
      "asset_statements",
      """[{\"relation\":[\"delegate_permission/common.handle_all_urls\"],\"target\":{\"namespace\":\"web\",\"site\":\"https://$host\"}}]""",
    )
  }

  signingConfigs {
    if (!keystore.isNullOrEmpty()) {
      create("release") {
        storeFile = file(keystore)
        storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
        keyAlias = "plivix-tasks"
        keyPassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
      }
    }
  }

  buildTypes {
    release {
      signingConfig = signingConfigs.findByName("release")
    }
  }

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
}

dependencies {
  implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.6.2")
}
