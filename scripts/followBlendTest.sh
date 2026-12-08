#!/bin/sh
# A wave or drink after a far reach: no pop in the body between frames (ticket 06b).
set -e
cd "$(dirname "$0")/.."
mkdir -p .check
node_modules/.bin/esbuild scripts/followBlendTest.ts --bundle --platform=node --outfile=.check/followBlendTest.js --log-level=warning
node .check/followBlendTest.js
