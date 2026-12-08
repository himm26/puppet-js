#!/bin/sh
# usage: plugins/stage-moves/smoke.sh
set -e
cd "$(dirname "$0")/../.."
mkdir -p .check
node_modules/.bin/esbuild plugins/stage-moves/smoke.ts --bundle --platform=node --outfile=.check/stageMoves.js --log-level=warning --define:process.env.NODE_ENV='"production"'
node .check/stageMoves.js
