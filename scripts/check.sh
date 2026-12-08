#!/bin/sh
# Run before every commit: type check, speed, and the reference images compared with the last accepted ones.
# usage: scripts/check.sh            check everything
#        scripts/check.sh accept     after a change that is meant to look different: keep the new images as the reference
# The type checker lives in .check/ (installed on first run; not part of the package).
set -e
cd "$(dirname "$0")/.."
C=.check
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
REFS="Profile:0:kai Profile:0:mira Profile:0:leela Profile:0:dev Profile:0:him HeadSheet:0 HeadSheetMira:0 HeadCast:1 Perspective:40 Tea:230 Sofa:120 Hairstyles:0 Brows:0 Eyes:0 Postures:0 Mouths:0 Chat:70 Emotions:0 CloseUps:0 BodyTurn:0 BeatProof:0 GroundProof:0"

if [ ! -x $C/node_modules/.bin/tsc ]; then
  echo "Installing the type checker into $C/ (once)..."
  mkdir -p $C && (cd $C && echo "{\"name\": \"puppet-js-check\", \"private\": true}" > package.json && npm install --silent typescript@5.6.3 @types/react@18.3.12 @types/react-dom@18.3.1)
fi
cat > $C/tsconfig.json <<JSON
{"extends": "../tsconfig.json",
 "compilerOptions": {"typeRoots": ["node_modules/@types", "../node_modules/@types"], "baseUrl": "..",
   "paths": {"typescript": [".check/node_modules/typescript"], "react": [".check/node_modules/@types/react"], "react/*": [".check/node_modules/@types/react/*"],
     "react-dom/*": [".check/node_modules/@types/react-dom/*"]}},
 "include": ["../src", "../characters", "../playground", "../scripts"]}
JSON

echo "== Types"
# Not "tsc && echo": under set -e a failing command inside && does not stop the script.
$C/node_modules/.bin/tsc -p $C/tsconfig.json
echo "no errors"

echo "== Numbers"
scripts/numbers.sh

echo "== Hull"
scripts/hullTest.sh

echo "== Both arms reaching: the body's help stays within one arm's most"
scripts/followBothTest.sh

echo "== A wave or drink after a far reach: the body does not pop"
scripts/followBlendTest.sh

echo "== The path-number formatter matches the old one"
scripts/formatTest.sh

echo "== Late calls leave nothing stale"
scripts/stale.sh

echo "== A frame is the same however it is asked for"
scripts/order.sh

echo "== Memory stays flat on a long scene"
scripts/memory.sh

echo "== Agent benchmark oracles"
scripts/agent-bench/run.sh selftest > $C/selftest.log || { cat $C/selftest.log; exit 1; }
tail -1 $C/selftest.log

echo "== Reference"
scripts/reference.sh check

echo "== Strict"
scripts/strict.sh > $C/strict.log || { tail -5 $C/strict.log; exit 1; }
tail -5 $C/strict.log

echo "== SVG golden"
scripts/svgGolden.sh $1

echo "== Speed"
node_modules/.bin/esbuild scripts/bench.tsx --bundle --platform=node --outfile=$C/bench.js --log-level=warning --define:process.env.NODE_ENV='"production"'
node $C/bench.js

echo "== Pictures"
mkdir -p out/check out/base
bad=0
for r in $REFS; do
  comp=${r%%:*}; rest=${r#*:}; frame=${rest%%:*}; who=${rest#*:}; [ "$who" = "$rest" ] && who=""
  name=$comp-$frame${who:+-$who}
  scripts/still.sh "$comp" "$frame" "check/$name" ${who:+--props={\"who\":\"$who\"}} >/dev/null 2>&1 || { echo "$name: RENDER FAILED"; bad=1; continue; }
  if [ "$1" = accept ] || [ ! -f "out/base/$name.png" ]; then cp "out/check/$name.png" "out/base/$name.png"; echo "$name: saved as reference"; continue; fi
  n=$(ffmpeg -loglevel error -i "out/check/$name.png" -i "out/base/$name.png" -filter_complex \
    "[0:v]format=rgb24[a];[1:v]format=rgb24[b];[a][b]blend=all_mode=difference,format=gray" -f rawvideo -pix_fmt gray - |
    node -e 'let n=0;process.stdin.on("data",d=>{for(const b of d)if(b>2)n++}).on("end",()=>console.log(n))')
  # A few hundred pixels is rounding on anti-aliased edges; more is a visible change.
  if [ "$n" -gt 500 ]; then echo "$name: CHANGED ($n px) — compare out/check/$name.png with out/base/$name.png"; bad=1
  else echo "$name: same${n:+ ($n px of rounding)}"; fi
done
[ $bad = 0 ] && echo "== All good" || { echo "== Something changed or failed (see above). If the change is wanted: scripts/check.sh accept"; exit 1; }
