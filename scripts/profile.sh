#!/bin/sh
# Show a character's full profile: body from five sides, in motion, the lineup and every face.
# usage: scripts/profile.sh <name>     (any character exported from characters/index.ts)
cd "$(dirname "$0")/.."
who=${1:-kai}
scripts/still.sh Profile 0 "profile-$who" --props="{\"who\":\"$who\"}" && open "out/profile-$who.png"
