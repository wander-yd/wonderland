#!/bin/bash
# bash apps/android/tube.sh <new.apk> <pictures folder>: on a running emulator, does YouTube play on the television?
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); app=app.wonderland.home; mkdir -p "$2"; adb install "$1"; adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1
adb shell am start -W -n $app/.HouseActivity; sleep 5; adb forward tcp:9333 "localabstract:webview_devtools_remote_$(adb shell pidof $app)"; node "$here/../tube.mjs" 9333 "$2/android-tube.png"
