#!/bin/bash
# apps/ar/check.sh <signed.apk>: on a running emulator. Opens the app as a finger would, then looks into the page that Chrome shows.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); app=app.wonderland.ar
adb shell dumpsys package com.android.chrome | grep versionName | head -1
# Chrome's welcome pages would stand in the way.
adb shell "echo 'chrome --disable-fre --no-default-browser-check --no-first-run --enable-unsafe-swiftshader' > /data/local/tmp/chrome-command-line"; adb shell am set-debug-app --persistent com.android.chrome
adb install "$1"
# Without Google's AR service, as on this emulator, it says so and stays where it is.
adb shell am start -W -n $app/.ArActivity; sleep 5; adb shell uiautomator dump /sdcard/screen.xml >/dev/null; adb shell cat /sdcard/screen.xml | grep -q "沒有 Google 的 AR 服務"; echo "says that this device has no AR"
adb shell am force-stop $app; adb shell am start -W -n $app/.ArActivity --ez anyway true; sleep 25
adb forward tcp:9334 localabstract:chrome_devtools_remote
if ! node "$here/check.mjs" 9334; then adb shell dumpsys activity activities | grep -E "ResumedActivity" || true; adb logcat -d | grep -iE "wonderland|AndroidRuntime|ForegroundService" | tail -40; exit 1; fi
sleep 60; adb shell dumpsys activity services $app | grep -q "isForeground=true"; echo "still lending after a minute behind Chrome"
if adb logcat -d | grep -E "FATAL EXCEPTION" -A8 | grep "$app"; then exit 1; fi
