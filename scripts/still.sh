#!/bin/sh
# Render one frame of a playground composition to out/<name>.png
# usage: scripts/still.sh <Composition> [frame] [name] [extra remotion flags, e.g. --props='{"who":"mira"}']
cd "$(dirname "$0")/.."
comp=$1; frame=${2:-0}; name=${3:-$1}; shift; shift; shift
exec node_modules/.bin/remotion still playground/index.ts "$comp" "out/$name.png" --frame="$frame" \
  --browser-executable="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --log=error "$@"
