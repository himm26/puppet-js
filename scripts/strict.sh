#!/bin/sh
# The strict and transactional test. usage: scripts/strict.sh   (see the top of scripts/strict.ts)
set -e
cd "$(dirname "$0")/.."
mkdir -p .check
node_modules/.bin/esbuild scripts/strict.ts --bundle --platform=node --outfile=.check/strict.js --log-level=warning --define:process.env.NODE_ENV='"production"'
node .check/strict.js "$@"
