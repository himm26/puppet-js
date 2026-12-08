// Draws a whole character from a solved skeleton: legs, torso and hood, neck, head, arms and hands, in depth
// order, with ink outlines, shadow and rim layers from the scene light, and props placed in the hands.

import React, {useId} from 'react';
import {Skin, craniumR} from '../types';
import {Solved} from '../body/skeleton';
import {Side, HandPose} from '../body/pose';
import {Face, neutral} from '../head/expressions';
import {Light} from '../scene/light';
import {V2, V3, mix3, norm3, sub3, rot2, sub2, norm2, openSpline, clamp, smoothstep} from '../math';
import {Head} from '../head/Head';
import {Ctx, Piece, project, projectAll, lightVec, hullPath, P2} from './geom';
import {arm} from './clothes/arms';
import {topMesh, REGION} from './clothes/top';
import {meshShapes} from './mesh';
import {hood, collar} from './clothes/hood';
import {seat, leg} from './clothes/legs';
import {Detail} from './clothes/shared';
import {shoe} from './clothes/shoes';
import {skirt} from './clothes/skirt';
import {torso, hemShadow, neck} from './clothes/torso';
import {hand, HANDS, tweak} from './hand';
import {Holding, gripHand, gripOf, placeHolding, placePair} from './grips';
import {checkName} from '../motion/names';
import {Part, PaintCtx} from './Part';
import {multiply, mix} from './color';

/** What each hand holds (a thing and how it is held: see grips.ts). The hand takes its shape from the grip. */
export type Held = {L?: Holding | null; R?: Holding | null};

/**
 * hairSway: px offset of the free ends of long hair (motion follow-through); optional.
 * bounce: px follow-through of loose cloth (drawstrings, hood, a skirt or long hem): pass Frame.bounce; optional.
 */
export type CharacterProps = {skin: Skin; rig: Solved; face?: Face; light?: Light; held?: Held; hairSway?: V2; bounce?: V2};


export const Character: React.FC<CharacterProps> = ({skin, rig, face = neutral, light, held, hairSway, bounce}) => {
  const uid = 'c' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const S = rig.place.scale;
  const pal = skin.palette;
  const line = pal.line ?? '#2b2233';
  const lw = (skin.line * craniumR(skin.head) * S) / 100;
  const lv = light ? lightVec(light.dir) : null;
  const cloth = bounce ? rig.fromScene([rig.place.x + bounce[0], rig.place.y + bounce[1], 0]) : undefined;
  const ctx: Ctx = {rig, L: lv?.L ?? null, L2: lv?.L2 ?? [0, -1], B: lightVec(118, 0.5).L, cloth};
  const glows = light?.glows ?? [];
  const pc: PaintCtx = {
    uid, line, light, accent: pal.shoeAccent ?? '#d9634a', inside: pal.topIn ?? pal.hoodieIn ?? '#2f5f58', inner: pal.inner ?? '#efe6d8',
    glowIds: glows.map((_, i) => `${uid}-glow${i}`),
  };
  const pad = lw * 2.5;
  const proj = (ps: Piece[]) => projectAll(ctx, ps, pad);

  const far: Side = rig.near === 'L' ? 'R' : 'L';
  // Legs go by their own depth (hip, knee and ankle), so a leg striding at the viewer in a front view draws over
  // the one behind; arms go by the shoulders.
  // Only near the front view: at three-quarter and side views the hips decide, as a stride doesn't swap them.
  const frontK = smoothstep((Math.abs(rig.dirToScene(rig.frames.pelvis.f)[2]) / S - 0.75) / 0.2);
  const legZ = (sd: Side) => {
    const h = rig.s[`hip${sd}`][2];
    return h + ((rig.s[`knee${sd}`][2] + rig.s[`ankle${sd}`][2]) / 2 - h) * frontK;
  };
  const legFar: Side = legZ('L') < legZ('R') ? 'L' : 'R', legNear: Side = legFar === 'L' ? 'R' : 'L';
  // The far limbs sit a value step darker, so they read as behind; side by side (a front view) they don't.
  const armK = smoothstep(Math.abs(rig.s.shoulderL[2] - rig.s.shoulderR[2]) / (0.3 * S));
  const legK = smoothstep(Math.abs(legZ('L') - legZ('R')) / (0.3 * S));
  const farTint = (c: string, side: Side, kind: 'arm' | 'leg' = 'arm') =>
    kind === 'leg' ? (side === legFar ? multiply(c, c, 0.3 * legK) : c) : side === far ? multiply(c, c, 0.3 * armK) : c;
  // Garment colours: `top`/`bottom` name any outfit; Kai's palette still says hoodie/trousers.
  const top = skin.outfit?.top ?? 'hoodie', skirtOn = skin.outfit?.bottom === 'skirt';
  const C = {
    hoodie: pal.top ?? pal.hoodie ?? '#4e8f83', hoodieIn: pal.topIn ?? pal.hoodieIn ?? '#2f5f58',
    trousers: pal.bottom ?? pal.trousers ?? '#2d3047', legs: pal.legs ?? pal.skin,
    shoe: pal.shoe ?? '#efe9dd', sole: pal.sole ?? '#c9bca5', skin: pal.skin, string: pal.string ?? '#eee',
  };
  const alias: Record<string, string> = {hoodie: 'top', trousers: 'bottom', legs: 'skin'};
  /** Built-in cel shadow colour for a base colour key (palette `<key>Shade`, else a darker self-multiply). */
  const shadeOf = (k: keyof typeof C, side?: Side, kind: 'arm' | 'leg' = 'arm') => {
    const c = pal[alias[k] + 'Shade'] ?? pal[k + 'Shade'] ?? multiply(C[k], C[k], 0.45);
    return side ? farTint(c, side, kind) : c;
  };
  const t = torso(ctx, skin);
  const sk = skirtOn ? skirt(ctx, skin) : null;
  // On a lap the hem lies on the thighs: no drop shadow under it there.
  const hemSh = hemShadow(ctx, sk ? sk.hem : t.rings[0], sk ? 0.9 : 0.9 * (1 - smoothstep(t.lap / 0.6)));

  // ---- Legs ----
  // The shoe is the same for a side however often it is asked for in a frame: build it once.
  const shoes: Partial<Record<Side, ReturnType<typeof shoe>>> = {};
  const shoeOf = (side: Side) => (shoes[side] ??= shoe(ctx, skin, side));
  const legNode = (side: Side, k = '') => {
    const l = leg(ctx, skin, side), sh = shoeOf(side);
    return (
      <g key={'leg' + side + k}>
        <Part id={'sole' + side + k} shapes={proj(sh.sole)} color={farTint(C.sole, side, 'leg')} bake={shadeOf('sole', side, 'leg')} lw={lw * 0.85} pc={pc} />
        {sh.foot ? <Part id={'foot' + side + k} shapes={proj(sh.foot)} color={farTint(C.legs, side, 'leg')} bake={shadeOf('legs', side, 'leg')} lw={lw * 0.85} pc={pc} /> : null}
        <Part id={'shoe' + side + k} shapes={proj(sh.upper)} color={farTint(C.shoe, side, 'leg')} bake={shadeOf('shoe', side, 'leg')} lw={lw * 0.85} pc={pc} details={sh.details} />
        <Part id={'leg' + side + k} shapes={proj(l.pieces)} color={farTint(skirtOn ? C.legs : C.trousers, side, 'leg')} bake={shadeOf(skirtOn ? 'legs' : 'trousers', side, 'leg')} lw={lw} pc={pc} details={[hemSh, ...l.details]} />
      </g>
    );
  };
  const contact = (['L', 'R'] as Side[]).map((side) => {
    const sh = shoeOf(side);
    const d = hullPath(project(ctx, [sh.contact], 0).pts);
    return <path key={'cs' + side} d={d} fill={light ? light.shade : line} opacity={0.22 * sh.lift} />;
  });

  // ---- The top: one mesh, body and sleeves ----
  const armP = {L: arm(ctx, skin, 'L'), R: arm(ctx, skin, 'R')};
  const topM = meshShapes(ctx, topMesh(ctx, t.rings, armP), lw);
  const topPart = (key: string, regs: number[], color: string, bk: string, details?: Detail[]) => {
    const r = topM(regs);
    return <Part key={key} id={key} shapes={[r.shape]} lines={r.lines} color={color} bake={bk} lw={lw} pc={pc} details={details} />;
  };

  // ---- Arms and hands ----
  const zc = (rig.s.chest[2] + rig.s.belly[2]) / 2;
  /** Where an arm's piece goes: behind the body, beside it (just after the top, under the head), or in front. */
  type Slot = 'behind' | 'beside' | 'front';
  const armNodes = (side: Side) => {
    const a = armP[side];
    const [ru, rl] = REGION[side];
    const col = farTint(C.hoodie, side), bk = shadeOf('hoodie', side);
    const sh = rig.j[`shoulder${side}`], el = rig.j[`elbow${side}`], wr = rig.j[`wrist${side}`];
    const armSkin = farTint(C.skin, side), armSkinB = farTint(shadeOf('skin'), side);
    const skinPart = (key: string, ps: Piece[]) => <Part key={key} id={key + side} shapes={proj(ps)} color={armSkin} bake={armSkinB} lw={lw} pc={pc} skin />;
    // A short sleeve sits over the bare arm; the forearm is all skin. (Functions: each arm is drawn either whole or
    // in two halves, and projecting a part is the costly step, so only the one used is built.)
    const sleeveU = () => topPart('ua' + side, [ru], col, bk, a.details);
    const upper = () => a.bare ? <g key={'ua' + side}>{skinPart('bu', a.bare.upper)}{sleeveU()}</g> : sleeveU();
    const lower = () => a.bare ? skinPart('bl', a.bare.lower) : topPart('la' + side, [rl], col, bk, a.lowerDetails);
    const hp = rig.pose[`hand${side}`];
    const hold = held?.[side];
    const gp = hold ? gripOf(hold, rig.body.hand) : null;
    const gh = gp ? gripHand(gp.g, gp.d) : null;
    const shape = tweak(gh ? gh.shape : HANDS[checkName('hand pose', hp.pose, Object.keys(HANDS) as HandPose[], 'hand')], hp.shape);
    const built = hand(ctx, side, shape, rig.body.hand);
    const parts = built.parts.sort((x, y) => x.depth - y.depth);
    const palmZ = parts.find((p) => p.palm)!.depth;
    const skinC = farTint(C.skin, side), skinB = farTint(mix(C.skin, shadeOf('skin'), 0.6), side);
    const hlw = lw * 0.7;
    const sp = parts.map((p) => ({p, s: proj(p.pieces)}));
    // Each finger is its own inked form, back to front, so its whole outline shows and fingers never read as one
    // mitten.
    const group = (key: string, xs: typeof sp) => xs.length ? (
      <g key={key}>
        {xs.map((x) => <Part key={x.p.key} id={`h${side}${key}${x.p.key}`} shapes={x.s} color={skinC} bake={skinB} lw={hlw} pc={pc} skin />)}
      </g>
    ) : null;
    let hn: React.ReactNode[] = [group('all', sp)];
    if (hold) {
      // A held thing goes in between: every bit of the hand behind its held part is drawn under it, the rest over it
      // (fingers round the front of a cup, fingertips hooked round a phone's edge), whichever side the hand shows.
      // One thing in both hands is placed once and drawn once, with the near hand; both hands split round it.
      const pl = hold.pair ? placePair(rig, hold) : placeHolding(rig, side, hold, gp!.g, gh!.seat(built), shape);
      const drawn = !hold.pair || side === rig.near;
      const back: typeof sp = [], front: typeof sp = [];
      for (const x of sp) {
        const z = x.p.pieces.map((pc) => pc.reduce((m, r) => m + rig.toScene(r.c)[2], 0) / pc.length);
        const b = x.s.filter((_, i) => z[i] < pl.z), f = x.s.filter((_, i) => z[i] >= pl.z);
        if (b.length) back.push({...x, s: b});
        if (f.length) front.push({...x, s: f});
      }
      hn = [group('back', back), drawn ? <g key="thing" transform={pl.transform}>{'side' in pl && pl.side ? hold.thing.side : pl.front ? hold.thing.draw : hold.thing.back ?? hold.thing.draw}</g> : null, group('front', front)];
    }
    const cuffZ = rig.toScene(sub3(wr, norm3(sub3(wr, el)).map((v) => v * 0.1) as V3))[2];
    const handOnTop = palmZ > cuffZ;
    const handG = <g key={'hand' + side}>{hn}</g>;
    // By depth against the middle of the body, give or take the arm's thickness: an arm hanging at the side is beside
    // the body (drawn over it, its outline the cloth's own contour), one reaching forward is in front.
    const r = rig.body.upperArmR[0] * S;
    const zU = rig.toScene(mix3(sh, el, 0.5))[2], zL = rig.toScene(mix3(el, wr, 0.5))[2];
    const slot = (z: number): Slot => (z > zc + r ? 'front' : z < zc - r ? 'behind' : 'beside');
    const su = slot(zU), sl = slot(zL);
    if (su === sl) {
      // Both in one layer: one form, no seam at the elbow.
      const both = a.bare
        ? <g key={'arm' + side}>{skinPart('ba', [...a.bare.upper, ...a.bare.lower])}{sleeveU()}</g>
        : topPart('arm' + side, [ru, rl], col, bk, [...a.details, ...a.lowerDetails]);
      const g = <g key={'arm' + side}>{handOnTop ? [both, handG] : [handG, both]}</g>;
      return {upper: {node: g, slot: su}, lower: {node: null, slot: su}, lowerFirst: false};
    }
    const lo = lower();
    return {
      upper: {node: upper(), slot: su},
      lower: {node: <g key={'lo' + side}>{handOnTop ? [lo, handG] : [handG, lo]}</g>, slot: sl},
      lowerFirst: zL < zU,
    };
  };
  const arms = {[far]: armNodes(far), [rig.near]: armNodes(rig.near)} as Record<Side, ReturnType<typeof armNodes>>;
  const armLayer = (slot: Slot) =>
    [far, rig.near].flatMap((s) => {
      const a = arms[s];
      const seq = a.lowerFirst ? [a.lower, a.upper] : [a.upper, a.lower];
      return seq.filter((x) => x.slot === slot).map((x) => x.node);
    });

  // ---- Torso, hood, neck, collar ----
  const h = hood(ctx, skin);
  const hoodOn = top === 'hoodie';
  const c = collar(ctx, skin);
  const neckShapes = proj(neck(ctx));
  // Under-chin shadow on the neck when lit.
  const headC = P2(ctx, rig.j.head);
  const hr = craniumR(skin.head) * S;
  const chin: Detail[] = [{
    pts: [[-0.75, 0.45], [-0.35, 1.18], [0.35, 1.18], [0.75, 0.45]].map(([x, y]) => [headC[0] + hr * x, headC[1] + hr * y] as V2),
    w: 0, closed: true, fill: light ? multiply(shadeOf('skin'), light.shade, clamp(light.strength)) : 'shade', op: 0.95,
  }];

  // When the hem opening turns toward the viewer (sitting, leaning back) the hem lies across the lap: the legs
  // show below its front edge. As the opening turns edge-on that edge flattens onto the hem line, outside the
  // torso, so this comes in without a pop.
  const hemNode = (() => {
    if (t.hemOpen <= 0 || skirtOn || top === 'tee') return null;
    const r = t.rings[0];
    const zc0 = rig.toScene(r.c)[2];
    const n = 48;
    const ring = Array.from({length: n}, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const p = rig.toScene([0, 1, 2].map((k) => r.c[k] + r.a[k] * Math.cos(a) + r.b[k] * Math.sin(a)) as V3);
      return p;
    });
    // The front arc: the run of ring points nearer than the centre, in order.
    const start = ring.findIndex((p, i) => p[2] > zc0 && ring[(i - 1 + n) % n][2] <= zc0);
    if (start < 0) return null;
    const arc: V2[] = [];
    for (let i = 0; i < n && ring[(start + i) % n][2] > zc0; i++) arc.push([ring[(start + i) % n][0], ring[(start + i) % n][1]]);
    if (arc.length < 3) return null;
    // Push the region away from the torso, past the legs.
    const c2 = P2(ctx, r.c), t2 = P2(ctx, rig.j.chest);
    const away = norm2([c2[0] - t2[0], c2[1] - t2[1]]);
    const a0 = arc[0], a1 = arc[arc.length - 1];
    const side = norm2([a1[0] - a0[0], a1[1] - a0[1]]);
    const F = S * 4;
    const ext = (p: V2, s: number): V2 => [p[0] + side[0] * s * F * 0.25, p[1] + side[1] * s * F * 0.25];
    const e0 = ext(a0, -1), e1 = ext(a1, 1);
    const region = [e0, ...arc, e1, [e1[0] + away[0] * F, e1[1] + away[1] * F], [e0[0] + away[0] * F, e0[1] + away[1] * F]] as V2[];
    const cid = `${uid}-hem`;
    return (
      <g key="hem">
        <clipPath id={cid}><path d={'M' + region.map((p) => p.join(' ')).join('L') + 'Z'} /></clipPath>
        <g clipPath={`url(#${cid})`}>
          {legNode(legFar, 'h')}
          <Part id="seath" shapes={proj(seat(ctx, skin))} color={C.trousers} bake={shadeOf('trousers')} details={[hemSh]} lw={lw} pc={pc} />
          {legNode(legNear, 'h')}
        </g>
        <path d={openSpline(arc)} fill="none" stroke={line} strokeWidth={lw} strokeLinecap="round" opacity={smoothstep(t.hemOpen / 0.15)} />
      </g>
    );
  })();

  // ---- Head ----
  const roll = rig.headView.roll;
  const rd = (roll * 180) / Math.PI;
  const hs = rig.s.head;
  const headLight: Light | undefined = light
    ? {...light, dir: light.dir + rd, glows: glows.map((g) => ({...g, at: rot2(sub2(g.at, [hs[0], hs[1]]), -roll) as V2}))}
    : undefined;
  // Long hair: gravity in the head's frame, and the body points it rests on, in head-local px.
  const local = (p: V3): V2 => rot2(sub2([p[0], p[1]], [hs[0], hs[1]]), -roll) as V2;
  const anchors = {shoulderL: local(rig.s.shoulderL), shoulderR: local(rig.s.shoulderR), chest: local(rig.s.chest)};
  const hang = {down: -roll, sway: hairSway};
  const head = (layer: 'hang' | 'back' | 'front' | 'drape') => (
    <g key={'head' + layer} transform={`translate(${hs[0]} ${hs[1]}) rotate(${rd})`}>
      <Head skin={skin} view={{yaw: rig.headView.yaw, pitch: rig.headView.pitch}} face={face} light={headLight} s={hr} layer={layer} hang={hang} anchors={anchors} />
    </g>
  );
  // Hair hanging down the back goes behind the torso while the chest faces the viewer, over it in back views.
  const chestToViewer = h.back > 0;

  return (
    <g>
      <defs>
        {glows.map((g, i) => (
          <radialGradient key={i} id={pc.glowIds[i]} cx={g.at[0]} cy={g.at[1]} r={g.radius} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={g.color} stopOpacity={g.strength ?? 0.8} />
            <stop offset="0.55" stopColor={g.color} stopOpacity={(g.strength ?? 0.8) * 0.45} />
            <stop offset="1" stopColor={g.color} stopOpacity={0} />
          </radialGradient>
        ))}
      </defs>
      {contact}
      {chestToViewer ? head('hang') : null}
      {head('back')}
      {legNode(legFar)}
      {skirtOn ? null : <Part id="seat" shapes={proj(seat(ctx, skin))} color={C.trousers} bake={shadeOf('trousers')} details={[hemSh]} lw={lw} pc={pc} />}
      {legNode(legNear)}
      {armLayer('behind')}
      {hoodOn && h.back > 0 ? <Part id="bag" shapes={proj(h.bag)} color={multiply(C.hoodie, C.hoodie, 0.25)} lw={lw} pc={pc} /> : null}
      {t.drop.length ? <Part id="drop" shapes={proj(t.drop)} color={C.hoodie} bake={shadeOf('hoodie')} lw={lw} pc={pc} /> : null}
      {topPart('torso', [REGION.body], C.hoodie, shadeOf('hoodie'), t.details)}
      {armLayer('beside')}
      {hemNode}
      {sk ? <Part id="skirt" shapes={proj(sk.pieces)} color={C.trousers} bake={shadeOf('trousers')} lw={lw} pc={pc} details={sk.details} /> : null}
      {!hoodOn || h.back > 0 ? null : <Part id="bag" shapes={proj(h.bag)} color={multiply(C.hoodie, C.hoodie, 0.25)} lw={lw} pc={pc} />}
      {hoodOn ? <Part id="hood" shapes={proj(h.pieces)} color={C.hoodie} bake={shadeOf('hoodie')} lw={lw} pc={pc} details={h.details} /> : null}
      <Part id="neck" shapes={neckShapes} color={C.skin} bake={shadeOf('skin')} lw={lw} pc={pc} details={chin} skin />
      {!c.pieces.length ? null : <Part id="collar" shapes={proj(c.pieces)} color={C.hoodie} bake={shadeOf('hoodie')} lw={lw * 0.8} pc={pc} />}
      {c.strings.map((s, i) => (
        <g key={'str' + i} opacity={s.op}>
          <path d={openSpline(s.pts)} stroke={line} strokeWidth={lw * 2.2} fill="none" strokeLinecap="round" />
          <path d={openSpline(s.pts)} stroke={C.string} strokeWidth={lw * 0.9} fill="none" strokeLinecap="round" />
          <circle cx={s.tip[0]} cy={s.tip[1]} r={lw * 1.1} fill={line} />
        </g>
      ))}
      {chestToViewer ? null : head('hang')}
      {head('front')}
      {head('drape')}
      {armLayer('front')}
    </g>
  );
};

