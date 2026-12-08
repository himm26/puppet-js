import {Task, m, dist} from '../oracle';

export const task: Task = {
  id: '04-jump-block', level: 3, title: 'Jump onto a block', frames: 150,
  prompt: `Kai starts standing at x 0.6 (z 3), facing right. A block 0.6 m high stands from x 2.0 to x 3.2 (the ground there is 0.6 m up; too high to step onto). He jumps up onto it and stands on it.`,
  oracle: (v) => {
    const out: string[] = [], z = v.at(v.n);
    if (z.hip[0] < 2.0 || z.hip[0] > 3.2) out.push(`last frame: hips at x ${m(z.hip[0])}, not over the block (x 2.0 to 3.2)`);
    if (z.ankleL[1] < 0.6 || z.ankleR[1] < 0.6 || Math.max(z.ankleL[1], z.ankleR[1]) > 0.8) out.push(`last frame: ankles ${m(z.ankleL[1])} and ${m(z.ankleR[1])} high; on the block they are 0.6 plus about 0.05`);
    let air = false, jump = 0;
    for (let f = 1; f <= v.n; f++) {
      const a = v.at(f);
      if (a.ankleL[1] > 0.2 && a.ankleR[1] > 0.2) air = true;
      jump = Math.max(jump, dist(a.hip, v.at(f - 1).hip));
    }
    if (!air) out.push('both feet are never off the floor together (no ankle above 0.2 m): that is no jump');
    if (jump > 0.6) out.push(`the hips move ${m(jump)} in one frame (a jump cut; a real jump is under 0.6)`);
    if (v.lib?.problems.length) out.push(...v.lib.problems);
    return out;
  },
};
