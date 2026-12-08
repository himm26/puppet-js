// The skeleton: turns a Pose into joint positions (forward kinematics + 2-bone IK), then projects them
// to the scene. The body is solved in 3D and drawn in 2D, so every view angle comes from the same pose.

import {BodyShape} from '../types';
import {Pose, Limb, Side, isAngles, isTarget} from './pose';
import {V3, add3, mul3, norm3, sub3, dot3, cross3, len3, mix3, smoothstep, deg, clamp, lerp} from '../math';
import {Cam, project, depthFor} from '../scene/camera';
import type {Ground} from '../scene/ground';

export type Basis = {f: V3; u: V3; l: V3};

export type Joint =
  | 'hip' | 'belly' | 'chest' | 'neck' | 'head'
  | 'shoulderL' | 'elbowL' | 'wristL' | 'handL'
  | 'shoulderR' | 'elbowR' | 'wristR' | 'handR'
  | 'hipL' | 'kneeL' | 'ankleL' | 'heelL' | 'toeL'
  | 'hipR' | 'kneeR' | 'ankleR' | 'heelR' | 'toeR';

/**
 * Where the character stands in the scene: the anchor in px, and px per head height. With `cam` (see scene/camera.ts)
 * x, y, scale and tilt are only the start: each frame they come from the character's ground position.
 */
export type Placement = {x: number; y: number; scale: number; /** Camera look-down angle, degrees. */ tilt?: number; cam?: Cam;
  /** The scene's ground (scene/ground.ts): metres with `cam`, px along X without. None: flat at 0, exactly as before. */
  ground?: Ground};

export type Solved = {
  pose: Pose;
  body: BodyShape;
  place: Placement;
  /** Joints in character space (head heights). */
  j: Record<Joint, V3>;
  /** Joints in the scene: [x px, y px, depth px]. Bigger depth = nearer the viewer. */
  s: Record<Joint, V3>;
  /** Part orientations in character space. hand/foot: f = along the fingers/toes. */
  frames: {pelvis: Basis; belly: Basis; chest: Basis; head: Basis; handL: Basis; handR: Basis; footL: Basis; footR: Basis};
  /** Character space to scene: a point, and a direction (no anchor offset). */
  toScene: (p: V3) => V3;
  dirToScene: (v: V3) => V3;
  /** Scene px [x, y, depth] to character space. */
  fromScene: (p: V3) => V3;
  /**
   * The scene's own coordinates, for targets and looking at each other: with a camera, metres [X, Y up, Z away];
   * without, the same as toScene / fromScene.
   */
  toWorld: (p: V3) => V3;
  fromWorld: (p: V3) => V3;
  /** Paint-order depth of the character (bigger = nearer), comparable across characters; depthAt: of a character-space point. */
  depth: number;
  depthAt: (p: V3) => number;
  /** The camera in character space (staged scenes only), to look at it. */
  eye?: V3;
  /** Head view for head/shape.ts, radians. roll is the in-screen rotation, + = clockwise. */
  headView: {yaw: number; pitch: number; roll: number};
  /** Which side is nearer the viewer. */
  near: Side;
  /** Standing hip height, head heights. */
  standH: number;
  /**
   * Only with a scene ground: the level under the hips (scene units, what the character is lifted by), the ground under
   * each foot relative to that level (head heights), the ankle height each foot was put at, and head heights to scene units.
   */
  ground?: {level: number; unit: number; floor: {L: number; R: number}; footY: {L: number; R: number}; at: {L: [number, number]; R: [number, number]}};
};

const comb = (a: V3, ca: number, b: V3, cb: number): V3 => add3(mul3(a, ca), mul3(b, cb));

const I: Basis = {f: [1, 0, 0], u: [0, 1, 0], l: [0, 0, 1]};
/** Lean forward by d degrees. */
export const pitch = (b: Basis, d: number): Basis => {
  const c = Math.cos(deg(d)), s = Math.sin(deg(d));
  return {f: comb(b.f, c, b.u, -s), u: comb(b.u, c, b.f, s), l: b.l};
};
/** Turn to the character's left by d degrees. */
export const yaw = (b: Basis, d: number): Basis => {
  const c = Math.cos(deg(d)), s = Math.sin(deg(d));
  return {f: comb(b.f, c, b.l, s), u: b.u, l: comb(b.l, c, b.f, -s)};
};
/** Tip toward the character's left by d degrees. */
export const roll = (b: Basis, d: number): Basis => {
  const c = Math.cos(deg(d)), s = Math.sin(deg(d));
  return {f: b.f, u: comb(b.u, c, b.l, s), l: comb(b.l, c, b.u, -s)};
};
/** A point given in a part's own frame (forward, up, left), in character space. */
export const local = (o: V3, b: Basis, p: V3): V3 => add3(o, add3(add3(mul3(b.f, p[0]), mul3(b.u, p[1])), mul3(b.l, p[2])));

/** Two-bone IK. Returns the middle joint and the (reachable) end. `pole` is the way the middle joint points. */
export const ik2 = (root: V3, target: V3, l1: number, l2: number, pole: V3): {mid: V3; end: V3; goal: V3} => {
  const to = sub3(target, root);
  const d = clamp(len3(to), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.999);
  const dir = len3(to) > 1e-6 ? norm3(to) : ([0, -1, 0] as V3);
  const along = (l1 * l1 + d * d - l2 * l2) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  let p = sub3(pole, mul3(dir, dot3(pole, dir)));
  if (len3(p) < 1e-5) p = cross3(dir, [0, 0, 1]);
  p = norm3(p);
  return {mid: add3(add3(root, mul3(dir, along)), mul3(p, h)), end: add3(root, mul3(dir, d)), goal: target};
};

export const standHeight = (b: BodyShape) => b.ankle + b.shin + b.thigh;
/** The whole person standing, head heights, to the top of the head (about half a head above the cranium's centre): a head height is a 1.7 m person's height over this, so a centimetre is `personHeight(b) / 170`. */
export const personHeight = (b: BodyShape) => standHeight(b) + b.lowerSpine + b.upperSpine + b.neck + b.headUp + 0.5;

/** Squash and stretch, read loosely so poses without the fields (or before pose.ts has them) mean none. */
const sqOf = (pose: Pose) => {
  const q = pose as Pose & {stretch?: number; squash?: [number, number]};
  return {st: q.stretch ?? 1, sq: q.squash ?? ([1, 1] as [number, number])};
};

/**
 * The body as squashed and stretched for one pose. stretch lengthens the spine and thins the torso by the same
 * factor (area kept: taller = thinner). squash [sx, sy] scales the whole body about the ground: leg, spine and neck
 * lengths by sy, every width by sx. Arm, hand and foot lengths stay, so hand targets still reach and feet keep
 * their size; the legs are shorter, so the hips drop and planted feet stay on the floor.
 */
export const deform = (b: BodyShape, pose: Pose): BodyShape => {
  const {st, sq: [sx, sy]} = sqOf(pose);
  if (st === 1 && sx === 1 && sy === 1) return b;
  const t = sx / st;
  const ring = (r: {w: number; d: number}) => ({w: r.w * t, d: r.d * t});
  const pair = (p: [number, number]): [number, number] => [p[0] * sx, p[1] * sx];
  return {
    ...b,
    shin: b.shin * sy, thigh: b.thigh * sy,
    lowerSpine: b.lowerSpine * sy * st, upperSpine: b.upperSpine * sy * st, neck: b.neck * sy, headUp: b.headUp * sy,
    shoulderW: b.shoulderW * t, hipW: b.hipW * t, shoulderDrop: b.shoulderDrop * sy * st,
    chest: ring(b.chest), waist: ring(b.waist), hips: ring(b.hips), neckR: b.neckR * t,
    upperArmR: pair(b.upperArmR), forearmR: pair(b.forearmR), thighR: pair(b.thighR), shinR: pair(b.shinR),
    bust: b.bust === undefined ? undefined : b.bust * t, belly: b.belly === undefined ? undefined : b.belly * t,
  };
};

/**
 * Solve a pose. With a scene ground (`input.ground`) the character stands on it: lifted by the level under the hips,
 * each planted foot on the ground under it, the hips sinking just enough for the knees to reach.
 */
export const solve = (shape: BodyShape, pose: Pose, input: Placement): Solved => {
  const r = solveOnce(shape, pose, input, false);
  if (!r.sink) return r.solved;
  return {...solveOnce(shape, {...pose, root: [pose.root[0], pose.root[1] - r.sink, pose.root[2]]}, input, true).solved, pose};
};

const solveOnce = (shape: BodyShape, pose: Pose, input: Placement, sunk: boolean): {solved: Solved; sink: number} => {
  const body = deform(shape, pose);
  const standH = standHeight(body);
  const fr = deg(pose.facing);
  const sf = Math.sin(fr), cf = Math.cos(fr);

  // Staged: the root's ground offset moves the character over the ground (in metres), and its screen anchor, scale
  // and tilt follow from where it now stands. The skeleton below is then drawn as before, about that anchor.
  const cam = input.cam;
  const rx = cam ? pose.root[0] : 0, rz = cam ? pose.root[2] : 0;
  const gx = rx * sf + rz * cf, gz = rx * cf - rz * sf; // the root on the ground, heads, screen right / toward the viewer
  const wp = cam ? ([cam.at[0] + gx * cam.mph, 0, Math.max(0.3, cam.at[1] - gz * cam.mph)] as V3) : undefined;
  // A scene ground: the level under the hips lifts the whole character (lvl in scene units, lift in screen px).
  const G = input.ground && !input.ground.empty ? input.ground : undefined;
  let lvl = 0, lift = 0;
  // The level under the hips is the ground averaged over a small patch (about a third of a head across), so it cannot
  // jump when the hips cross an edge: it eases over the patch, and so do the hips.
  const levelAt = (x: number, z: number, w: number) => {
    const hs = [G!.heightAt(x, z)];
    for (const d of [-w, -w / 2, w / 2, w]) { hs.push(G!.heightAt(x + d, z)); if (cam) hs.push(G!.heightAt(x, z + d)); }
    return hs.every((h) => h === hs[0]) ? hs[0] : hs.reduce((a, b) => a + b, 0) / hs.length;
  };
  let place = input;
  if (cam && wp) {
    if (G) lvl = levelAt(wp[0], wp[2], 0.15 * cam.mph);
    const v = project(cam.stage, wp);
    lift = lvl * v.k;
    place = {...input, x: v.x, y: v.y, scale: v.k * cam.mph, tilt: (Math.atan2(cam.stage.height - lvl, wp[2]) * 180) / Math.PI};
  }
  const S = place.scale, tr = deg(place.tilt ?? 8), st = Math.sin(tr), ct = Math.cos(tr);
  if (G && !cam) { lvl = levelAt(place.x + (pose.root[0] * sf + pose.root[2] * cf) * S, 0, 0.15 * S); lift = lvl; }

  const dirToScene = (v: V3): V3 => {
    const wx = v[0] * sf + v[2] * cf, wy = v[1], wz = v[0] * cf - v[2] * sf;
    return [wx * S, -(wy * ct - wz * st) * S, (wz * ct + wy * st) * S];
  };
  // (Staged, the root's ground offset is already in the anchor, so toScene takes it out and fromScene is about the anchor.)
  const toScene = (p: V3): V3 => {
    const d = dirToScene([p[0] - rx, p[1], p[2] - rz]);
    return [place.x + d[0], lift ? place.y + d[1] - lift : place.y + d[1], d[2]];
  };
  const fromScene = (p: V3): V3 => {
    const wx = (p[0] - place.x) / S, up = -(lift ? p[1] - place.y + lift : p[1] - place.y) / S, dz = p[2] / S;
    const wy = up * ct + dz * st, wz = dz * ct - up * st;
    return [wx * sf + wz * cf, wy, wx * cf - wz * sf];
  };
  // World metres [X, Y up, Z away]; the character's start is cam.at. Flat: no tilt, no perspective.
  const toWorld = !cam ? toScene : (p: V3): V3 => {
    const x = p[0] * sf + p[2] * cf, z = p[0] * cf - p[2] * sf;
    return [cam.at[0] + x * cam.mph, lvl ? p[1] * cam.mph + lvl : p[1] * cam.mph, cam.at[1] - z * cam.mph];
  };
  const fromWorld = !cam ? fromScene : (w: V3): V3 => {
    const x = (w[0] - cam.at[0]) / cam.mph, z = (cam.at[1] - w[2]) / cam.mph;
    return [x * sf + z * cf, lvl ? (w[1] - lvl) / cam.mph : w[1] / cam.mph, x * cf - z * sf];
  };
  const depthAt = (p: V3) => (cam ? depthFor(toWorld(p)[2]) : toScene(p)[2]);

  // ---- Spine ----
  const hip: V3 = [pose.root[0], standH + pose.root[1], pose.root[2]];
  // Hip yaw turns the pelvis and the spine above it; hip roll only tips the pelvis (the legs hang from it).
  const pelvisUp = pitch(yaw(I, pose.hipYaw ?? 0), pose.pelvis);
  const pelvis = roll(pelvisUp, pose.hipRoll ?? 0);
  const bellyB = pitch(pelvisUp, pose.spine);
  const belly = add3(hip, mul3(bellyB.u, body.lowerSpine));
  const chestB = roll(yaw(pitch(bellyB, pose.chest), pose.twist), pose.chestRoll ?? 0);
  const chest = add3(belly, mul3(chestB.u, body.upperSpine));
  const neckB = pitch(chestB, pose.neck);
  const neck = add3(chest, mul3(neckB.u, body.neck));
  const headB = roll(pitch(yaw(neckB, pose.head.yaw), pose.head.pitch), pose.head.roll);
  const head = local(neck, headB, [body.headFwd, body.headUp, 0]);

  const j = {hip, belly, chest, neck, head} as Record<Joint, V3>;
  const origin = {anchor: [0, 0, 0] as V3, hip, chest, head};
  const basis = {anchor: I, hip: pelvis, chest: chestB, head: headB};

  // ---- Limbs ----
  type Arm = {mid: V3; end: V3; goal?: V3};
  const sideSign = (s: Side) => (s === 'L' ? 1 : -1);

  const limb = (kind: 'arm' | 'leg', side: Side, root: V3, l: Limb, l1: number, l2: number, frame: Basis): Arm => {
    const sg = sideSign(side);
    if (isAngles(l)) {
      const o = deg(l.out ?? 0);
      const dirAt = (a: number): V3 => {
        const r = deg(a);
        return add3(add3(mul3(frame.f, Math.sin(r) * Math.cos(o)), mul3([0, 1, 0], -Math.cos(r) * Math.cos(o))), mul3(frame.l, sg * Math.sin(o)));
      };
      const d1 = dirAt(l.up);
      let d2 = dirAt(kind === 'arm' ? l.up + l.bend : l.up - l.bend);
      if (l.turn) {
        // Swing the forearm in across the body, around the upper arm.
        const c = Math.cos(deg(l.turn)), s = Math.sin(deg(l.turn)) * -sg;
        d2 = add3(add3(mul3(d2, c), mul3(cross3(d1, d2), s)), mul3(d1, dot3(d1, d2) * (1 - c)));
      }
      const mid = add3(root, mul3(d1, l1));
      return {mid, end: add3(mid, mul3(d2, l2))};
    }
    if (isTarget(l)) {
      const sp = l.space ?? 'anchor';
      let t = sp === 'scene' ? fromWorld(l.to) : local(origin[sp], basis[sp], l.to);
      if (kind === 'leg') t = add3(t, [0, body.ankle, 0]);
      const pole: V3 = l.pole ?? (kind === 'arm' ? [-0.3, -1, sg * 0.5] : [1, 0.15, sg * 0.12]);
      return ik2(root, t, l1, l2, pole);
    }
    const a = limb(kind, side, root, l.mix[0], l1, l2, frame), b = limb(kind, side, root, l.mix[1], l1, l2, frame);
    return ik2(root, mix3(a.goal ?? a.end, b.goal ?? b.end, l.t), l1, l2, sub3(mix3(a.mid, b.mid, l.t), root));
  };

  const frames = {pelvis, belly: bellyB, chest: chestB, head: headB} as Solved['frames'];
  // Arms turn with the shoulders (twist only), legs with the hips; neither leans with the torso.
  const armFrame = yaw(I, (pose.hipYaw ?? 0) + pose.twist);

  // The ground under a character-space point, scene units; head heights to scene units, vertically.
  const groundAt = (p: V3) => {
    if (cam) { const w = toWorld(p); return G!.heightAt(w[0], w[2]); }
    return G!.heightAt(toScene(p)[0]);
  };
  const unit = cam ? cam.mph : S * ct;
  const gfloor = {L: 0, R: 0}, gfoot = {L: 0, R: 0}, gat = {L: [0, 0] as [number, number], R: [0, 0] as [number, number]};
  let sink = 0;

  for (const side of ['L', 'R'] as Side[]) {
    const sg = sideSign(side);
    // Arm. IK targets are the palm centre, so pull the wrist back along the forearm (two passes).
    const sh = local(chest, chestB, [0, -body.shoulderDrop + (pose.shrug ?? 0), sg * body.shoulderW]);
    const al = pose[`arm${side}` as const];
    let arm = limb('arm', side, sh, al, body.upperArm, body.forearm, armFrame);
    if (!isAngles(al)) {
      // The palm goes where the pose asked (`goal`), not where the first, wrist-length solve clamped it; pulling the
      // wrist back from a clamped palm bent every near-straight arm by about 54 degrees.
      const palm = arm.goal ?? arm.end;
      for (let i = 0; i < 2; i++) {
        const fd = norm3(sub3(arm.end, arm.mid));
        arm = ik2(sh, sub3(palm, mul3(fd, body.hand * 0.5)), body.upperArm, body.forearm, sub3(arm.mid, sh));
      }
    }
    const fore = norm3(sub3(arm.end, arm.mid)), upper = norm3(sub3(arm.mid, sh));
    let axis = cross3(upper, fore);
    axis = len3(axis) < 1e-3 ? armFrame.l : norm3(axis);
    const w = deg(pose[`hand${side}` as const].wrist);
    let hd = norm3(add3(mul3(fore, Math.cos(w)), mul3(cross3(axis, fore), Math.sin(w))));
    // Hand frame: f along the fingers, u = out of the back of the hand, l completes it.
    let hu = norm3(cross3(hd, axis));
    const fc = pose[`hand${side}` as const].face ?? 0;
    if (fc > 0) {
      // Show the palm to the eyes as a phone is held, `fc` of the way: the palm faces the head, the thumb points up
      // (and away), so the fingers run across. The wrist bends back to get there.
      const n = norm3(sub3(j.head, add3(arm.end, mul3(hd, body.hand * 0.5))));
      const up = norm3(sub3([0, 1, 0], mul3(n, n[1])));
      const f = mul3(cross3(n, up), sg);
      hd = norm3(add3(mul3(hd, 1 - fc), mul3(f, fc)));
      const u = add3(mul3(hu, 1 - fc), mul3(n, -fc));
      hu = norm3(sub3(u, mul3(hd, dot3(u, hd))));
    }
    j[`shoulder${side}`] = sh;
    j[`elbow${side}`] = arm.mid;
    j[`wrist${side}`] = arm.end;
    j[`hand${side}`] = add3(arm.end, mul3(hd, body.hand));
    frames[`hand${side}`] = {f: hd, u: hu, l: cross3(hu, hd)};

    // Leg.
    const hp = local(hip, pelvis, [0, 0, sg * body.hipW]);
    const ll = pose[`leg${side}` as const];
    let leg = limb('leg', side, hp, ll, body.thigh, body.shin, I);
    // The floor is solid: lift an ankle that sank and re-bend the knee.
    if (G) {
      // A planted foot (near the level floor the pose was made for, or already on its own ground) goes to the ground
      // under it; the knees take up the difference, the hips sink if the leg cannot reach. A raised foot keeps its height.
      const dg = (groundAt(leg.end) - lvl) / unit;
      const e = leg.end[1] - body.ankle;
      const wE = clamp(1 - (e - 0.02) / 0.08, 0, 1), wO = clamp(1 - (Math.abs(e - dg) - 0.003) / 0.007, 0, 1);
      const floor = body.ankle + dg;
      let y = leg.end[1] + dg * wE * (1 - wO);
      if (y < floor) y = floor;
      const w = toWorld(leg.end);
      gfloor[side] = dg; gat[side] = cam ? [w[0], w[2]] : [toScene(leg.end)[0], 0];
      if (y !== leg.end[1]) {
        leg = ik2(hp, [leg.end[0], y, leg.end[2]], body.thigh, body.shin, sub3(leg.mid, hp));
        const R = (body.thigh + body.shin) * 0.999, xz = (hp[0] - leg.end[0]) ** 2 + (hp[2] - leg.end[2]) ** 2;
        if (!sunk && xz < R * R) sink = Math.max(sink, hp[1] - y - Math.sqrt(R * R - xz));
      }
      gfoot[side] = y === leg.end[1] && leg.goal ? leg.goal[1] : y;
    } else if (leg.end[1] < body.ankle) leg = ik2(hp, [leg.end[0], body.ankle, leg.end[2]], body.thigh, body.shin, sub3(leg.mid, hp));
    let fp = pose[`foot${side}` as const];
    const toeOut = yaw(I, sg * 10);
    // Keep the toe and the heel above the floor: ease the pitch back toward flat until both clear it.
    const fl = G ? gfloor[side] : 0;
    const low = (p: number) => {
      const r = deg(p);
      return leg.end[1] - fl - body.ankle * Math.cos(r) - Math.max(body.foot * 0.75 * Math.sin(r), -body.foot * 0.25 * Math.sin(r));
    };
    if (low(fp) < 0) {
      let ok = 0, bad = fp;
      for (let i = 0; i < 12; i++) {
        const m = (ok + bad) / 2;
        if (low(m) < 0) bad = m;
        else ok = m;
      }
      fp = ok;
    }
    const fb = pitch(toeOut, fp);
    j[`hip${side}`] = hp;
    j[`knee${side}`] = leg.mid;
    j[`ankle${side}`] = leg.end;
    j[`toe${side}`] = add3(add3(leg.end, mul3(fb.f, body.foot * 0.75)), mul3(fb.u, -body.ankle));
    j[`heel${side}`] = add3(add3(leg.end, mul3(fb.f, -body.foot * 0.25)), mul3(fb.u, -body.ankle));
    frames[`foot${side}`] = fb;
  }

  const s = {} as Record<Joint, V3>;
  for (const k of Object.keys(j) as Joint[]) s[k] = toScene(j[k]);

  // ---- Head view: the head's own axes (left, down, forward) as seen on screen ----
  const view = (v: V3): V3 => {
    const d = dirToScene(v);
    return [d[0] / S, d[1] / S, d[2] / S];
  };
  // Yaw and pitch come from where the face points; what is left over (a tip toward a shoulder) becomes the
  // in-screen roll, scaled by how much the face is toward the viewer. This stays steady at side views.
  // The heading (yaw) is the direction of the face on the ground plane. When the face points nearly straight up or
  // down that direction is a pair of near-zeros, so the heading is taken from the head's left axis instead (which
  // stays horizontal there) and blended in. Past the vertical the face heading flips to the other side, so the
  // left axis decides which side the head is on and the pitch runs on past 90 degrees instead of folding back.
  const L = view(headB.l), F = view(headB.f);
  const vF: [number, number] = [F[0], F[2]], vL: [number, number] = [-L[2], L[0]];
  const side = vF[0] * vL[0] + vF[1] * vL[1] < 0 ? -1 : 1;
  const m = smoothstep((Math.abs(F[1]) - 0.7) / 0.25);
  const hx = (1 - m) * side * vF[0] + m * vL[0], hz = (1 - m) * side * vF[1] + m * vL[1];
  const hy = Math.atan2(hx, hz);
  const hp = Math.atan2(F[1], F[0] * Math.sin(hy) + F[2] * Math.cos(hy));
  const L0: V3 = [Math.cos(hy), 0, -Math.sin(hy)];
  const tip = Math.atan2(dot3(cross3(L0, L), F), dot3(L0, L));
  const headView = {yaw: hy, pitch: hp, roll: tip * F[2]};

  const solved: Solved = {
    pose, body, place, j, s, frames, toScene, dirToScene, fromScene, toWorld, fromWorld, headView, near: s.shoulderL[2] >= s.shoulderR[2] ? 'L' : 'R', standH,
    depth: wp ? depthFor(wp[2]) : s.hip[2], depthAt, eye: cam ? fromWorld([0, cam.stage.height, 0]) : undefined,
  };
  if (G) solved.ground = {level: lvl, unit, floor: gfloor, footY: gfoot, at: gat};
  return {solved, sink: sink > 1e-6 ? sink : 0};
};
