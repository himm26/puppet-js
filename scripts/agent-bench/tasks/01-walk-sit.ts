import {Task, m, dist} from '../oracle';

export const task: Task = {
  id: '01-walk-sit', level: 1, title: 'Walk to a chair and sit', frames: 210,
  prompt: `Kai starts standing at x 0 (z 3), facing right. A chair stands to the right: its seat is at x 3.0, 0.45 m high, at z 3.0, and its back is behind the seat at x 2.7. He walks to it and sits down in it, facing right, and stays seated.`,
  oracle: (v) => {
    const out: string[] = [], a = v.at(0), z = v.at(v.n);
    if (Math.abs(a.hip[0]) > 0.3 || a.hip[1] < 0.7) out.push(`frame 0: he should stand at x 0 (hips at x ${m(a.hip[0])}, ${m(a.hip[1])} high)`);
    let jump = 0, walked = false;
    for (let f = 1; f <= v.n; f++) {
      jump = Math.max(jump, dist(v.at(f).hip, v.at(f - 1).hip));
      if (v.at(f).hip[0] > 1.5 && v.at(f).hip[1] > 0.7) walked = true;
    }
    if (!walked) out.push('he is never seen standing past x 1.5: he did not walk to the chair');
    if (jump > 0.15) out.push(`the hips move ${m(jump)} in one frame (a jump cut, not a walk)`);
    if (Math.abs(z.hip[0] - 3.0) > 0.4 || Math.abs(z.hip[2] - 3.0) > 0.3) out.push(`last frame: hips at x ${m(z.hip[0])}, z ${m(z.hip[2])}, not on the seat at x 3.0, z 3.0`);
    if (z.hip[1] < 0.35 || z.hip[1] > 0.65) out.push(`last frame: hips ${m(z.hip[1])} high; seated is between 0.35 and 0.65 (seat at 0.45)`);
    if (z.head[1] > 1.45) out.push(`last frame: head ${m(z.head[1])} high, he is not seated`);
    if (Math.max(z.ankleL[1], z.ankleR[1]) > 0.25) out.push('last frame: a foot is off the floor');
    if (v.lib?.problems.length) out.push(...v.lib.problems);
    return out;
  },
};
