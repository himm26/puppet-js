#!/bin/sh
# Ticket 05a: no stale springs/passes after a late give. usage: scripts/stale.sh
set -e
cd "$(dirname "$0")/.."
mkdir -p .check
node_modules/.bin/esbuild scripts/stale.ts --bundle --platform=node --outfile=.check/stale.js --log-level=warning --define:process.env.NODE_ENV='"production"'
node .check/stale.js
