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
# Finding a hand: Google's MediaPipe and its hand model (Apache 2.0), what they need, and D8 to pack it all.
got=$HOME/.cache/wonderland/hands; mkdir -p "$got"; goo=https://dl.google.com/dl/android/maven2/com; cen=https://repo1.maven.org/maven2/com/google
fetch() { [ -f "$got/$1" ] || { curl -sSfL --retry 8 --retry-all-errors --retry-delay 5 -o "$got/$1.part" "$2" && mv "$got/$1.part" "$got/$1"; }; echo "$3  $got/$1" | sha256sum -c --quiet; }
fetch core.aar $goo/google/mediapipe/tasks-core/1.5.0/tasks-core-1.5.0.aar 4ea4ba0b16442161e1aefed42143ca0ba1fe95c1c34e4e35911444760dec1fef
fetch vision.aar $goo/google/mediapipe/tasks-vision/1.5.0/tasks-vision-1.5.0.aar e514e7220e07fe5b6ddced44759ffafe09a4daa8ff802b7111eb88c30507e0ae
fetch litert.aar $goo/google/ai/edge/litert/litert/2.4.2/litert-2.4.2.aar d57fc1475b85bad770c9cfd3cf6fecb75cb7d9b74029b9f1da3a7f9c314a9bd8
fetch hand.task https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1
fetch flogger.jar $cen/flogger/flogger/0.6/flogger-0.6.jar 3145669db60c7b1d63b4e1f7137ea1a5de6ea91c516a68e8cfdd25794d81b7c4
fetch flogger-system.jar $cen/flogger/flogger-system-backend/0.6/flogger-system-backend-0.6.jar af7f9f049c79f67941e1e47637b20634594788398aa0aabcddbc7af0af3df5b1
fetch guava.jar $cen/guava/guava/27.0.1-android/guava-27.0.1-android.jar caf0955aed29a1e6d149f85cfb625a89161b5cf88e0e246552b7ffa358204e28
fetch failure.jar $cen/guava/failureaccess/1.0.1/failureaccess-1.0.1.jar a171ee4c734dd2da837e4b16be9df4661afab72a41adaf31eb84dfdaf936ca26
fetch protobuf.jar $cen/protobuf/protobuf-javalite/4.26.1/protobuf-javalite-4.26.1.jar ae83d2b063988c4565462845269472ddc817117506b6e467a2c3222c96636829
fetch r8.jar $goo/android/tools/r8/8.13.25/r8-8.13.25.jar 0d4f2f68c4fcbc9434eff122f41feb6fb1d98efd2faa530cec1abacab1cea03d
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT; mkdir -p "$work/assets/house" "$work/classes" "$work/gen" "$work/ar" "$work/lib"; unzip -q "$ar" -d "$work/ar"
for a in core vision litert; do mkdir "$work/$a"; unzip -q "$got/$a.aar" classes.jar 'jni/*' -d "$work/$a" 2>/dev/null || true; done      # vision has no jni
zip -qd "$work/core/classes.jar" 'com/google/mediapipe/tasks/core/logging/TasksStatsLoggerFactory.class' 'com/google/mediapipe/tasks/core/logging/TasksStatsProtoLogger*' 'com/google/mediapipe/tasks/core/logging/RemoteLoggingClient*'      # it would report to Google; ours, in java/com/google, reports nothing
cp "$got/hand.task" "$work/assets/"; [ -z "${3:-}" ] || cp "$here/hand.jpg" "$work/assets/"
# All the code, but only Daisy's own model: the rest of the house is not needed.
(cd "$top"; find src -name '*.js' ! -name '*-light.js' ! -name '*-off.js'; find src/ar src/daisy-home src/finish src/face src/wardrobe -type f ! -name '*.js' ! -path '*/pictures/*'; find vendor/three -type f) | sort -u | (cd "$top" && xargs cp --parents -t "$work/assets/house")
# x86_64 is for the emulator, and only in a debug build.
for a in arm64-v8a armeabi-v7a ${3:+x86_64}; do mkdir -p "$work/lib/$a"; cp "$work/ar/jni/$a/"*.so "$work/core/jni/$a/"*.so "$work/litert/jni/$a/"*.so "$work/lib/$a/"; done
parts=(-M "$here/AndroidManifest.xml" -S "$here/res" -S "$work/ar/res" --auto-add-overlay --extra-packages com.google.ar.core -I "$ANDROID_JAR")
aapt package -f -m -J "$work/gen" "${parts[@]}"
jars=("$work/ar/classes.jar" "$work/core/classes.jar" "$work/vision/classes.jar" "$work/litert/classes.jar" "$got"/{flogger,flogger-system,guava,failure,protobuf}.jar)
javac -nowarn -Xlint:-options --release 8 -cp "$ANDROID_JAR:$(IFS=:; echo "${jars[*]}")" -d "$work/classes" $(find "$here/java" -name '*.java') $(find "$work/gen" -name '*.java')
java -cp "$got/r8.jar" com.android.tools.r8.D8 --release --min-api 28 --lib "$ANDROID_JAR" --output "$work" $(find "$work/classes" -name '*.class') "${jars[@]}" 2>&1 | grep -iE "^error|exception" && exit 1
aapt package -f -0 task "${parts[@]}" -A "$work/assets" ${3:+--debug-mode} --min-sdk-version 28 --target-sdk-version 35 --version-code "$v" --version-name "trial-$v" -F "$work/a.apk"
(cd "$work" && aapt add a.apk classes*.dex lib/*/*.so >/dev/null); zipalign -f -p 4 "$work/a.apk" "$work/b.apk"; mkdir -p "$(dirname "$out")" "$(dirname "$key")"
[ -f "$key" ] || keytool -genkeypair -keystore "$key" -storetype PKCS12 -storepass wonderland-trial -alias t -keyalg RSA -keysize 2048 -validity 10000 -dname CN=wonderland-trial 2>/dev/null
apksigner sign --ks "$key" --ks-pass pass:wonderland-trial --out "$out" "$work/b.apk"; apksigner verify "$out"; rm -f "$out.idsig"; ls -l "$out"
