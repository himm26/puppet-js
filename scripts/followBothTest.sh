#!/bin/sh
# Both arms reaching the same point: Follow's sum stays within what one arm may ask (ticket 06a).
set -e
cd "$(dirname "$0")/.."
mkdir -p .check
node_modules/.bin/esbuild scripts/followBothTest.ts --bundle --platform=node --outfile=.check/followBothTest.js --log-level=warning
node .check/followBothTest.js
