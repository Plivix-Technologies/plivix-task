#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-only
#
# On a running emulator: installs old.apk, serves new.apk as the website would, and updates the app from inside.
# Both are built with -Psite=http://10.0.2.2:8000 (this computer, seen from the emulator) and have the same key.
#
#   ./try-update.sh old.apk new.apk screenshots/
set -euo pipefail
old=$1 new=$2 shots=$3
app=tech.plivix.tasks
site=$(mktemp -d)
mkdir -p "$site/app" "$shots"
cp "$new" "$site/app/plivix-tasks.apk"
echo "{\"versionCode\": 99, \"versionName\": \"9.9\", \"size\": $(wc -c < "$new"), \"sha256\": \"$(sha256sum "$new" | cut -d' ' -f1)\"}" \
  > "$site/app/version.json"
# The same link as in apps/web/components/plivix/app-update/android-app.ts
cat > "$site/index.html" <<HTML
<!doctype html><meta name="viewport" content="width=device-width"><h1 id="at"></h1>
<a style="font-size:40px" href="intent://update#Intent;scheme=plivix-tasks;package=$app;end">Update now</a>
<script>document.getElementById("at").textContent = location.search</script>
HTML
python3 -m http.server 8000 --directory "$site" > "$shots/server.log" 2>&1 &
trap 'kill $!' EXIT

shot() { adb exec-out screencap -p > "$shots/update-$1.png"; }
version() { adb shell dumpsys package $app | sed -n 's/.*versionCode=\([0-9]*\).*/\1/p' | head -1; }
tap() {
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || return 1
  local at
  at=$(adb shell cat /sdcard/ui.xml | grep -oE "(text|content-desc)=\"($1)\"[^>]*bounds=\"\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]" |
    head -1 | grep -oE '\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]' | tr -c '0-9\n' ' ') || true
  [ -n "$at" ] || return 1
  adb shell input tap $(echo $at | awk '{print int(($1+$3)/2), int(($2+$4)/2)}')
}
# Taps the first of these that shows up
wait_and_tap() {
  for _ in $(seq 15); do tap "$1" && return; sleep 2; done
  shot failed
  echo "Nothing to tap: $1" >&2
  return 1
}

adb uninstall $app > /dev/null 2>&1 || true
adb install "$old"
# Android 12 and older do not know this permission
adb shell pm grant $app android.permission.POST_NOTIFICATIONS > /dev/null 2>&1 || true
before=$(version)
# The name that the icon on the home screen has since version 1.1
adb shell am start -W -n $app/com.google.androidbrowserhelper.trusted.LauncherActivity
sleep 6
for _ in 1 2 3; do tap "Use without an account|No thanks|Got it|Accept .* continue" || true; sleep 4; done
shot 1-web-app
grep -q "GET /?android_app=$before " "$shots/server.log"
wait_and_tap "Update now"
# Chrome may ask before it leaves the page
sleep 4
tap "Continue|Open|Open app" || true
sleep 2
shot 2-question
wait_and_tap "Open settings"
sleep 3
shot 3-settings
wait_and_tap "Allow from this source"
sleep 1
adb shell input keyevent BACK
for i in $(seq 20); do
  sleep 2
  [ "$(version)" != 99 ] || break
  [ "$i" != 2 ] || shot 4-installing
  # Android 11 and older ask once more
  tap "Update|UPDATE|Install|INSTALL" || true
done
sleep 3
shot 5-after
adb shell cmd statusbar expand-notifications
sleep 2
shot 6-notification
echo "Before: $before, after: $(version)"
[ "$(version)" = 99 ]
wait_and_tap "Plivix Tasks is up to date"
sleep 6
shot 7-open-again
grep -q "GET /?android_app=99 " "$shots/server.log"
