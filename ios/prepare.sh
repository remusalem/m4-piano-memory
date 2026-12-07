#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p Web
cp ../index.html Web/index.html
for f in manifest.webmanifest icon.svg sw.js; do
  if [ -f "../$f" ]; then cp "../$f" "Web/$f"; fi
done
xcodegen generate
