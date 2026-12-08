import {Task, m, dist, V3} from '../oracle';

const MUG: V3 = [1.2, 0.85, 3.0];

export const task: Task = {
  id: '05-mug-drink', level: 4, title: 'Pick up a mug and drink', frames: 260,
  prompt: `Kai starts standing at x 0.6 (z 3), facing right. A mug stands on a table at x 1.2, 0.85 m high, z 3.0 (that point is where to take it from; the mug is an ordinary one, about 10 cm). He picks it up with one hand and drinks from it (it goes to his mouth, the head tips back a little), and is finished with the mug in his hand.`,
  oracle: (v) => {
    const out: string[] = [];
    let best = {hand: 'wristR' as 'wristL' | 'wristR', f: 0}, bestD = 9;
    for (let f = 0; f <= v.n; f++) for (const hand of ['wristL', 'wristR'] as const) {
      const d = dist(v.at(f)[hand], MUG);
      if (d < bestD) { bestD = d; best = {hand, f}; }
    }
    if (bestD > 0.15) return [`no hand ever gets within 0.15 m of the mug at [1.2, 0.85, 3.0] (closest: ${m(bestD)})`];
    let mouth = -1;
    for (let f = best.f + 5; f <= v.n; f++) {
      const j = v.at(f);
      if (dist(j[best.hand], j.head) < 0.32 && j[best.hand][1] > 1.2) { mouth = f; break; }
    }
    if (mouth < 0) out.push(`after the hand took the mug (${best.hand}, frame ${best.f}) it never comes within 0.32 m of the head above 1.2 m high`);
    if (v.lib) {
      const heldFrames = Array.from({length: v.n + 1}, (_, f) => f).filter((f) => Object.values(v.lib!.thingsAt(f)).some((t) => t.held));
      if (!heldFrames.length) out.push('the library never reports a thing held in a hand (use pickUp, or hold or carry a thing the character knows)');
      else if (mouth >= 0 && !Object.values(v.lib.thingsAt(mouth)).some((t) => t.held) && !v.lib.heldAt(mouth).L && !v.lib.heldAt(mouth).R) out.push(`at the mouth (frame ${mouth}) no thing is reported held`);
      out.push(...v.lib.problems);
    }
    return out;
  },
};
