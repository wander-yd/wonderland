#!/bin/bash
# apps/android/trial/check.sh <signed debug apk> <pictures folder>: on a running emulator. Sends both out over the launcher and touches them as a finger does.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd); app=app.wonderland.pettrial; mkdir -p "$2"; bad=0
ok() { echo "ok: $1"; }; fault() { echo "FAULT: $1"; bad=1; }
frame() { adb shell dumpsys window windows | tr -d '\r' | awk -v n="Wonderland $1}" 'index($0, n) && /Window #/ {on=1} on && /frame=/ {match($0, / frame=\[[-0-9]+,[-0-9]+\]\[[-0-9]+,[-0-9]+\]/); s=substr($0, RSTART+7, RLENGTH-7); gsub(/[^-0-9]+/, " ", s); print s; exit}'; }
ask() { node "$here/ask.mjs" 9444 "$@"; }
until_() { local what=$1 n=$2; shift 2; for ((i = 0; i < n; i++)); do if "$@" >/dev/null 2>&1; then ok "$what ($i s)"; return 0; fi; sleep 1; done; fault "$what: not within $n s"; return 1; }
# Seen: her window is there and takes touches. Hidden, it is see-through and lets them pass.
flags() { adb shell dumpsys window windows | tr -d '\r' | grep -A8 "Window #.*Wonderland $1}" | grep ' fl='; }
big() { flags "$1" | grep -vq NOT_TOUCHABLE || return 1; read -r l t r b <<< "$(frame "$1")"; [ $((${r:-0} - ${l:-0})) -gt 50 ]; }; small() { flags "$1" | grep -q NOT_TOUCHABLE; }
# Where she is, and a point of her that is on the screen, for a finger: x, y.
still() { read -r l t r b <<< "$(frame "$1")"; x=$(((l + r) / 2)); [ $x -gt 1020 ] && x=1020; [ $x -lt 60 ] && x=60; y=$(((t + b) / 2)); }
is() { [ "$(ask "$1" 'desk.mind.state')" = "$2" ]; }
picture() { adb exec-out screencap -p > "$2/$1.png"; python3 - "$2/$1.png" "$1" <<'P'
import sys, io, base64
from PIL import Image
i = Image.open(sys.argv[1]).convert('RGB'); i.thumbnail((360, 800)); b = io.BytesIO(); i.save(b, 'JPEG', quality=70); print('PICTURE', sys.argv[2], base64.b64encode(b.getvalue()).decode())
P
}
at_() { adb shell cat /sdcard/ui.xml | tr -d '\r' | grep -o "$1[^>]*bounds=\"[^\"]*\"" | grep -o '\[[0-9,]*\]\[[0-9,]*\]' | head -1 | tr '][,' '   '; }
# Right after its start Android is still busy with itself for a minute or so. What is asked of it then comes late or not at all, and the launcher "isn't responding".
idle() { adb shell 'read -r _ a b c d e < /proc/stat; sleep 3; read -r _ f g h i j < /proc/stat; echo $a $b $c $d $f $g $h $i' | tr -d '\r' | { read -r a b c d f g h i; echo $(((i - d) * 100 / (f + g + h + i - a - b - c - d + 1))); }; }
calm() { local n=0 i free; for ((i = 1; i <= 40; i++)); do free=$(idle); [ "${free:-0}" -ge 60 ] && n=$((n + 1)) || n=0; [ $n -ge 2 ] && break; done; echo "$1: $free % of the processor is free after $i looks"; }
# "isn't responding" lies over the button: that is told to wait first. A tap can get lost just after it, so the words on the button must change, or it is pressed again. But late is not lost, and a second press calls her home: so it gets some looks first.
press() {
  local at i a c d e words='' now='' looks=0
  for ((i = 0; i < 30; i++)); do
    if adb shell uiautomator dump /sdcard/ui.xml 2>&1 | grep -q dumped; then
      at=$(at_ 'resource-id="android:id/aerr_wait"'); if [ -n "$at" ]; then echo 'something is not responding: wait'; read -r a c d e <<< "$at"; adb shell input tap $(((a + d) / 2)) $(((c + e) / 2)); sleep 3; continue; fi
      now=$(adb shell cat /sdcard/ui.xml | tr -d '\r' | grep -o "text=\"[^\"]*\"[^>]*content-desc=\"$1\"" | head -1 | cut -d'"' -f2)
      [ -n "$words" ] && [ -n "$now" ] && [ "$now" != "$words" ] && return
      [ $looks -gt 0 ] && { looks=$((looks - 1)); sleep 1; continue; }
      at=$(at_ "content-desc=\"$1\""); if [ -n "$at" ]; then words=$now; looks=5; read -r a c d e <<< "$at"; adb shell input tap $(((a + d) / 2)) $(((c + e) / 2)); fi
    fi; sleep 2
  done; fault "the button $1 does nothing"
}

# The emulator has no graphics card: one picture takes it about as long as ten take a phone, and with ten a second nothing else gets on. So here she draws one a second, and from her first picture on: the page is told as soon as it is there.
slow() { ask "$1" 'Object.defineProperty(desk.mind, "wait", { value: 1000, configurable: true }); "one picture a second"'; }
from_the_start() { (for ((i = 0; i < 240; i++)); do adb forward tcp:9444 "localabstract:webview_devtools_remote_$(adb shell pidof $app | tr -d '\r')"; slow "$1" && break; sleep 0.5; done) >/dev/null 2>&1 & }

calm 'Android has started'; adb install "$1"; adb shell appops set $app SYSTEM_ALERT_WINDOW allow; adb shell pm grant $app android.permission.POST_NOTIFICATIONS; adb shell am start -W -n $app/.TrialActivity; sleep 3; calm 'the page is open'; picture trial-page "$2"
from_the_start daisy; press daisy; until_ 'Daisy is out' 90 big daisy; adb forward tcp:9444 "localabstract:webview_devtools_remote_$(adb shell pidof $app | tr -d '\r')"
slow daisy; sleep 5; ask daisy '(() => { const c = document.querySelector("canvas"), g = c.getContext("webgl2"), p = new Uint8Array(4); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p); const t = performance.now(); g.clear(g.DEPTH_BUFFER_BIT); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p); return [c.width, c.height, "an empty round trip", Math.round(performance.now() - t), "ms"].join(" "); })()'
adb shell input keyevent HOME; sleep 4; read -r l t r b <<< "$(frame daisy)"; echo "Daisy at $l,$t to $r,$b; $(adb shell wm size)"; picture phone "$2"
# What Android and the page know about her, for when a picture shows nothing.
why() {
  adb shell dumpsys window windows | tr -d '\r' | grep -A40 "Window #.*Wonderland $1}" | grep -vE "^ *(m?Insets|mConfig|mFull|mLast)" | head -40 | cut -c1-300
  adb shell dumpsys SurfaceFlinger --list | grep -i "wonderland $1" ; ask "$1" 'JSON.stringify([document.visibilityState, devicePixelRatio, innerWidth, innerHeight, document.querySelector("canvas").getBoundingClientRect(), document.querySelector("canvas").width])'
  echo "PICTURE page-$1 $(ask "$1" 'const c = document.querySelector("canvas"), k = document.createElement("canvas"); k.width = c.width / 2; k.height = c.height / 2; const g = k.getContext("2d"); g.fillStyle = "#9ab"; g.fillRect(0, 0, 999, 999); g.drawImage(c, 0, 0, k.width, k.height); k.toDataURL("image/jpeg").split(",")[1]')"
  adb logcat -d | grep -iE "chromium|cr_|DeskPet|WindowManager.*wonderland|OpenGLRenderer|HWUI" | grep "$(adb shell pidof $app | tr -d '\r')" | tail -25 | cut -c1-260
}
shown() { python3 - "$2/phone.png" $l $t $r $b <<'P'
import sys
from PIL import Image
i = Image.open(sys.argv[1]).convert('RGB').crop(tuple(map(int, sys.argv[2:6]))); n = sum(1 for r, g, b in i.resize((90, 127)).getdata() if r > g + 25 and r > b + 8); print(n, 'red or brown points'); sys.exit(n < 150)
P
}
shown "$@" && ok 'she is to be seen on the screen' || { fault 'nothing to be seen'; why daisy; }
# Touched, she comes up from the bottom and waves; touched again she goes back.
still daisy; adb shell input tap $x $y; until_ 'a tap brings her out' 15 is daisy out; sleep 2; picture phone-wave "$2"
still daisy; echo "out at $l,$t to $r,$b"; [ "$b" -ge 2400 ] && [ "$t" -gt 1200 ] && ok 'she stands at the bottom' || fault 'she does not stand at the bottom'
adb shell input tap $x $((t + 200)); until_ 'a tap sends her back' 15 is daisy peek; sleep 2
# Dragged up along the edge, then over to the other one.
still daisy; adb shell input motionevent DOWN $x $y; for i in 1 2 3 4; do adb shell input motionevent MOVE $x $((y - 100 * i)); done; up() { read -r _ _ _ b2 <<< "$(frame daisy)"; [ $((b - b2)) -gt 360 ] && [ $((b - b2)) -lt 440 ]; }; until_ 'she follows the finger' 15 up
for i in 800 600 400 200; do adb shell input motionevent MOVE $i $((y - 400)); done; adb shell input motionevent UP 200 $((y - 400)); over() { read -r l2 _ r2 _ <<< "$(frame daisy)"; [ "$l2" -lt 0 ] && [ "$r2" -gt 60 ]; }; until_ 'she changes over to the other edge' 15 over; sleep 2; picture phone-held "$2"
# Beside her the launcher gets the touch: a long press on the empty wallpaper opens its menu, so only the focus is looked at here.
adb shell am start -W -n $app/.TrialActivity; sleep 2; from_the_start lotus; press lotus; until_ 'Lotus is out too' 90 big lotus; slow lotus; adb shell input keyevent HOME; sleep 5; picture phone-two "$2"
read -r l t r b <<< "$(frame daisy)"; read -r m _ _ _ <<< "$(frame lotus)"; echo "Daisy $l, Lotus $m"; [ $((l > m ? l - m : m - l)) -gt 100 ] && ok 'side by side' || fault 'one inside the other'
# What it costs, without a graphics card.
adb shell dumpsys meminfo $app | grep -E "TOTAL PSS" ; adb shell dumpsys meminfo | grep -iE "webview.*(sandboxed|render)|pettrial" | head -4; ask daisy 'desk.mind.doing'
# Screen off: she stops drawing. On again: she goes on.
adb shell input keyevent SLEEP; sleep 3; until_ 'she hides while the screen is off' 5 small daisy; adb shell input keyevent WAKEUP; adb shell wm dismiss-keyguard; until_ 'and is back' 10 big daisy
# An app over the whole screen, and the phone on its side.
adb shell settings put global policy_control 'immersive.full=*'; adb shell cmd window user-rotation lock 1 >/dev/null; adb shell am start -W -n com.android.settings/.Settings >/dev/null; until_ 'she hides when the phone lies on its side' 10 small daisy; picture phone-side "$2"
adb shell cmd window user-rotation lock 0 >/dev/null; adb shell input keyevent HOME; until_ 'and is back upright' 15 big daisy
# Held long: the button to go home.
sleep 3; still daisy; adb shell input swipe $x $y $x $y 1200; there() { [ -n "$(frame home)" ]; }; until_ 'the button comes' 8 there; read -r l t r b <<< "$(frame home)"; echo "the button: $l,$t to $r,$b"; adb shell input tap $(((l + r) / 2)) $(((t + b) / 2)); gone() { [ -z "$(frame daisy)" ]; }; until_ 'she went home' 8 gone; [ -n "$(frame lotus)" ] && ok 'Lotus stays' || fault 'Lotus went too'
still lotus; adb shell input swipe $x $y $x $y 1200; picture phone-home "$2"; sleep 5
adb shell am start -W -n $app/.TrialActivity >/dev/null; sleep 2; picture trial-page-later "$2"; press lotus; none() { ! adb shell dumpsys activity services $app | grep -q DeskService; }; until_ 'nothing goes on running' 10 none
adb logcat -d | grep -E "FATAL EXCEPTION" -A12 | grep -A12 "$app" && fault 'a crash'
exit $bad
