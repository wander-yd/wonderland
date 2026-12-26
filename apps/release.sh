#!/bin/bash
# apps/release.sh <commit or branch> <output folder>
# Makes the Android and Windows apps from one commit: the one the website is deployed from. The version is in its package.json.
#   Wonderland-<version>-unsigned.apk  still needs its signature, on Andrew's laptop (android/Sign.java)
#   Wonderland-<version>.exe           ready
# Set VERSION for a trial build with another number. Needs: see android/build.sh, and the .NET SDK 8 (apt-get install dotnet-sdk-8.0)
set -euo pipefail
rev=$(git rev-parse "$1^{commit}"); mkdir -p "$2"; out=$(cd "$2" && pwd)
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
git archive "$rev" | tar x -C "$work"
v=${VERSION:-$(node -p 'JSON.parse(require("fs").readFileSync(process.argv[1])).version' "$work/package.json")}
[[ $v =~ ^[0-9]+\.[0-9]{1,2}\.[0-9]{1,2}$ ]] || { echo "the version must look like 1.2.0, not $v"; exit 1; }
mkdir "$work/house"; mv "$work"/{index.html,src,sounds,vendor} "$work/house/"
"$work/apps/android/build.sh" "$work/house" "$v" "$out/Wonderland-$v-unsigned.apk" ${DEBUG_APK:+debug} & apk=$!
(cd "$work/house" && find . -type f -printf '%P\n' | sort | python3 -c '
import sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED) as z:
  for f in sys.stdin.read().split("\n"):
    if f: z.write(f)' "$work/house.zip")
dotnet build "$work/apps/windows" -c Release -v quiet -nologo -p:Version="$v" -p:InformationalVersion="$v+${rev:0:7}" -p:HouseZip="$work/house.zip" -o "$work/exe"
cp "$work/exe/Wonderland.exe" "$out/Wonderland-$v.exe"
wait $apk
echo "$v $rev" > "$out/from.txt"; (cd "$out" && sha256sum "Wonderland-$v"*); echo "both from $rev"
