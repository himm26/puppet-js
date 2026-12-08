// The path-number formatter must print exactly what the old round-and-stringify one printed.
// usage: scripts/formatTest.sh
import {f} from '../src/math';

const old = (n: number) => (Math.round(n * 100) / 100).toString();
let bad = 0, total = 0;
const check = (n: number) => {
  total++;
  const a = f(n), b = old(n);
  if (a !== b) { if (bad++ < 10) console.log('DIFF', n, JSON.stringify(a), JSON.stringify(b)); }
};
const edge = [0, -0, NaN, Infinity, -Infinity, 0.005, -0.005, 0.004999, -0.004999, 0.015, 0.025, 0.035, 0.045, 0.5, -0.5, 1.005, 2.675, 1e-7, -1e-7, 1e-6, 0.01, -0.01, 0.1, 0.07, 1, -1, 99.995, 123456.785, 1e9, -1e9, 1e12, 1e13, 1e15, 1e21, 1e22, -1e22, Number.MAX_VALUE, Number.MIN_VALUE, 4503599627370496, 9007199254740993];
for (const n of edge) check(n);
for (let i = -100000; i <= 100000; i++) { check(i / 1000); check(i / 200); check(i + 0.5); }
let s = 12345;
const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
for (let i = 0; i < 1000000; i++) {
  const m = rnd();
  check((rnd() - 0.5) * (m < 0.3 ? 2 : m < 0.6 ? 100 : m < 0.9 ? 2000 : 1e8));
  if (i % 4 === 0) check(Math.round((rnd() - 0.5) * 1e5) / 200);
}
console.log(`${total} numbers, ${bad} different`);
process.exit(bad ? 1 : 0);
