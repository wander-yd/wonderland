#!/bin/bash
# apps/android/build.sh <house folder> <version, like 1.2.0> <output.apk> [debug]
# Makes the APK without a signature. A phone only installs a signed one: see Sign.java. "debug" lets tests look inside.
# Needs a JDK, and on Ubuntu: apt-get install aapt zipalign dalvik-exchange
# android.jar comes from Maven Central (org.robolectric:android-all). Set ANDROID_JAR to use another.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); house=$(cd "$1" && pwd); name=$2; out=$(realpath -m "$3")
IFS=. read -r a b c <<< "$name"; code=$((a * 10000 + b * 100 + c))      # must go up with every release; 1.0 was number 1
: "${ANDROID_JAR:=$HOME/.cache/wonderland/android-all-14.jar}"
if [ ! -f "$ANDROID_JAR" ]; then mkdir -p "$(dirname "$ANDROID_JAR")"; curl -sSfL --retry 6 --retry-all-errors --retry-delay 5 -o "$ANDROID_JAR.part" https://repo1.maven.org/maven2/org/robolectric/android-all/14-robolectric-10818077/android-all-14-robolectric-10818077.jar; mv "$ANDROID_JAR.part" "$ANDROID_JAR"; fi
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
mkdir -p "$work/assets" "$work/classes"; cp -r "$house" "$work/assets/house"
javac -nowarn -Xlint:-options --release 8 -cp "$ANDROID_JAR" -d "$work/classes" "$here"/java/app/wonderland/home/*.java
dalvik-exchange --dex --min-sdk-version=26 --output="$work/classes.dex" "$work/classes"
aapt package -f -M "$here/AndroidManifest.xml" -S "$here/res" -A "$work/assets" -I "$ANDROID_JAR" ${4:+--debug-mode} \
  --min-sdk-version 28 --target-sdk-version 35 --version-code "$code" --version-name "$name" -F "$work/a.apk"
(cd "$work" && aapt add a.apk classes.dex >/dev/null)
mkdir -p "$(dirname "$out")"; zipalign -f -p 4 "$work/a.apk" "$out"
