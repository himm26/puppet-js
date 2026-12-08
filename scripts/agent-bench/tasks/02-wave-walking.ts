import {Task, m, longestRun, hipSpeed} from '../oracle';

export const task: Task = {
  id: '02-wave-walking', level: 2, title: 'Wave while walking', frames: 150,
  prompt: `Kai starts standing at x 0 (z 3), facing right. He walks to x 4 and, while he is still walking, waves his right hand beside his head (the hand up by the head, swinging side to side).`,
  oracle: (v) => {
    const out: string[] = [], z = v.at(v.n);
    if (z.hip[0] < 3.4) out.push(`last frame: hips at x ${m(z.hip[0])}; he should have walked to about x 4`);
    const run = longestRun(v, (f) => hipSpeed(v, f) > 0.6 && v.at(f).wristR[1] > v.at(f).head[1] - 0.2);
    if (!run || run[1] - run[0] < 30) out.push(`no 30 frames in a row where he is walking (over 0.6 m/s) with the right hand up by the head (longest: ${run ? run[1] - run[0] + 1 : 0})`);
    else {
      let lo = 1e9, hi = -1e9;
      for (let f = run[0]; f <= run[1]; f++) { const s = v.at(f).wristR[2] - v.at(f).hip[2]; lo = Math.min(lo, s); hi = Math.max(hi, s); }
      if (hi - lo < 0.08) out.push(`the raised hand does not swing side to side (sideways range ${m(hi - lo)}, needs 0.08)`);
    }
    if (v.lib?.problems.length) out.push(...v.lib.problems);
    return out;
  },
};
