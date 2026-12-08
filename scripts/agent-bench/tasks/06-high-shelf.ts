import {Task, m, dist, longestRun, V3} from '../oracle';

const SHELF: V3 = [1.55, 1.6, 3.0];

export const task: Task = {
  id: '06-high-shelf', level: 4, title: 'Reach a high shelf', frames: 130,
  prompt: `Kai starts standing at x 1.0 (z 3), facing right. A shelf edge is at x 1.55, 1.6 m high, z 3.0, above his shoulder. He reaches up with one hand and touches that point (his palm on it) for about half a second, without taking a step (he may rise on his toes), then lowers the hand back down by his side.`,
  oracle: (v) => {
    const out: string[] = [];
    const near = (hand: 'wristL' | 'wristR') => longestRun(v, (f) => dist(v.at(f)[hand], SHELF) < 0.2);
    const runs = (['wristL', 'wristR'] as const).map((h) => ({h, r: near(h)}));
    const best = runs.sort((a, b) => (b.r ? b.r[1] - b.r[0] : -1) - (a.r ? a.r[1] - a.r[0] : -1))[0];
    if (!best.r || best.r[1] - best.r[0] < 10) {
      let d = 9;
      for (let f = 0; f <= v.n; f++) for (const h of ['wristL', 'wristR'] as const) d = Math.min(d, dist(v.at(f)[h], SHELF));
      out.push(`no wrist stays within 0.2 m of the shelf point [1.55, 1.6, 3.0] for 10 frames in a row (closest: ${m(d)})`);
    } else {
      const z = v.at(v.n);
      if (z[best.h][1] > 1.2) out.push(`last frame: the hand is still up at ${m(z[best.h][1])}; it should be lowered`);
    }
    let away = 0;
    for (let f = 0; f <= v.n; f++) away = Math.max(away, Math.abs(v.at(f).hip[0] - 1.0));
    if (away > 0.5) out.push(`he moves ${m(away)} along x: no step was allowed`);
    if (v.lib?.problems.length) out.push(...v.lib.problems);
    return out;
  },
};
