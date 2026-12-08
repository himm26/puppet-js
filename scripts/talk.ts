// Bake a voice clip into talk data: scripts/talk.sh public/voice/line.mp3  ->  public/voice/line.talk.json
import {execFileSync} from 'child_process';
import {writeFileSync} from 'fs';
import type {Talk, MouthShape} from '../src/motion/talk';

/** The mouth moves this many frames ahead of the sound (animators' rule; picture-first reads as in sync). */
const LEAD = 2;
const pct = (xs: number[], p: number) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};

/** Loudness (rms) and brightness (rms of the wave's change over its rms: about 2 sin(pi f / rate) for a tone at f). */
const features = (x: Float32Array, a: number, b: number) => {
  let e = 0, d = 0, n = 0;
  for (let i = Math.max(1, a); i < Math.min(x.length, b); i++, n++) {
    e += x[i] * x[i];
    d += (x[i] - x[i - 1]) ** 2;
  }
  const rms = Math.sqrt(e / Math.max(1, n));
  return {rms, bright: Math.sqrt(d / Math.max(1, n)) / (rms + 1e-9)};
};

/** A voice clip (mono samples) to talk data at fps. */
export const bakeTalk = (x: Float32Array, rate: number, fps = 30): Talk => {
  const N = Math.ceil((x.length / rate) * fps), hop = rate / fps;
  // Per frame, a window of about 40 ms round the frame's middle.
  const F = Array.from({length: N}, (_, f) => {
    const c = (f + 0.5) * hop;
    return features(x, Math.round(c - 0.02 * rate), Math.round(c + 0.02 * rate));
  });
  const top = pct(F.map((q) => q.rms), 0.95) || 1;
  const loud = F.map((q) => q.rms / top);
  const speech = loud.map((l) => l > 0.08);
  // Brightness percentiles over the vowels (loud, not hissing): the darkest quarter reads as rounded.
  const fric = (q: {bright: number}) => q.bright > 1;
  const vb = F.filter((q, i) => loud[i] > 0.3 && !fric(q)).map((q) => q.bright);
  const dark = pct(vb, 0.25), light = pct(vb, 0.8);

  const raw: MouthShape[] = F.map((q, i) => {
    const l = loud[i];
    if (!speech[i]) return 'X';
    if (fric(q)) return 'B';
    if (l < 0.25) return q.bright <= dark ? 'A' : 'B';
    if (q.bright <= dark) return l > 0.55 ? 'E' : 'F';
    if (q.bright >= light) return 'B';
    return l > 0.75 ? 'D' : l > 0.45 ? 'C' : 'B';
  });
  // Pauses: a short dip inside speech is a closure (A); a gap over about 100 ms rests (X).
  const gap = Math.round(0.1 * fps);
  for (let i = 0; i < N; ) {
    if (raw[i] !== 'X') { i++; continue; }
    let j = i;
    while (j < N && raw[j] === 'X') j++;
    if (i > 0 && j < N && j - i < gap) for (let k = i; k < j; k++) raw[k] = 'A';
    i = j;
  }
  // Holds: every shape at least 2 frames (A 3, so a closure registers), short ones merge into the one before;
  // a wide-open D shorter than 3 frames only opens to C (do not slam open on every syllable).
  const runs: {s: MouthShape; n: number}[] = [];
  for (const s of raw) {
    const last = runs[runs.length - 1];
    if (last && last.s === s) last.n++;
    else runs.push({s, n: 1});
  }
  for (const r of runs) if (r.s === 'D' && r.n < 3) r.s = 'C';
  const held: {s: MouthShape; n: number}[] = [];
  for (const r of runs) {
    const last = held[held.length - 1];
    if (last && (last.s === r.s || r.n < (r.s === 'A' ? 3 : 2))) last.n += r.n;
    else held.push({...r});
  }
  const shapes = held.flatMap((r) => Array<MouthShape>(r.n).fill(r.s));
  const mouth = shapes.slice(LEAD).join('') + 'X'.repeat(LEAD);

  // Stress: peaks of loudness smoothed over about 100 ms, loud enough and at least 0.35 s apart.
  const sm = loud.map((_, i) => {
    let a = 0, n = 0;
    for (let k = i - 1; k <= i + 1; k++) if (k >= 0 && k < N) { a += loud[k]; n++; }
    return a / n;
  });
  const stress: number[] = [];
  const minGap = Math.round(0.35 * fps);
  for (let i = 1; i < N - 1; i++) {
    if (sm[i] < 0.6 || sm[i] < sm[i - 1] || sm[i] < sm[i + 1]) continue;
    const prev = stress[stress.length - 1];
    if (prev !== undefined && i - prev < minGap) { if (sm[i] > sm[prev]) stress[stress.length - 1] = i; continue; }
    stress.push(i);
  }
  // Phrases: speech split at pauses of 250 ms or more.
  const phrases: [number, number][] = [];
  const pause = Math.round(0.25 * fps);
  let start = -1, quiet = 0;
  for (let i = 0; i <= N; i++) {
    const on = i < N && speech[i];
    if (on) { if (start < 0) start = i; quiet = 0; }
    else if (start >= 0 && ++quiet >= pause) { phrases.push([start, i - quiet]); start = -1; quiet = 0; }
  }
  if (start >= 0) phrases.push([start, N - 1 - quiet]);
  return {fps, mouth, stress, phrases};
};

const clip = process.argv[2], fps = Number(process.argv[3] ?? 30), rate = 16000;
if (!clip) throw new Error('usage: scripts/talk.sh <clip> [fps]');
// ffmpeg decodes any format to mono 16-bit samples.
const pcm = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', clip, '-ac', '1', '-ar', String(rate), '-f', 's16le', '-'], {maxBuffer: 1 << 30});
const x = new Float32Array(pcm.length / 2);
for (let i = 0; i < x.length; i++) x[i] = pcm.readInt16LE(i * 2) / 32768;
const t = bakeTalk(x, rate, fps), out = clip.replace(/\.[^.]+$/, '') + '.talk.json';
writeFileSync(out, JSON.stringify(t) + '\n');
console.log(`${out}: ${t.mouth.length} frames, ${t.stress.length} beats, ${t.phrases.length} phrases`);
console.log(t.mouth);
