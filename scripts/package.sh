#!/usr/bin/env bash
# Builds the web UI and packs the app (without node_modules) into dist/FeemStudio.zip. Prints the zip path last.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
npm run build >/dev/null
STAGE="$(mktemp -d)/FeemStudio"
mkdir -p "$STAGE"
git ls-files -z --cached --others --exclude-standard | grep -zv '^tests/' | xargs -0 -I{} cp --parents {} "$STAGE/"
mkdir -p "$STAGE/dist"
cp -R dist/web "$STAGE/dist/web"
rm -f dist/FeemStudio.zip
(cd "$(dirname "$STAGE")" && zip -qr - FeemStudio) > dist/FeemStudio.zip
echo "$(pwd)/dist/FeemStudio.zip"
