import {Task, m, V3, View} from '../oracle';

/**
 * How each leg walks in the middle of the walk (hips between x 1 and x 4): the mean length of a stance (a foot down, ankle under
 * 7.5 cm, counted for stances that start and end inside the stretch) in frames, and how far the ankle swings along x relative to
 * the hips. Measured on the library's own walks: a plain walk has the legs within 1% of each other, `favour` amount 1 differs by 13% and 11%.
 */
export const gait = (v: View) => {
  const side = (s: 'L' | 'R') => {
    const runs: number[] = [], rel: number[] = [];
    let start = -1, prevDown = false, first = true;
    for (let f = 0; f <= v.n; f++) {
      const j = v.at(f), a: V3 = j[`ankle${s}`];
      if (j.hip[0] < 1 || j.hip[0] > 4) { start = -1; prevDown = false; first = true; continue; }
      rel.push(a[0] - j.hip[0]);
      const down = a[1] < 0.075;
      if (down && !prevDown) start = first ? -1 : f;
      if (!down && prevDown && start >= 0) runs.push(f - start);
      prevDown = down; first = false;
    }
    return {stance: runs.length ? runs.reduce((p, q) => p + q, 0) / runs.length : 0, steps: runs.length, span: rel.length ? Math.max(...rel) - Math.min(...rel) : 0};
  };
  return {L: side('L'), R: side('R')};
};

export const task: Task = {
  id: '08-limp', level: 5, title: 'Walk with a limp', frames: 210,
  prompt: `Kai starts standing at x 0 (z 3), facing right. He walks to x 5 favouring his left leg: a limp, so the two legs do not walk alike (one spends less time on the ground, or takes a shorter stride). He is a person walking, not a person hopping.`,
  oracle: (v) => {
    const out: string[] = [], z = v.at(v.n);
    if (z.hip[0] < 4.2) out.push(`last frame: hips at x ${m(z.hip[0])}; he should have walked to about x 5`);
    const g = gait(v);
    if (g.L.steps < 2 || g.R.steps < 2) out.push(`between x 1 and x 4 only ${g.L.steps} left and ${g.R.steps} right stances were seen (a foot down, ankle under 0.075 m); he should walk steadily there`);
    else {
      const diff = (a: number, b: number) => Math.abs(a - b) / Math.max(a, b, 1e-6);
      const stance = diff(g.L.stance, g.R.stance), span = diff(g.L.span, g.R.span);
      if (stance < 0.08 && span < 0.08) out.push(`the legs walk alike between x 1 and x 4: a stance lasts L ${g.L.stance.toFixed(1)} vs R ${g.R.stance.toFixed(1)} frames, the ankle swings L ${m(g.L.span)} vs R ${m(g.R.span)} (a limp makes one of these differ by 8% or more)`);
    }
    if (v.lib?.problems.length) out.push(...v.lib.problems);
    return out;
  },
};
