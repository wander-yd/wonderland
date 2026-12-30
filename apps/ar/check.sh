#!/bin/bash
# apps/ar/check.sh <debug apk> <Google Play Services for AR, for emulators>: on a running emulator whose back camera is the virtual room.
# First without Google's AR, as on a phone that has none; then with it, while the emulator plays its own walk past a table and over the floor.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); app=app.wonderland.ar; adb logcat -c || true
page() { pid=$(adb shell pidof $app); adb forward tcp:9334 "localabstract:webview_devtools_remote_$pid" >/dev/null; node "$here/check.mjs" 9334 "$@"; }
# The picture goes into the log, small: files of a workflow can't be fetched from everywhere.
shot() { adb exec-out screencap -p > "$1.png"; python3 -c 'import PIL' 2>/dev/null || pip install -q pillow --break-system-packages; python3 -c 'import sys, io, base64; from PIL import Image; i = Image.open(sys.argv[1] + ".png").convert("RGB"); i.thumbnail((700, 900)); b = io.BytesIO(); i.save(b, "JPEG", quality=70); print("PICTURE", sys.argv[1], base64.b64encode(b.getvalue()).decode())' "$1"; }
wrong() { shot wrong || true; adb logcat -d | grep -vE "AppsFilter" | grep -vE "IMU buffer|logging_helper|event_provider|android_sensors|Callback list|Davey|EGL_emul|Choreographer" | grep -E "AndroidRuntime|FATAL|amera|^\S+ \S+ +$(adb shell pidof $app || echo none) " | tail -120 | cut -c1-400; exit 1; }
adb shell settings put global hide_error_dialogs 1; adb shell settings put secure immersive_mode_confirmations confirmed      # the emulator is slow, and Android says so over the picture
# The virtual room's camera comes some time after the rest of the phone.
cameras() { adb shell dumpsys media.camera | grep -m1 "Number of camera devices"; }
for i in $(seq 30); do cameras | grep -q ": 0" || break; sleep 2; done; cameras; adb shell dumpsys media.camera | grep -iE "device [0-9@/a-z.]+.*(static|open|info)|timestampSource" -A1 | head; grep -i camera ~/.android/avd/*.avd/{config,hardware-qemu}.ini || true
if cameras | grep -q ": 0"; then adb shell getprop | grep -i camera; adb logcat -d | grep -i camera | grep -v AppsFilter | tail -60 | cut -c1-300; exit 1; fi
adb install "$1"; adb shell pm grant $app android.permission.CAMERA
adb shell am start -W -n $app/.ArActivity; sleep 6; page ready || wrong; shot first
page without || wrong; shot without
adb shell am force-stop $app; adb install "$2"
adb shell am start -W -n $app/.ArActivity; sleep 4; page ready || wrong; page on || wrong
walk=$ANDROID_HOME/emulator/resources/macros/Track_horizontal_plane; ls "$walk"; adb emu automation play "$walk" || adb emu help automation || true
# The clock of the emulator's camera runs minutes behind that of its sensors (seen on 12 and 13), so ARCore finds no floor here. Should that be mended one day, this tries it.
if page put; then shot put; sleep 4; shot later; else echo "NOT TRIED: finding the floor and standing on it. Only a real phone shows that."; shot room; fi; page state
# Away and back: the camera is let go and taken again.
adb shell input keyevent HOME; sleep 3; adb shell am start -W -n $app/.ArActivity; sleep 4; page back || wrong; shot back
adb shell input keyevent BACK; sleep 2; page left || wrong
if adb logcat -d | grep -E "FATAL EXCEPTION|Fatal signal" -A8 | grep "$app"; then wrong; fi
