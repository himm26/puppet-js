#!/bin/sh
# Frame cost, minimum cpu time over many passes, with the spread. usage: scripts/bench.sh [passes]
cd "$(dirname "$0")/.."
mkdir -p .check
node_modules/.bin/esbuild scripts/benchTight.tsx --bundle --platform=node --outfile=.check/benchTight.js --log-level=warning --define:process.env.NODE_ENV='"production"' && node .check/benchTight.js "$@"
