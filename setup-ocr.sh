#!/bin/sh
set -eu
cd "$(dirname "$0")"
npm install --no-save --package-lock=false --ignore-scripts tesseract.js@6.0.1 tesseract.js-core@6.0.0 @tesseract.js-data/por@1.0.0
D=src/main/resources/static/ocr
mkdir -p "$D"
cp node_modules/tesseract.js/dist/tesseract.min.js node_modules/tesseract.js/dist/worker.min.js "$D/"
cp node_modules/tesseract.js-core/*.wasm* "$D/"
find node_modules/@tesseract.js-data/por -name por.traineddata.gz | head -1 | xargs -I '{}' cp '{}' "$D/por.traineddata.gz"
test -s "$D/por.traineddata.gz"
