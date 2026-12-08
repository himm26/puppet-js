import {Task, m, dist} from '../oracle';

export const task: Task = {
  id: '03-step-curb', level: 3, title: 'Walk up to a curb and step onto it', frames: 180,
  prompt: `Kai starts standing at x 0 (z 3), facing right. A curb runs across the whole scene from x 1.5 on to x 6: a flat block 0.25 m high (the ground there is 0.25 m up). He walks to it, steps up onto it, and walks on along it to about x 4. His feet stay on the ground (never through it, never floating).`,
  oracle: (v) => {
    const out: string[] = [], z = v.at(v.n);
    if (z.hip[0] < 3.4) out.push(`last frame: hips at x ${m(z.hip[0])}; he should have walked on to about x 4`);
    if (z.ankleL[1] < 0.25 || z.ankleR[1] < 0.25 || Math.max(z.ankleL[1], z.ankleR[1]) > 0.45) out.push(`last frame: ankles ${m(z.ankleL[1])} and ${m(z.ankleR[1])} high; on the curb they are 0.25 plus about 0.05`);
    if (z.hip[1] < 0.95) out.push(`last frame: hips ${m(z.hip[1])} high; on the curb they are about 1.06`);
    let jump = 0;
    for (let f = 1; f <= v.n; f++) jump = Math.max(jump, dist(v.at(f).hip, v.at(f - 1).hip));
    if (jump > 0.15) out.push(`the hips move ${m(jump)} in one frame (a jump cut)`);
    if (v.lib?.problems.length) out.push(...v.lib.problems);
    return out;
  },
};
