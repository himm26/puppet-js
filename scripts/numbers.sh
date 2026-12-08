#!/bin/sh
# The numbers test. usage: scripts/numbers.sh [record]   (see the top of scripts/numbers.ts)
set -e
cd "$(dirname "$0")/.."
mkdir -p .check
node_modules/.bin/esbuild scripts/numbers.ts --bundle --platform=node --outfile=.check/numbers.js --log-level=warning --define:process.env.NODE_ENV='"production"'
node .check/numbers.js "$@"
