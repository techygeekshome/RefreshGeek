#!/usr/bin/env bash
# Builds the release packages into dist/.
#   RefreshGeek.zip          Chrome, Edge, Brave, Opera, Vivaldi (unzip, then Load unpacked)
#   RefreshGeek-chrome.zip   same files, named for Chrome users
#   RefreshGeek-edge.zip     same files, named for Edge users
#   RefreshGeek-firefox.zip  Firefox package (Firefox manifest, files at the root)
set -euo pipefail
cd "$(dirname "$0")"
FILES="links.js background.js popup.html popup.css popup.js picker.js sites.html sites.js icons"
OUT=dist; TMP=$(mktemp -d)
mkdir -p "$OUT"
rm -f "$OUT"/RefreshGeek*.zip

mkdir "$TMP/refreshgeek"
cp -r $FILES manifest.json LICENSE "$TMP/refreshgeek/"
(cd "$TMP" && zip -qr -X pkg.zip refreshgeek)
for n in RefreshGeek RefreshGeek-chrome RefreshGeek-edge; do cp "$TMP/pkg.zip" "$OUT/$n.zip"; done

mkdir "$TMP/ff"
cp -r $FILES LICENSE "$TMP/ff/"
cp manifest.firefox.json "$TMP/ff/manifest.json"
(cd "$TMP/ff" && zip -qr -X ../ff.zip .)
cp "$TMP/ff.zip" "$OUT/RefreshGeek-firefox.zip"

rm -r "$TMP"
ls -l "$OUT"
