# Plivix Tasks for Android

A small Android app that shows the web app (`https://task.plivix.tech`) full screen, with its own icon and splash
screen. It is a [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity): the screens
come from the web app, so a change there reaches phones without a new version of this app.

- **Build:** the workflow `plivix-android.yml` builds it when a file in this folder changes. The APK is on the
  branch `android-app`. It is signed only when the secrets `ANDROID_KEYSTORE` (base64), `ANDROID_KEYSTORE_PASSWORD`
  exist; otherwise it is unsigned and has to be signed with the team's key before a phone accepts it.
- **Key:** never commit it. Every update must be signed with the same key. Its public fingerprint is in
  `apps/web/public/.well-known/assetlinks.json`; without that match, Android shows an address bar above the app.
- **Another server:** `gradle assembleRelease -Phost=tasks.example.com`
- **New version:** raise `versionCode` and `versionName` in `app/build.gradle.kts`, run `release.sh` with the key, and
  commit what it writes to `apps/web/public/app`. After the next release of the website, people get it from
  [task.plivix.tech/app/](https://task.plivix.tech/app/) (the QR code leads there), and everyone who has the app is
  offered the update inside it.
- **Updates inside the app:** `MainActivity` adds `?android_app=<versionCode>` to the first address, so the web app knows
  its version and compares it with `version.json` (`apps/web/components/plivix/app-update`). Its button opens
  `UpdateActivity`, which downloads the APK and installs it. Version 1.1 and older can't: there the button leads to
  the page.
- **Try an update:** `try-update.sh` does it on an emulator; the workflow runs it on Android 11 and 14.
