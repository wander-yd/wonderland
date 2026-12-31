#!/bin/bash
# apps/android/trial/build.sh <number, 1 and up> <output.apk> [debug]     run from the top folder
# The small app that only tries the characters over other apps (DeskPet.java, src/desk/phone.js). Not part of a release. Unsigned: any test key will do, never the one of Wonderland.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); top=$(cd "$here/../../.." && pwd); out=$(realpath -m "$2")
: "${ANDROID_JAR:=$HOME/.cache/wonderland/android-all-14.jar}"
if [ ! -f "$ANDROID_JAR" ]; then mkdir -p "$(dirname "$ANDROID_JAR")"; curl -sSfL --retry 6 --retry-all-errors --retry-delay 5 -o "$ANDROID_JAR.part" https://repo1.maven.org/maven2/org/robolectric/android-all/14-robolectric-10818077/android-all-14-robolectric-10818077.jar; mv "$ANDROID_JAR.part" "$ANDROID_JAR"; fi
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT; mkdir -p "$work/assets/house" "$work/classes"
# Only what the two figures need: the modules, and the files that lie beside theirs.
(cd "$top" && { find src vendor/three vendor/three-vrm -name '*.js' ! -name '*-light.js' ! -name '*-off.js' ! -name light-data.js; find src/desk src/daisy-home src/lotus src/finish src/people src/wardrobe -type f ! -name '*.js'; } | sort -u | tar c -T -) | tar x -C "$work/assets/house"
javac -nowarn -Xlint:-options --release 8 -cp "$ANDROID_JAR" -d "$work/classes" "$top"/apps/android/java/app/wonderland/home/*.java "$here"/java/app/wonderland/pettrial/*.java
dalvik-exchange --dex --min-sdk-version=26 --output="$work/classes.dex" "$work/classes"
aapt package -f -M "$here/AndroidManifest.xml" -S "$top/apps/android/res" -A "$work/assets" -I "$ANDROID_JAR" ${3:+--debug-mode} --min-sdk-version 28 --target-sdk-version 35 --version-code "$1" --version-name "0.$1" -F "$work/a.apk"
(cd "$work" && aapt add a.apk classes.dex >/dev/null); mkdir -p "$(dirname "$out")"; zipalign -f -p 4 "$work/a.apk" "$out"
