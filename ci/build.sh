#!/usr/bin/env bash
# APK selalu memakai Node tertanam. Kalau gagal, build MERAH (tidak lagi diam-diam jadi APK tanpa chat).
set -euo pipefail
# harus tersimpan di package.json, kalau tidak `cap` tidak mendeteksi plugin
npm install --legacy-peer-deps https://github.com/hampoelz/capacitor-nodejs/releases/download/v1.0.0-beta.9/capacitor-nodejs.tgz
(cd public/nodejs && npm install --omit=dev)
rm -rf android dist
npm run build
npx cap add android
npx cap sync android
node ci/native.mjs
grep -q capacitor-nodejs android/capacitor.settings.gradle || { echo "::error::Plugin Node tidak terpasang"; exit 1; }
sed -i 's/minSdkVersion = [0-9]*/minSdkVersion = 24/' android/variables.gradle
sed -i 's|<activity|<activity android:screenOrientation="portrait"|' android/app/src/main/AndroidManifest.xml
(cd android && chmod +x gradlew && ./gradlew assembleDebug --no-daemon)
cp android/app/build/outputs/apk/debug/app-debug.apk cubetown-live.apk
unzip -tq cubetown-live.apk || { echo "::error::APK rusak"; exit 1; }
{ echo "MODE=node"; echo "Ukuran APK: $(stat -c %s cubetown-live.apk) byte"; } | tee -a "$GITHUB_STEP_SUMMARY"
