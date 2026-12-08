#!/bin/sh
# Direct test of math.hull (ties, duplicates, collinear). Run by scripts/check.sh.
set -e
cd "$(dirname "$0")/.."
mkdir -p .check
node_modules/.bin/esbuild scripts/hullTest.ts --bundle --platform=node --outfile=.check/hullTest.js --log-level=warning
node .check/hullTest.js
