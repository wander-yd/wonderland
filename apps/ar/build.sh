#!/bin/bash
# apps/ar/build.sh <output.apk> <key.p12, password "wonderland-trial"> [debug]: the AR trial for a phone. Not part of a release.
# The key is only for this trial; it is made when it isn't there. A phone takes a newer trial only from the same key. Needs the same as apps/android/build.sh, and apksigner.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); top=$(cd "$here/../.." && pwd); out=$(realpath -m "$1"); key=$(realpath -m "$2"); v=$(git -C "$top" rev-list --count HEAD)
: "${ANDROID_JAR:=$HOME/.cache/wonderland/android-all-14.jar}"
if [ ! -f "$ANDROID_JAR" ]; then mkdir -p "$(dirname "$ANDROID_JAR")"; curl -sSfL --retry 6 --retry-all-errors --retry-delay 5 -o "$ANDROID_JAR.part" https://repo1.maven.org/maven2/org/robolectric/android-all/14-robolectric-10818077/android-all-14-robolectric-10818077.jar; mv "$ANDROID_JAR.part" "$ANDROID_JAR"; fi
# Google's AR library, from their own Maven. Its terms: https://developers.google.com/ar/develop/terms
ar=$HOME/.cache/wonderland/arcore-1.58.0.aar
if [ ! -f "$ar" ]; then curl -sSfL --retry 6 --retry-all-errors --retry-delay 5 -o "$ar.part" https://dl.google.com/dl/android/maven2/com/google/ar/core/1.58.0/core-1.58.0.aar; mv "$ar.part" "$ar"; fi
echo "250533f8e8a3190db715bdb704ae6c757d3fe9dac094690c35351d98ddc4a567  $ar" | sha256sum -c --quiet
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT; mkdir -p "$work/assets/house" "$work/classes" "$work/gen" "$work/ar" "$work/lib"; unzip -q "$ar" -d "$work/ar"
# All the code, but only Daisy's own model: the rest of the house is not needed.
(cd "$top"; find src -name '*.js' ! -name '*-light.js' ! -name '*-off.js'; find src/ar src/daisy-home src/finish src/face src/wardrobe -type f ! -name '*.js' ! -path '*/pictures/*'; find vendor/three -type f) | sort -u | (cd "$top" && xargs cp --parents -t "$work/assets/house")
# x86_64 is for the emulator, and only in a debug build.
for a in arm64-v8a armeabi-v7a ${3:+x86_64}; do mkdir -p "$work/lib/$a"; cp "$work/ar/jni/$a/libarcore_sdk_jni.so" "$work/lib/$a/"; done
parts=(-M "$here/AndroidManifest.xml" -S "$here/res" -S "$work/ar/res" --auto-add-overlay --extra-packages com.google.ar.core -I "$ANDROID_JAR")
aapt package -f -m -J "$work/gen" "${parts[@]}"
javac -nowarn -Xlint:-options --release 8 -cp "$ANDROID_JAR:$work/ar/classes.jar" -d "$work/classes" "$here"/java/app/wonderland/ar/*.java $(find "$work/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=28 --output="$work/classes.dex" "$work/classes" "$work/ar/classes.jar"
aapt package -f "${parts[@]}" -A "$work/assets" ${3:+--debug-mode} --min-sdk-version 28 --target-sdk-version 35 --version-code "$v" --version-name "trial-$v" -F "$work/a.apk"
(cd "$work" && aapt add a.apk classes.dex lib/*/*.so >/dev/null); zipalign -f -p 4 "$work/a.apk" "$work/b.apk"; mkdir -p "$(dirname "$out")" "$(dirname "$key")"
[ -f "$key" ] || keytool -genkeypair -keystore "$key" -storetype PKCS12 -storepass wonderland-trial -alias t -keyalg RSA -keysize 2048 -validity 10000 -dname CN=wonderland-trial 2>/dev/null
apksigner sign --ks "$key" --ks-pass pass:wonderland-trial --out "$out" "$work/b.apk"; apksigner verify "$out"; rm -f "$out.idsig"; ls -l "$out"
