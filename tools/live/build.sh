#!/bin/bash
# The house with the camera page, as a folder for Windows to start with a double-click: bash tools/live/build.sh <zip> [folder of tools/speed-test/build.sh]
# The tracker (MediaPipe) and its models are fetched when no folder is given.
set -e
me=$(cd "$(dirname "$0")" && pwd); repo=$(cd "$me/../.." && pwd); zip=$(realpath -m "$1"); t=$(mktemp -d); trap 'rm -rf "$t"' EXIT; got=${2:-$t/got}; [ -n "$2" ] || bash "$repo/tools/speed-test/build.sh" "$got" > /dev/null
name=house-$(git -C "$repo" rev-parse --short HEAD); mkdir -p "$t/out/$name"; git -C "$repo" archive HEAD index.html src vendor sounds camera | tar x -C "$t/out/$name"; cp -r "$got/mediapipe" "$got/models" "$t/out/$name/camera/"
python3 - "$me" "$t/out" "$name" "$zip" <<'P'
import pathlib, sys, zipfile
me, out = map(pathlib.Path, sys.argv[1:3]); name, zip = sys.argv[3:]; crlf = lambda s: s.replace('\r\n', '\n').replace('\n', '\r\n').encode()
(out / 'server.ps1').write_bytes(b'\xef\xbb\xbf' + crlf((me / 'server.ps1').read_text('utf-8')))   # Windows PowerShell needs the mark to read Chinese
(out / '鏡頭動捕 Live.bat').write_bytes(crlf('@echo off\ntitle Wonderland live\npowershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"\nif errorlevel 1 pause\n')); (out / 'current.txt').write_bytes((name + '\r\n').encode())
with zipfile.ZipFile(zip, 'w', zipfile.ZIP_DEFLATED) as z:
  for f in sorted(out.rglob('*')):
    if f.is_file(): z.write(f, f.relative_to(out).as_posix())
P
ls -la "$zip"
