#!/bin/sh
# Ticket 05d: frame(f) is the same however frames are asked for. usage: scripts/order.sh
set -e
cd "$(dirname "$0")/.."
mkdir -p .check
node_modules/.bin/esbuild scripts/order.ts --bundle --platform=node --outfile=.check/order.js --log-level=warning --define:process.env.NODE_ENV='"production"'
node .check/order.js
