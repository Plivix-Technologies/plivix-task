#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-only
#
# Builds the signed APK and puts it on the website: apps/web/public/app. The phones learn from version.json there
# that there is a new version. Raise versionCode and versionName in app/build.gradle.kts first.
#
#   ANDROID_KEYSTORE_FILE=…/plivix-tasks.jks ANDROID_KEYSTORE_PASSWORD=… ./release.sh
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_KEYSTORE_FILE:?} ${ANDROID_KEYSTORE_PASSWORD:?} ${ANDROID_HOME:?}"

public=../web/public
apk=app/build/outputs/apk/release/app-release.apk
tools=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
gradle --no-daemon -q clean assembleRelease

# Phones refuse an update with another key, so nothing else may ever get on the website
signer=$("$tools/apksigner" verify --print-certs "$apk" | sed -n 's/.*certificate SHA-256 digest: //p')
if ! tr -d ':' < "$public/.well-known/assetlinks.json" | grep -qi "$signer"; then
  echo "This APK is not signed with the key in assetlinks.json." >&2
  exit 1
fi

read -r code name < <("$tools/aapt2" dump badging "$apk" |
  sed -n "s/^package: .*versionCode='\([0-9]*\)' versionName='\([^']*\)'.*/\1 \2/p")
old=$(sed -n 's/.*"versionCode": \([0-9]*\).*/\1/p' "$public/app/version.json" 2> /dev/null || true)
if [ "$code" -le "${old:-0}" ]; then
  echo "The website already has version code $old. Raise versionCode in app/build.gradle.kts." >&2
  exit 1
fi

cp "$apk" "$public/app/plivix-tasks.apk"
cat > "$public/app/version.json" <<JSON
{
  "versionCode": $code,
  "versionName": "$name",
  "size": $(wc -c < "$apk"),
  "sha256": "$(sha256sum "$apk" | cut -d' ' -f1)"
}
JSON
echo "Version $name ($code) is in $public/app. It is live after the next release of the website."
