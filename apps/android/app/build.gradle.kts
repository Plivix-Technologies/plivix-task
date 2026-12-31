plugins {
  id("com.android.application")
}

val host = providers.gradleProperty("host").getOrElse("task.plivix.tech")
// Where the web app is. Only a test names another one, such as http://10.0.2.2:8000.
val site = providers.gradleProperty("site").getOrElse("https://$host")
val keystore = System.getenv("ANDROID_KEYSTORE_FILE")

android {
  namespace = "tech.plivix.tasks"
  compileSdk = 36

  defaultConfig {
    applicationId = "tech.plivix.tasks"
    minSdk = 23
    targetSdk = 36
    versionCode = providers.gradleProperty("versionCode").getOrElse("3").toInt()
    versionName = "1.2"
    manifestPlaceholders["host"] = host
    manifestPlaceholders["cleartext"] = site.startsWith("http:")
    resValue("string", "launch_url", "$site/")
    resValue("string", "update_url", "$site/app/")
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
