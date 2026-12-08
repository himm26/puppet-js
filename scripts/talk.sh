#!/bin/sh
# Bake a voice clip into talk data (mouth shapes, beats, phrases) next to it: <clip>.talk.json
# usage: scripts/talk.sh public/voice/line.mp3 [fps, default 30]
dir=$(cd "$(dirname "$0")/.." && pwd)
"$dir/node_modules/.bin/esbuild" "$dir/scripts/talk.ts" --bundle --platform=node --outfile="$dir/.check/talk.js" --log-level=warning && node "$dir/.check/talk.js" "$@"
