#!/bin/bash
# Trial, not for main: does the phone's app remember the programs it made? On a running emulator. android.sh <apk>
app=app.wonderland.home; adb root; sleep 3; adb wait-for-device; adb install "$1"; adb shell dumpsys webviewupdate | grep -i "current webview" 
for i in 1 2 3; do
  echo; echo "== opening $i"; adb shell am start -W -n $app/.HouseActivity | grep -i time; sleep 4; pid=$(adb shell pidof $app); adb forward tcp:9333 "localabstract:webview_devtools_remote_$pid"; node research/marks.mjs 9333
  sleep 6; adb shell "for p in /data/data/$app /data/user_de/0/$app; do find \$p -type d | grep -iE 'gpu|shader|graphite|code.?cache|gr_|opengl' | while read d; do du -s \"\$d\"; done; done"
  adb shell "find /data/data/$app /data/user_de/0/$app -type f -size +60k | head -20 | while read f; do ls -la \"\$f\"; done"; adb shell am force-stop $app; sleep 4
done; exit 0
