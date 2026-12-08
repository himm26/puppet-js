import {Task, m, dist, longestRun, reversals} from '../oracle';

export const task: Task = {
  id: '07-define-move', level: 5, title: 'A new move: scratch the head', frames: 130,
  prompt: `Kai stands at x 1.0 (z 3), facing right. Make him scratch his head: from about frame 10 his right hand goes up to the top of his head, rubs back and forth three times, and goes back down by his side. A move like this does not exist yet: make it a move of your own (it should be reusable with other counts or sides), and use it once in the scene.`,
  oracle: (v) => {
    const out: string[] = [];
    if (v.lib && !/\bdefineMove\b/.test(v.src)) out.push('the scene does not define the move with defineMove');
    const run = longestRun(v, (f) => { const j = v.at(f); return dist(j.wristR, j.head) < 0.35 && j.wristR[1] > j.head[1] + 0.05; });
    if (!run || run[1] - run[0] < 30) { out.push(`no 30 frames in a row with the right hand up at the top of the head (within 0.35 m of it, above its centre; longest: ${run ? run[1] - run[0] + 1 : 0})`); return out; }
    const rel = (k: 0 | 2) => Array.from({length: run[1] - run[0] + 1}, (_, i) => v.at(run[0] + i).wristR[k] - v.at(run[0] + i).head[k]);
    const turns = Math.max(reversals(rel(0), 0.03), reversals(rel(2), 0.03));
    if (turns < 5) out.push(`the hand rubs back and forth only ${turns} turns while at the head (needs at least 5 for three rubs)`);
    const z = v.at(v.n);
    if (z.wristR[1] > z.hip[1] + 0.15) out.push(`last frame: the right hand is still up at ${m(z.wristR[1])}; it should be back by his side`);
    if (v.lib?.problems.length) out.push(...v.lib.problems);
    return out;
  },
};
