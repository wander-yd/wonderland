#!/bin/bash
# apps/android/check.sh <old.apk> <new.apk> <pictures folder>: on a running emulator. Both are debug builds signed with one test key.
# Installs the old one, looks into it, updates it, looks again, and picks a file the way someone brings their own model.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); app=app.wonderland.home; mkdir -p "$3"
trap 'adb logcat -d -s Wonderland || true' EXIT                  # what the app itself noted, such as why it found no newest version
export RELEASES=https://github.com/cli/cli/releases/latest      # always has a version far above ours
look() { adb shell am start -W -n $app/.HouseActivity --es releases "$RELEASES"; sleep 5; pid=$(adb shell pidof $app); adb forward tcp:9333 "localabstract:webview_devtools_remote_$pid"; node "$here/../check.mjs" 9333 "$3/$1.png" "$2"; }
adb install "$1"; look android-first first "$3"; adb exec-out screencap -p > "$3/android-screen.png"
sleep 5; adb shell am force-stop $app; adb install -r "$2"; look android-updated again "$3"
printf 'a model' > /tmp/mine.vrm; adb push /tmp/mine.vrm /sdcard/Download/mine.vrm; adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/mine.vrm >/dev/null
node "$here/pick.mjs" 9333 "$3"
node "$here/../backup.mjs" 9333 "$3" android
adb shell input keyevent BACK; sleep 2; adb shell pidof $app >/dev/null; echo "Back leaves without a crash"
if adb logcat -d | grep -E "FATAL EXCEPTION" -A8 | grep "$app"; then exit 1; fi
