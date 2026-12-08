import {Task, m, hipSpeed} from '../oracle';

export const task: Task = {
  id: '09-run-stop', level: 3, title: 'Run and come to a stop', frames: 150,
  prompt: `Kai starts standing at x 0 (z 3), facing right. He runs to about x 5 (properly running, not walking fast) and comes to a stop there, standing still.`,
  oracle: (v) => {
    const out: string[] = [], z = v.at(v.n);
    let top = 0;
    for (let f = 0; f <= v.n; f++) top = Math.max(top, hipSpeed(v, f));
    if (top < 2.5) out.push(`his top speed is ${top.toFixed(1)} m/s; a run is over 2.5`);
    if (z.hip[0] < 4.0 || z.hip[0] > 6.5) out.push(`last frame: hips at x ${m(z.hip[0])}; he should stop at about x 5`);
    if (hipSpeed(v, v.n - 3) > 0.15) out.push(`last frame: still moving at ${hipSpeed(v, v.n - 3).toFixed(2)} m/s; he should stand still`);
    if (z.hip[1] < 0.7) out.push(`last frame: hips ${m(z.hip[1])} high; he is not standing`);
    if (v.lib?.problems.length) out.push(...v.lib.problems);
    return out;
  },
};
