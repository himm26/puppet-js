// The scene camera. A stage is a ground plane seen from a fixed camera: a horizon on screen, a camera height and a
// focal length. Characters stand on the ground at a position in metres [X right, Z away from the camera] and
// everything they do in a staged scene (walk to, look at, seats) is in the same metres. Each frame the skeleton reads
// the character's ground position and gives it a screen anchor and a scale, so it shrinks and rises as it goes away.
// The body itself is still drawn with one scale per character (the hips' depth), tilted to the angle it is seen at.

import {Skin} from '../types';
import {placeScale} from '../body/build';
import type {Placement} from '../body/skeleton';
import {V2, V3} from '../math';
import {ground as makeGround, Ground, GroundShape} from './ground';

/** The camera as plain data (it is part of a placement, which keys caches). */
export type StageView = {
  /** Screen y of the horizon, px. */
  horizon: number;
  /** Camera height above the ground, metres. */
  height: number;
  /** Focal length, px: a thing 1 m tall at 1 m from the camera is this many px tall. */
  focal: number;
  /** Screen x of the camera axis, px (world X = 0). */
  x: number;
};

/** Where a character stands on a stage: its start on the ground, and its metres per head height. */
export type Cam = {stage: StageView; at: V2; mph: number};

const NEAR = 0.3;

/** A world point [X, Y up, Z away] to the screen: x, y px, k = px per metre at that depth. */
export const project = (s: StageView, p: V3) => {
  const k = s.focal / Math.max(NEAR, p[2]);
  return {x: s.x + p[0] * k, y: s.horizon + (s.height - p[1]) * k, k};
};

/** Paint-order depth of a ground distance Z: nearer is bigger (the depth byDepth sorts by). */
export const depthFor = (z: number) => -z * 100;

export type Stage = StageView & {
  /** A world point to the screen: {x, y, k}. Draw props and ground with it; k is px per metre there. */
  project: (p: V3) => {x: number; y: number; k: number};
  /** Depth for byDepth of something standing at ground distance Z. */
  depth: (z: number) => number;
  /** Where a character starts: pass as `place` to character(). [X, Z] on the ground, metres. */
  at: (skin: Skin, at: V2) => Placement;
  /** The ground the scene describes, in metres on X and Z (flat at 0 when none was given). */
  ground: Ground;
};

/**
 * A scene camera. horizon: screen y of the horizon (px); height: camera height (m, default 1.6); focal: px
 * (default 1400: at 1920 wide a 1.75 m person at 7 m is about 350 px); x: screen x of the axis (default 960).
 * Needs a horizon above everything standing on the ground.
 */
export const camera = (o: {horizon: number; height?: number; focal?: number; x?: number; ground?: (GroundShape | ((x: number, z: number) => number))[]}): Stage => {
  const s: StageView = {horizon: o.horizon, height: o.height ?? 1.6, focal: o.focal ?? 1400, x: o.x ?? 960};
  const gr = makeGround(o.ground);
  return {
    ...s,
    project: (p) => project(s, p),
    depth: depthFor,
    ground: gr,
    at: (skin, at) => {
      const mph = placeScale(skin, 1), v = project(s, [at[0], 0, at[1]]);
      return {x: v.x, y: v.y, scale: v.k * mph, tilt: (Math.atan2(s.height, at[1]) * 180) / Math.PI, cam: {stage: s, at, mph}, ...(gr.empty ? {} : {ground: gr})};
    },
  };
};
