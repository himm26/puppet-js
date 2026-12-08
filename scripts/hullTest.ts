// Direct test of math.hull on ties, duplicates and collinear points. Expected outputs are literals recorded from the
// original implementation (copy, sort, two chains), so a change that moves the output fails here.
//   run: scripts/hullTest.sh   (also run by scripts/check.sh)
import {hull, hullOwned} from '../src/math';
import type {V2} from '../src/math';

const cases: [string, V2[], V2[]][] = [
  ['square, centre, edge points, duplicate', [[0,0],[2,0],[1,0],[2,2],[0,2],[1,1],[2,2],[0,1]], [[0,0],[2,0],[2,2],[0,2]]],
  ['collinear', [[0,0],[3,3],[1,1],[2,2],[1,1]], [[0,0],[3,3]]],
  ['vertical line with ties', [[1,0],[1,3],[1,1],[1,3]], [[1,0],[1,3]]],
  ['triangle with duplicate apex', [[0,0],[4,0],[2,3],[2,0],[2,3]], [[0,0],[4,0],[2,3]]],
  ['two points come back sorted', [[1,1],[0,0]], [[0,0],[1,1]]],
  ['one point', [[5,5]], [[5,5]]],
  ['empty', [], []],
  ['all equal', [[1,1],[1,1],[1,1]], [[1,1],[1,1]]],
  ['mixed', [[0.5,0.25],[-1,2],[3,-1],[0,0],[1,1],[3,-1],[2,2],[-1,-1],[0.5,-1],[3,2]], [[-1,-1],[3,-1],[3,2],[-1,2]]],
];

let bad = 0;
const check = (name: string, got: unknown, want: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log(`FAIL ${name}: ${JSON.stringify(got)} != ${JSON.stringify(want)}`); }
};
for (const [name, pts, want] of cases) {
  const before = JSON.stringify(pts);
  check(`hull ${name}`, hull(pts), want);
  check(`hull leaves its input alone: ${name}`, pts, JSON.parse(before));
  check(`hullOwned ${name}`, hullOwned(JSON.parse(before)), want);
}
if (bad) { console.log(`${bad} hull checks failed`); process.exit(1); }
console.log(`hull: ${cases.length * 3} checks ok`);
