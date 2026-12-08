// Contact sheet of a scene (see checkScenes.ts): stills at chosen frames, each labelled with its frame number.
// Render with scripts/sheet.sh. Props: scene, from, to, and either frames [..] or every N (default: 7 evenly spaced).

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {daylight} from '../src/scene/light';
import {GroundOutline} from '../src/draw/GroundOutline';
import {ReachMarks} from '../src/draw/Debug';
import {checkScenes} from './checkScenes';

export type CheckProps = {scene: string; from?: number; to?: number; every?: number; frames?: number[]; beats?: boolean};

/** The frames shown: the given ones, or from..to every N frames, or seven evenly spaced; always ending on `to`. */
export const sheetFrames = (p: CheckProps, from: number, to: number): number[] => {
  if (p.frames?.length) return p.frames;
  const step = p.every ?? Math.max(1, Math.ceil((to - from) / 6));
  const out: number[] = [];
  for (let f = from; f < to; f += step) out.push(f);
  return [...out, to];
};

/**
 * The stills of a move by beat, each at the beat's key pose (where the beat ends, the frames the report reads): jump:
 * crouch (deepest), push (toes leaving), air (feet meeting the ground), air peak, land (deepest squash), recover
 * (standing). Walk and run: start (the start clip's first key, about a quarter in), stride (mid-stride), stop (the
 * middle of the stop), end.
 */
export const beatStills = (ch: ReturnType<typeof checkScenes[string]['build']>): [string, number][] => {
  const b = Object.fromEntries(ch.beatFrames());
  if (b.crouch !== undefined) {
    return [['crouch (deepest)', b.push], ['push (toes leaving)', b.air], ['air peak', Math.round((b.air + b.land) / 2)], ['air (feet meet ground)', b.land], ['land (deepest)', b.recover], ['recover (standing)', b.end]];
  }
  const stopAt = b.stop ?? b.end, out: [string, number][] = [['start (key)', Math.round(b.start + (b.stride - b.start) / 4)]];
  out.push(['stride (mid)', Math.round(b.stride + Math.min(12, (stopAt - b.stride) / 2))]);
  if (b.stop !== undefined) out.push(['stop (mid)', Math.round((b.stop + b.end) / 2)], ['end', b.end]);
  return out;
};

/** The box (scene px) one still needs: the joints of the frame, with room for hair, hands and shoes. */
const boxOf = (fr: ReturnType<ReturnType<typeof checkScenes[string]['build']>['frame']>) => {
  const k = fr.rig.place.scale, pts = Object.values(fr.rig.s);
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  // With a scene ground the box reaches down to the floor line (the level 0 under him), so a ledge drop shows the floor below.
  const floor = fr.rig.ground ? fr.rig.place.y + 0.15 * k : -Infinity;
  return {x0: Math.min(...xs) - 0.5 * k, x1: Math.max(...xs) + 0.5 * k, y0: Math.min(...ys) - 0.8 * k, y1: Math.max(Math.max(...ys) + 0.3 * k, floor)};
};

export const Check: React.FC<CheckProps> = (p) => {
  const s = checkScenes[p.scene];
  if (!s) throw new Error(`Check: no scene '${p.scene}'. Known: ${Object.keys(checkScenes).join(', ')}`);
  const ch = s.build();
  // By beat: a still at each beat's first frame (a jump also at the top of the arc), labelled with the beat's name.
  // With `beats` and frames both, the frames follow the beats (the fused call: beats plus the frames that have facts).
  const named = p.beats || (s.beats && !p.frames && !p.every)
    ? [...beatStills(ch), ...(p.beats ? p.frames ?? [] : []).map((f): [string, number] => [`frame ${f}`, f])] : undefined;
  const shown = named ? named.map(([, f]) => f) : sheetFrames(p, p.from ?? s.from, p.to ?? s.to);
  const cols = Math.min(shown.length, 7), rows = Math.ceil(shown.length / cols), w = 1920 / cols, h = 1080 / rows;
  // One size of box for every still (the tallest and widest over the frames shown, so the highest point fits), centred on each still's own figure; a strip below for the label.
  const frames = shown.map((g) => ch.frame(g)), boxes = frames.map(boxOf);
  const top = Math.min(...boxes.map((b) => b.y0)), bottom = Math.max(...boxes.map((b) => b.y1)), sc = frames[0].rig.place.scale, strip = 0.35 * sc;
  const H0 = bottom - top + strip, W0 = Math.max(...boxes.map((b) => b.x1 - b.x0));
  // Grow one side so the box has the cell's shape.
  const H = Math.max(H0, (W0 * h) / w), W = (H * w) / h;
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox="0 0 1920 1080">
        {shown.map((g, i) => {
          const fr = frames[i], b = boxes[i], cx = (b.x0 + b.x1) / 2;
          return (
            <svg key={g} x={(i % cols) * w} y={Math.floor(i / cols) * h} width={w} height={h} viewBox={`${cx - W / 2} ${top - (H - H0) / 2} ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
              <GroundOutline rig={fr.rig} />
              <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
              <ReachMarks fr={fr} />
              <text x={cx} y={bottom + 0.22 * sc} textAnchor="middle" fontSize={0.2 * sc} fontFamily="sans-serif" fill="#6b5e4c">{named ? `${named[i][0]} · frame ${g}` : `frame ${g}`}</text>
            </svg>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
