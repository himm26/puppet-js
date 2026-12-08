#!/bin/sh
# Numbers report for a scene in playground/checkScenes.ts: target misses, channels held, hand-back frames.
# usage: scripts/report.sh <scene> [from] [to] [threshold, default 0.05] [--full | --all]
# Quiet by default: one line when clean, else short facts worst first (exit 1). --full is the long report.
set -e
cd "$(dirname "$0")/.."
mkdir -p .check
node_modules/.bin/esbuild scripts/report.ts --bundle --platform=node --outfile=.check/report.js --log-level=warning --define:process.env.NODE_ENV='"production"'
node .check/report.js "$@"
