#!/bin/sh
# Contact sheet of a scene in playground/checkScenes.ts: stills labelled with frame numbers, to out/sheet-<scene>.png
# usage: scripts/sheet.sh <scene> [from] [to] [N | f1,f2,...]   N = every N frames; beats = one still per beat of the move; a comma list = exactly those frames
#   beats,f1,f2 = the beat stills plus those frames
# e.g.  scripts/sheet.sh jumpTuned 0 90 beats      scripts/sheet.sh stir 0 120 20      scripts/sheet.sh wave 0 90 0,15,30,60,90
cd "$(dirname "$0")/.."
scene=$1; from=${2:-}; to=${3:-}; sel=${4:-}
props="{\"scene\":\"$scene\"${from:+,\"from\":$from}${to:+,\"to\":$to}"
case "$sel" in beats) props="$props,\"beats\":true";; beats,*) props="$props,\"beats\":true,\"frames\":[${sel#beats,}]";; *,*) props="$props,\"frames\":[$sel]";; ?*) props="$props,\"every\":$sel";; esac
exec scripts/still.sh Check 0 "sheet-$scene" --props="$props}"
