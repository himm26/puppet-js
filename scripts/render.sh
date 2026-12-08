#!/bin/sh
# Render a playground composition to out/.
# usage: scripts/render.sh <Composition> [format] [frames]
#   format: mp4 (default) | alpha (ProRes 4444 .mov, transparent, for video editors)
#           | webm (transparent, for the web) | gif | png (one PNG per frame, transparent)
#   frames: a range such as 0-89 (default: the whole composition)
# A transparent export needs a scene that draws no background.
cd "$(dirname "$0")/.."
comp=$1; fmt=${2:-mp4}; frames=$3
[ -z "$comp" ] && { sed -n '2,7p' "$0"; exit 1; }
case $fmt in
  mp4)   out="out/$comp.mp4";  flags="--codec=h264 --crf=16" ;;
  alpha) out="out/$comp.mov";  flags="--codec=prores --prores-profile=4444 --pixel-format=yuva444p10le --image-format=png" ;;
  webm)  out="out/$comp.webm"; flags="--codec=vp8 --pixel-format=yuva420p --image-format=png" ;;
  gif)   out="out/$comp.gif";  flags="--codec=gif --every-nth-frame=2 --scale=0.5" ;;
  png)   out="out/$comp-frames"; flags="--sequence --image-format=png" ;;
  *) echo "unknown format: $fmt"; exit 1 ;;
esac
[ -n "$frames" ] && flags="$flags --frames=$frames"
node_modules/.bin/remotion render playground/index.ts "$comp" "$out" $flags \
  --browser-executable="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --log=error && echo "wrote $out"
