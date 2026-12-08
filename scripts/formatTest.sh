#!/bin/sh
# Direct test of the path-number formatter against the old one.
set -e
cd "$(dirname "$0")/.."
mkdir -p .check
node_modules/.bin/esbuild scripts/formatTest.ts --bundle --platform=node --outfile=.check/formatTest.js --log-level=warning
node .check/formatTest.js
