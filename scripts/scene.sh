#!/bin/sh
# One call: build the scene, check it (quiet, delta), write the still sheet. Prints the report, then "sheet: <path>".
# usage: scripts/scene.sh <scene> [frames]      frames = f1,f2,... for the sheet; default: the frames with facts, plus the beat frames
# A scene that throws prints the ERROR line only: no sheet. Exit 0 clean, 1 facts (the sheet is still written), 2 error.
cd "$(dirname "$0")/.."
scene=$1; frames=$2
[ -n "$scene" ] || { echo "usage: scripts/scene.sh <scene> [f1,f2,...]"; exit 2; }
mkdir -p .check
fr=.check/frames-$scene.txt; rm -f "$fr"
scripts/report.sh "$scene" --frames-out="$fr"
code=$?
[ $code -ge 2 ] && exit $code
[ -n "$frames" ] || frames=$(cat "$fr" 2>/dev/null)
# Default frames: the facts' (beat scenes add their beats in the sheet); none: the sheet's own default.
if [ -n "$frames" ]; then
  scripts/sheet.sh "$scene" "" "" "$frames" >/dev/null || { echo "sheet failed"; exit 2; }
else
  scripts/sheet.sh "$scene" >/dev/null || { echo "sheet failed"; exit 2; }
fi
echo "sheet: out/sheet-$scene.png"
exit $code
