#!/bin/sh
set -eu
mkdir -p dist
cp -R public/. dist/
cp server.js run.sh package.json dist/
chmod 755 dist/run.sh

for file in index.html server.js run.sh package.json pack/index.json pack/images.pack; do
  if [ ! -f "dist/$file" ]; then
    echo "Missing runtime file: dist/$file" >&2
    exit 1
  fi
done
