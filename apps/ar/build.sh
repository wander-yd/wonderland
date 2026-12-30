#!/bin/bash
# apps/ar/build.sh <output.apk> <key.p12, password "wonderland-trial">: the AR trial for a phone. Not part of a release.
# The key is only for this trial; it is made when it isn't there. A phone takes a newer trial only from the same key. Needs the same as apps/android/build.sh, and apksigner.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); top=$(cd "$here/../.." && pwd); out=$(realpath -m "$1"); key=$(realpath -m "$2"); v=$(git -C "$top" rev-list --count HEAD)
: "${ANDROID_JAR:=$HOME/.cache/wonderland/android-all-14.jar}"
if [ ! -f "$ANDROID_JAR" ]; then mkdir -p "$(dirname "$ANDROID_JAR")"; curl -sSfL --retry 6 --retry-all-errors --retry-delay 5 -o "$ANDROID_JAR.part" https://repo1.maven.org/maven2/org/robolectric/android-all/14-robolectric-10818077/android-all-14-robolectric-10818077.jar; mv "$ANDROID_JAR.part" "$ANDROID_JAR"; fi
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT; mkdir -p "$work/assets/house" "$work/classes" "$work/gen"
# All the code, but only Daisy's own model: the rest of the house is not needed.
(cd "$top"; find src -name '*.js' ! -name '*-light.js' ! -name '*-off.js'; find src/ar src/daisy-home src/finish src/face src/wardrobe -type f ! -name '*.js' ! -path '*/pictures/*'; find vendor/three -type f) | sort -u | (cd "$top" && xargs cp --parents -t "$work/assets/house")
aapt package -f -m -J "$work/gen" -M "$here/AndroidManifest.xml" -S "$here/res" -I "$ANDROID_JAR"
javac -nowarn -Xlint:-options --release 8 -cp "$ANDROID_JAR" -d "$work/classes" "$here"/java/app/wonderland/ar/*.java $(find "$work/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$work/classes.dex" "$work/classes"
aapt package -f -M "$here/AndroidManifest.xml" -S "$here/res" -A "$work/assets" -I "$ANDROID_JAR" --min-sdk-version 28 --target-sdk-version 35 --version-code "$v" --version-name "trial-$v" -F "$work/a.apk"
(cd "$work" && aapt add a.apk classes.dex >/dev/null); zipalign -f -p 4 "$work/a.apk" "$work/b.apk"; mkdir -p "$(dirname "$out")" "$(dirname "$key")"
[ -f "$key" ] || keytool -genkeypair -keystore "$key" -storetype PKCS12 -storepass wonderland-trial -alias t -keyalg RSA -keysize 2048 -validity 10000 -dname CN=wonderland-trial 2>/dev/null
apksigner sign --ks "$key" --ks-pass pass:wonderland-trial --out "$out" "$work/b.apk"; apksigner verify "$out"; rm -f "$out.idsig"; ls -l "$out"
