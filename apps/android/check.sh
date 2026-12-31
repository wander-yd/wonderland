#!/bin/bash
# apps/android/check.sh <old.apk> <new.apk> <pictures folder>: on a running emulator. Both are debug builds signed with one test key.
# Installs the old one, stores there what a player makes, updates it, looks whether all of it is there, looks once more after a restart, and picks a file the way someone brings their own model.
set -euo pipefail
ADB=$(command -v adb); here=$(cd "$(dirname "$0")" && pwd); app=app.wonderland.home; mkdir -p "$3"; shots=$3
# When it ends: what the app itself noted, such as why it found no newest version. A phone that is gone answers no more: then what the machine says about it, such as that its memory was full.
{ while sleep 15; do echo "$(date +%T) $(free -m | awk '/Mem/ {print "used " $3 " free " $7} /Swap/ {print "swap " $3}' | tr '\n' ' ') phone $(ps -eo rss,comm | awk '/qemu/ {s += $1} END {print int(s / 1024)}') MB"; done > "$3/memory.txt"; } & watch=$!
"$ADB" logcat -v time > "$3/phone.txt" & listen=$!
trap 'code=$?; kill $watch $listen; if [ $code != 0 ]; then tail -n 60 "$shots/phone.txt" | cut -c1-240; grep -aE "WATCHDOG|lowmemorykiller|FATAL|Fatal signal|am_kill|died" "$shots/phone.txt" | tail -n 30 | cut -c1-240; fi; tail -n 24 "$shots/memory.txt"; sudo dmesg | grep -iE "out of memory|killed process|segfault|trap" | tail -n 5 || true; timeout 20 adb logcat -d -s Wonderland || true' EXIT
adb() { timeout -k 5 180 "$ADB" "$@"; } # never waits for ever
export RELEASES=https://github.com/cli/cli/releases/latest      # always has a version far above ours
look() { adb shell am start -W -n $app/.HouseActivity --es releases "$RELEASES"; sleep 5; pid=$(adb shell pidof $app); adb forward tcp:9333 "localabstract:webview_devtools_remote_$pid"; node "$here/../check.mjs" 9333 "$3/$1.png" "$2"; }
adb install "$2"; look android-new-first before "$3"; sleep 5; adb shell am force-stop $app; adb uninstall $app; adb install "$1"; look android-before before "$3"; adb exec-out screencap -p > "$3/android-screen.png"
sleep 5; adb shell am force-stop $app; adb install -r "$2"; look android-updated updated "$3"
sleep 5; adb shell am force-stop $app; look android-again again "$3"
printf 'a model' > /tmp/mine.vrm; adb push /tmp/mine.vrm /sdcard/Download/mine.vrm; adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/mine.vrm >/dev/null
node "$here/pick.mjs" 9333 "$3"
node "$here/../backup.mjs" 9333 "$3" android
adb shell input keyevent BACK; sleep 2; adb shell pidof $app >/dev/null; echo "Back leaves without a crash"
if adb logcat -d | grep -E "FATAL EXCEPTION" -A8 | grep "$app"; then exit 1; fi
