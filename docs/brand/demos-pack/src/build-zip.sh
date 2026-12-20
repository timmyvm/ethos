#!/usr/bin/env bash
# Builds Demos-art-pack.zip from this folder: copies our own current art into
# reference/current-demos (not committed, it duplicates assets/), then zips
# everything but src/ under a top-level Demos-art-pack folder.
# Usage: bash docs/brand/demos-pack/src/build-zip.sh <out.zip>
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
repo="$(cd "$here/../../.." && pwd)"
out="${1:?usage: build-zip.sh <out.zip>}"
mkdir -p "$here/reference/current-demos"
cp "$repo"/assets/demos-*.png "$here/reference/current-demos/"
cp "$repo/docs/brand/demos-current-sheet.jpg" "$here/reference/current-demos/"
# Keep the zip small enough to attach: the poses at 768px are plenty for reference.
mogrify -resize "768x768>" -strip "$here"/reference/current-demos/demos-*.png
tmp="$(mktemp -d)"
mkdir "$tmp/Demos-art-pack"
(cd "$here" && tar --exclude=./src -cf - .) | (cd "$tmp/Demos-art-pack" && tar -xf -)
rm -f "$out"
(cd "$tmp" && zip -qr -X "$out" Demos-art-pack)
rm -rf "$tmp"
unzip -tq "$out"
ls -l "$out"
