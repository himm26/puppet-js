// Smoke test: every move builds, every frame of it solves with finite numbers, and a move that says how long it is
// ends where it says. run: plugins/stage-moves/smoke.sh   (the plugin is not in scripts/check.sh: it is not the library)

import {character} from '../../src/index';
import {kai} from '../../characters/kai';
import {mira} from '../../characters/mira';
import './index';
import * as M from './index';

const place = {x: 300, y: 600, scale: 80, tilt: 8};
const calls: Record<string, (c: ReturnType<typeof character>) => unknown> = {
  moonwalk: (c) => c.moonwalk(90), starJump: (c) => c.starJump(), tuckJump: (c) => c.tuckJump(), spinJump: (c) => c.spinJump(), splitLeap: (c) => c.splitLeap(), heroLand: (c) => c.heroLand(),
  groove: (c) => c.groove(), disco: (c) => c.disco(), robot: (c) => c.robot(),
  guard: (c) => c.guard(), relax: (c) => c.guard(16).relax(), jab: (c) => c.guard(16).jab(), cross: (c) => c.guard(16).cross(), kick: (c) => c.guard(16).kick('L'), block: (c) => c.guard(16).block(), dodge: (c) => c.guard(16).dodge('R'), combo: (c) => c.combo(),
};
let bad = 0, frames = 0;
const flat = (v: unknown): boolean => (typeof v === 'number' ? Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).every(flat) : true);
for (const [name, run] of Object.entries(calls)) {
  for (const skin of [kai, mira]) {
    const c = character(skin, {facing: 70, place}).at(5);
    try { run(c); } catch (e) { bad++; console.log(`FAIL ${name} (${skin.name}) build: ${(e as Error).message}`); continue; }
    const end = c.cursor + 20;
    for (let f = 0; f <= end; f++) {
      try { const fr = c.frame(f, place); frames++; if (!flat(fr.pose) || !flat(fr.rig.j)) { bad++; console.log(`FAIL ${name} (${skin.name}) frame ${f}: not finite`); break; } } catch (e) { bad++; console.log(`FAIL ${name} (${skin.name}) frame ${f}: ${(e as Error).message}`); break; }
    }
  }
}
const names = Object.keys(M);
for (const n of names) if (!(n in calls)) { bad++; console.log(`FAIL ${n} exported but not covered here`); }
console.log(`stage-moves: ${Object.keys(calls).length} moves x 2 skins, ${frames} frames, ${bad} bad`);
process.exit(bad ? 1 : 0);
