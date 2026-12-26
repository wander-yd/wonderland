#!/bin/bash
# Makes the speed test folder: bash tools/speed-test/build.sh <folder>. The tracker (MediaPipe, Apache 2.0) and its models are fetched, not kept in the repository.
set -e
me=$(cd "$(dirname "$0")" && pwd); mkdir -p "$1/mediapipe" "$1/models"; out=$(cd "$1" && pwd); tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
cp "$me/index.html" "$me/speed.js" "$me/person.jpg" "$out/"
curl -sSf --retry 3 -o "$tmp/p.tgz" https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-1.5.0.tgz && tar xzf "$tmp/p.tgz" -C "$tmp"
cp "$tmp/package/"{vision_bundle.mjs,LICENSE,NOTICE} "$tmp/package/wasm/vision_wasm_internal."{js,wasm} "$out/mediapipe/"
m=https://storage.googleapis.com/mediapipe-models
curl -sSf --retry 3 -o "$out/models/face.task" $m/face_landmarker/face_landmarker/float16/1/face_landmarker.task
curl -sSf --retry 3 -o "$out/models/pose.task" $m/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
curl -sSf --retry 3 -o "$out/models/hand.task" $m/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
du -sh "$out"
