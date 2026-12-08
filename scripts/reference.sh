#!/bin/sh
# Regenerate the agent reference (docs/for-agents.md), or check it is up to date.
# usage: scripts/reference.sh [check]     (see the top of scripts/reference.ts)
set -e
cd "$(dirname "$0")/.."
mkdir -p .check
node_modules/.bin/esbuild scripts/reference.ts --bundle --platform=node --outfile=.check/reference.js --log-level=warning --external:typescript --define:process.env.NODE_ENV='"production"'
NODE_PATH=.check/node_modules node .check/reference.js "$@"
