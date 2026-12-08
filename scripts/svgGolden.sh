#!/bin/sh
# SVG golden, see the top of scripts/svgGolden.tsx. usage: scripts/svgGolden.sh [accept] [counts]
set -e
cd "$(dirname "$0")/.."
mkdir -p .check
node_modules/.bin/esbuild scripts/svgGolden.tsx --bundle --platform=node --outfile=.check/svgGolden.js --log-level=warning --define:process.env.NODE_ENV='"production"' && node .check/svgGolden.js "$@"
