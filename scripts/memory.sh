#!/bin/sh
# Ticket 05c: heap stays flat on a long scene (5 characters, 20000 frames). usage: scripts/memory.sh
set -e
cd "$(dirname "$0")/.."
mkdir -p .check
node_modules/.bin/esbuild scripts/memory.ts --bundle --platform=node --outfile=.check/memory.js --log-level=warning --define:process.env.NODE_ENV='"production"'
node --expose-gc .check/memory.js
