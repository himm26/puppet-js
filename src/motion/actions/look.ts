// Looking: eyes lead, then the head, neck and chest follow toward a point, a hand, a held thing or the camera.

import {Side} from '../../body/pose';
import {pitch} from '../../body/skeleton';
import {V3, clamp} from '../../math';
import {sub3} from '../../math';
import {dot3} from '../../math';
import {mix3} from '../../math';
import {Act, LookOut, Pt} from '../env';
import {rad2deg} from '../kit';

/**
 * What to look at: a scene point, a hand ('L' / 'R'), a held thing by name ('phone'), 'camera', 'ahead', or raw
 * angles against the neck.
 */
export type Target = Pt | Side | 'camera' | 'ahead' | (string & {}) | {yaw: number; pitch: number} | ((f: number) => V3);
export type LookOpts = {
  /** Share of the turn the head takes; the eyes do the rest. */ head?: number;
  /** Head tilt, degrees. */ tilt?: number;
  /**
   * Opt in to a neck budget: the head stops at 60 degrees against the chest, the chest twists and (standing) the hips
   * turn for the rest, and a target going round behind is let go smoothly instead of tracked. Off by default.
   */
  limit?: boolean;
};

export const NO_LOOK: LookOut = {yaw: 0, pitch: 0, roll: 0, neck: 0, ex: 0, ey: 0, w: 0, ew: 0, twist: 0, hips: 0};

/** How far each part turns for a look: the head on the neck, the chest on the hips, the hips on planted feet. */
const NECK_YAW = 60, CHEST_YAW = 30, HIP_YAW = 15, EYE_YAW = 25;

/** Turn the head toward a target and let the eyes finish the turn, split as a person does. */
export const lookAct = (target: Target | null, o: LookOpts = {}): Act<LookOut> => (t, f, env) => {
  if (target === null) return NO_LOOK;
  const r = env.preAt(f);
  const nb = pitch(r.frames.chest, r.pose.neck);
  let yawT: number, pitT: number;
  if (typeof target === 'function') {
    const p = target(f);
    if (!Array.isArray(p) || p.length < 2 || !p.every((x) => Number.isFinite(x))) throw new Error(`look() at frame ${f}: the function returned ${JSON.stringify(p)?.slice(0, 40)}; it must return a point [x, y, z] of numbers, like look((f) => [600 + f, 300, 0]).`);
    const d = sub3(r.fromWorld(p as V3), r.j.head);
    const df = dot3(d, nb.f), du = dot3(d, nb.u), dl = dot3(d, nb.l);
    yawT = rad2deg(Math.atan2(dl, df));
    pitT = -rad2deg(Math.atan2(du, Math.hypot(df, dl)));
  } else if (typeof target === 'object' && !Array.isArray(target)) {
    yawT = target.yaw;
    pitT = target.pitch;
  } else {
    const eye = r.j.head;
    let d: V3;
    if (target === 'ahead') d = [1, 0, 0];
    else if (target === 'camera') {
      const s = r.s.head;
      d = r.eye ? sub3(r.eye, eye) : sub3(r.fromScene([s[0], s[1], s[2] + 1000]), r.fromScene(s));
    } else if (typeof target === 'string') {
      const h = env.heldAt(f);
      const s = target === 'L' || target === 'R' ? target : h.L === target ? 'L' : 'R';
      d = sub3(mix3(r.j[s === 'L' ? 'wristL' : 'wristR'], r.j[s === 'L' ? 'handL' : 'handR'], 0.6), eye);
    } else d = sub3(r.fromWorld(target.length === 3 ? target : r.eye ? [target[0], r.toWorld(eye)[1], target[1]] : [target[0], target[1], r.s.head[2]]), eye);
    const df = dot3(d, nb.f), du = dot3(d, nb.u), dl = dot3(d, nb.l);
    yawT = rad2deg(Math.atan2(dl, df));
    pitT = -rad2deg(Math.atan2(du, Math.hypot(df, dl)));
  }
  // The eyes take their share (up to 25 degrees), the head the rest up to what a neck can do (65 against the chest).
  // Further round, the chest twists (35) and, standing, the hips turn on the feet (15); the eyes take what's left.
  // Never an over-the-shoulder owl turn.
  if (!o.limit) {
    const share = o.head ?? 0.75;
    const hy = clamp(yawT * share, -70, 70), hp = clamp(pitT * share, -30, 50);
    return {yaw: hy, pitch: hp * 0.7, neck: hp * 0.3, roll: o.tilt ?? 0, ex: clamp((yawT - hy) / 28, -1, 1), ey: clamp((pitT - hp) / 22, -1, 1), w: 1, ew: 1, twist: 0, hips: 0};
  }
  // Past 95 degrees round he loses it: the look eases back toward the front as the target goes behind him, so a
  // target passing behind never flips the head across (it comes back through the front and picks it up again).
  const lost = Math.abs(yawT) > 95 ? Math.sign(yawT) * 95 * ((180 - Math.abs(yawT)) / 85) : yawT;
  yawT = lost;
  const share = o.head ?? 0.75;
  const eyes = clamp(yawT * (1 - share), -EYE_YAW, EYE_YAW);
  const hy = clamp(yawT - eyes, -NECK_YAW, NECK_YAW);
  const tw = clamp(yawT - eyes - hy, -CHEST_YAW, CHEST_YAW);
  const hips = r.pose.root[1] > -0.5 ? clamp(yawT - eyes - hy - tw, -HIP_YAW, HIP_YAW) : 0;
  // Up is mostly the head tipping and the eyes (a neck doesn't straighten much); down bends the neck more.
  const hp = clamp(pitT * share, -22, 45), nk = hp < 0 ? 0.15 : 0.3;
  return {
    yaw: hy,
    pitch: hp * (1 - nk),
    neck: hp * nk,
    roll: o.tilt ?? 0,
    ex: clamp((yawT - hy - tw - hips) / 28, -1, 1),
    ey: clamp((pitT - hp) / 22, -1, 1),
    w: 1,
    ew: 1,
    twist: tw,
    hips,
  };
};
