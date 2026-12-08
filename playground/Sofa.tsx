// The v0.1 bar: Kai sits on a sofa in a dim evening room, leans back, takes out his phone and looks tired.
// The sofa, phone and room are host art (the library ships no props). The sofa is built in the same 3/4 space as
// the character, and hands him its contact points; the cushion dents from the contacts he reports.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {Thing, heldIn} from '../src/draw/grips';
import {kai} from '../characters/kai';
import {character, contact, sceneView, Frame} from '../src/motion/timeline';
import {Placement} from '../src/body/skeleton';
import {Light} from '../src/scene/light';
import {V2, V3, poly, clamp, closedSpline, mix2} from '../src/math';

// ---- The sofa, in character space (head heights; x = toward the front, y = up, z = his left) ----

type View = ReturnType<typeof sceneView>;
const SEAT_Y = 1.15, FRONT = -0.3, BACK = -2.1, Z0 = -2.2, Z1 = 2.6, ARM = 0.5;

/** Contact points for the character, scene px. */
export const sofaPoints = (v: View) => ({
  seat: v.toScene([-1.05, SEAT_Y, 0]),
  back: v.toScene([-1.62 - 1.0 * 0.2, SEAT_Y + 1.0, 0]),
  soft: 18,
});

const P = (v: View, p: V3): V2 => {
  const s = v.toScene(p);
  return [s[0], s[1]];
};

/** A box's three visible faces (front +x, side -z, top +y) as shaded polygons. */
const Box: React.FC<{v: View; a: V3; b: V3; c: [string, string, string]; ink?: string; r?: number}> = ({v, a, b, c, ink = '#1b1422', r = 10}) => {
  const [x0, y0, z0] = a, [x1, y1, z1] = b;
  const front = [P(v, [x1, y0, z0]), P(v, [x1, y0, z1]), P(v, [x1, y1, z1]), P(v, [x1, y1, z0])];
  const side = [P(v, [x0, y0, z0]), P(v, [x1, y0, z0]), P(v, [x1, y1, z0]), P(v, [x0, y1, z0])];
  const top = [P(v, [x0, y1, z0]), P(v, [x1, y1, z0]), P(v, [x1, y1, z1]), P(v, [x0, y1, z1])];
  const face = (pts: V2[], fill: string) => (
    <g>
      <path d={poly(pts)} fill={ink} stroke={ink} strokeWidth={r + 5} strokeLinejoin="round" />
      <path d={poly(pts)} fill={fill} stroke={fill} strokeWidth={r} strokeLinejoin="round" />
    </g>
  );
  return <g>{face(side, c[1])}{face(front, c[0])}{face(top, c[2])}</g>;
};

/** The seat cushion, with its top and front edge pressed down around the contacts. */
const Cushion: React.FC<{v: View; z0: number; z1: number; dent: {z: number; sink: number; front: number} | null}> = ({v, z0, z1, dent}) => {
  const n = 16, x0 = -1.6, x1 = FRONT + 0.05, yb = SEAT_Y - 0.42;
  const dy = (z: number, k: number) => (dent ? k * Math.exp(-(((z - dent.z) / 0.75) ** 2)) : 0);
  const zs = Array.from({length: n + 1}, (_, i) => z0 + ((z1 - z0) * i) / n);
  const frontTop = zs.map((z) => P(v, [x1, SEAT_Y - dy(z, dent?.front ?? 0), z]));
  const backTop = zs.map((z) => P(v, [x0, SEAT_Y - dy(z, dent?.sink ?? 0) * 0.6, z]));
  const top = [...frontTop, ...backTop.reverse()];
  const front = [...frontTop, P(v, [x1, yb, z1]), P(v, [x1, yb, z0])];
  const side = [P(v, [x0, yb, z0]), P(v, [x1, yb, z0]), P(v, [x1, SEAT_Y - dy(z0, dent?.front ?? 0), z0]), P(v, [x0, SEAT_Y, z0])];
  const ink = '#1b1422';
  const face = (pts: V2[], fill: string) => (
    <g>
      <path d={poly(pts)} fill={ink} stroke={ink} strokeWidth={19} strokeLinejoin="round" />
      <path d={poly(pts)} fill={fill} stroke={fill} strokeWidth={14} strokeLinejoin="round" />
    </g>
  );
  const dc = dent ? P(v, [-1.0, SEAT_Y - dent.sink, dent.z]) : null;
  return (
    <g>
      {face(side, '#6b3f4e')}
      {face(front, '#8a5262')}
      {face(top, '#a8667a')}
      {dc && dent ? <ellipse cx={dc[0]} cy={dc[1]} rx={150} ry={38} fill="url(#dent)" opacity={clamp(dent.sink * 8)} /> : null}
    </g>
  );
};

/** The sofa. `fr` gives the contacts so the cushions react. */
export const SofaArt: React.FC<{v: View; fr?: Frame; S: number}> = ({v, fr, S}) => {
  const seat = fr ? contact(fr, 'seat') : undefined;
  const back = fr ? contact(fr, 'back') : undefined;
  const sink = seat ? (seat.press * 18) / S : 0;
  const dent = seat ? {z: 0, sink, front: sink * 0.55} : null;
  const bp = back ? back.at : null; // where his back touches, as he reports it
  const wood = ['#3a2a26', '#2c201d', '#4a362f'] as [string, string, string];
  const fab = ['#7d4a5a', '#5f3746', '#94596b'] as [string, string, string];
  // Backrest cushion: leaning slab from the seat back up to the top.
  const bk = (y: number) => -1.62 - (y - SEAT_Y) * 0.2;
  const bz0 = Z0 + ARM, bz1 = Z1 - ARM;
  const backFace = [P(v, [bk(SEAT_Y - 0.1), SEAT_Y - 0.1, bz0]), P(v, [bk(SEAT_Y - 0.1), SEAT_Y - 0.1, bz1]), P(v, [bk(2.85), 2.85, bz1]), P(v, [bk(2.85), 2.85, bz0])];
  const backTop = [P(v, [bk(2.85), 2.85, bz0]), P(v, [bk(2.85), 2.85, bz1]), P(v, [BACK, 2.95, bz1]), P(v, [BACK, 2.95, bz0])];
  return (
    <g>
      <defs>
        <radialGradient id="dent">
          <stop offset="0" stopColor="#2a1520" stopOpacity={0.55} />
          <stop offset="1" stopColor="#2a1520" stopOpacity={0} />
        </radialGradient>
      </defs>
      {/* legs */}
      {[[FRONT - 0.15, Z0 + 0.15], [FRONT - 0.15, Z1 - 0.15], [BACK + 0.15, Z0 + 0.15]].map(([x, z], i) => (
        <Box key={i} v={v} a={[x - 0.1, 0, z - 0.1]} b={[x + 0.1, 0.3, z + 0.1]} c={wood} r={4} />
      ))}
      {/* far armrest, frame and backrest */}
      <Box v={v} a={[BACK, 0.3, Z1 - ARM]} b={[FRONT, 1.9, Z1]} c={fab} r={16} />
      <Box v={v} a={[BACK, 0.3, Z0]} b={[-1.9, 2.95, Z1]} c={fab} r={12} />
      <Box v={v} a={[BACK, 0.3, Z0]} b={[FRONT, SEAT_Y - 0.4, Z1]} c={['#6f4050', '#53303d', '#7d4a5a']} r={10} />
      <path d={poly(backFace)} fill="#1b1422" stroke="#1b1422" strokeWidth={21} strokeLinejoin="round" />
      <path d={poly(backFace)} fill="#9a5d70" stroke="#9a5d70" strokeWidth={16} strokeLinejoin="round" />
      <path d={poly(backTop)} fill="#a8667a" stroke="#a8667a" strokeWidth={12} strokeLinejoin="round" />
      {bp && back ? <ellipse cx={bp[0]} cy={bp[1]} rx={70} ry={110} fill="url(#dent)" opacity={clamp(back.press * 1.3)} /> : null}
      {/* seat cushions: his, and the empty one */}
      <Cushion v={v} z0={0.95} z1={Z1 - ARM} dent={null} />
      <Cushion v={v} z0={Z0 + ARM} z1={0.95} dent={dent} />
      <Pillow v={v} />
      {/* near armrest */}
      <Box v={v} a={[BACK, 0.3, Z0]} b={[FRONT, 1.9, Z0 + ARM]} c={fab} r={16} />
    </g>
  );
};

/** A throw pillow leaning on the backrest at the empty end. */
const Pillow: React.FC<{v: View}> = ({v}) => {
  const c = [P(v, [-1.45, SEAT_Y + 0.02, 1.4]), P(v, [-1.5, SEAT_Y + 0.02, 2.1]), P(v, [-1.78, SEAT_Y + 0.92, 2.1]), P(v, [-1.72, SEAT_Y + 0.98, 1.35])];
  const ctr = mix2(mix2(c[0], c[2], 0.5), mix2(c[1], c[3], 0.5), 0.5);
  const pts: V2[] = [];
  c.forEach((a, i) => {
    const b = c[(i + 1) % 4];
    pts.push(mix2(a, ctr, 0.1), mix2(mix2(a, b, 0.5), ctr, -0.08));
  });
  return (
    <g>
      <path d={closedSpline(pts, 0.9)} fill="#c98f3a" stroke="#1b1422" strokeWidth={5} />
      <path d={`M${mix2(c[0], c[3], 0.5).join(' ')} Q${ctr.join(' ')} ${mix2(c[1], c[2], 0.5).join(' ')}`} fill="none" stroke="#a8722b" strokeWidth={4} />
    </g>
  );
};

// ---- Phone ----

/** A phone, drawn upright for a character at scale 100 (origin: its top left corner), screen lit 0..1. Held flat: the
 *  palm behind its lower half, so the screen stands clear above the hand. */
export const phone = (lit: number): Thing => ({
  draw: (
    <g>
      <rect x={0} y={0} width={25} height={46} rx={4} fill="#15131c" stroke="#08070b" strokeWidth={2} />
      <rect x={2} y={3} width={21} height={40} rx={2.5} fill="#7fc0ff" opacity={lit} />
    </g>
  ),
  back: (
    <g>
      <rect x={0} y={0} width={25} height={46} rx={4} fill="#2a2733" stroke="#08070b" strokeWidth={2} />
      <rect x={14} y={3} width={8} height={11} rx={2.5} fill="#1b1922" />
      <circle cx={18} cy={6.5} r={1.8} fill="#0b0a0e" />
      <circle cx={18} cy={10.8} r={1.8} fill="#0b0a0e" />
    </g>
  ),
  grips: {flat: {shape: 'slab', size: 3, at: [15, 36]}},
});

// ---- The room ----

/** The lamp pole and shade (Room draws it unless lamp={false}, for a scene that sorts it by depth). */
export const Lamp: React.FC<{v: View; z?: number}> = ({v, z = 3.6}) => {
  const lampBase = P(v, [-1.7, 0, z]), lampTop = P(v, [-1.7, 4.6, z]);
  const shade = [P(v, [-1.7, 4.4, z - 0.4]), P(v, [-1.7, 4.4, z + 0.4]), P(v, [-1.7, 5.2, z + 0.25]), P(v, [-1.7, 5.2, z - 0.25])];
  return (
    <g>
      <line x1={lampBase[0]} y1={lampBase[1]} x2={lampTop[0]} y2={lampTop[1]} stroke="#16121f" strokeWidth={8} />
      <ellipse cx={lampBase[0]} cy={lampBase[1]} rx={40} ry={10} fill="#16121f" />
      <path d={poly(shade)} fill="#f4c27f" stroke="#c98b4a" strokeWidth={6} strokeLinejoin="round" />
    </g>
  );
};

/** The room. wall: how far behind the anchor the back wall stands (heads, default 2.5); lampZ: the lamp along it. */
export const Room: React.FC<{v: View; wall?: number; lamp?: boolean; lampZ?: number}> = ({v, wall: back = 2.5, lamp = true, lampZ = 3.6}) => {
  const W = -back;
  const wall = [P(v, [W, 0, -14]), P(v, [W, 0, 14]), P(v, [W, 14, 14]), P(v, [W, 14, -14])];
  const floor = [P(v, [W, 0, -14]), P(v, [W, 0, 14]), P(v, [12, 0, 14]), P(v, [12, 0, -14])];
  const win = [P(v, [W, 2.6, 4.4]), P(v, [W, 2.6, 6.8]), P(v, [W, 5.2, 6.8]), P(v, [W, 5.2, 4.4])];
  const winC = P(v, [W, 3.9, 5.6]);
  const rug = [P(v, [-0.6, 0, -2.6]), P(v, [-0.6, 0, 3.2]), P(v, [3.2, 0, 3.2]), P(v, [3.2, 0, -2.6])];
  const lampTop = P(v, [-1.7, 4.6, lampZ]);
  return (
    <g>
      <defs>
        <radialGradient id="lampGlow">
          <stop offset="0" stopColor="#ffcf8a" stopOpacity={0.55} />
          <stop offset="0.4" stopColor="#ff9f5a" stopOpacity={0.18} />
          <stop offset="1" stopColor="#ff9f5a" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d2f57" />
          <stop offset="1" stopColor="#3d5f93" />
        </linearGradient>
      </defs>
      <rect width={1920} height={1080} fill="#211c2e" />
      <path d={poly(wall)} fill="#2b2440" />
      <path d={poly(floor)} fill="#2a1f24" />
      <path d={poly(rug)} fill="#3d2a35" stroke="#4a3341" strokeWidth={6} strokeLinejoin="round" />
      <path d={poly([P(v, [W, 0, -14]), P(v, [W, 0, 14]), P(v, [W, 0.25, 14]), P(v, [W, 0.25, -14])])} fill="#231c33" />
      <path d={poly([P(v, [W, 3.6, -1.4]), P(v, [W, 3.6, 0.5]), P(v, [W, 4.9, 0.5]), P(v, [W, 4.9, -1.4])])} fill="#3c3150" stroke="#16121f" strokeWidth={10} strokeLinejoin="round" />
      <path d={poly([P(v, [W, 3.8, -1.1]), P(v, [W, 3.8, 0.2]), P(v, [W, 4.3, -0.3]), P(v, [W, 4.1, -0.7])])} fill="#4d5f7d" opacity={0.8} />
      <path d={poly(win)} fill="url(#night)" stroke="#16121f" strokeWidth={14} strokeLinejoin="round" />
      <line x1={winC[0]} y1={P(v, [W, 2.6, 5.6])[1]} x2={winC[0]} y2={P(v, [W, 5.2, 5.6])[1]} stroke="#16121f" strokeWidth={8} />
      <circle cx={P(v, [W, 4.6, 6.2])[0]} cy={P(v, [W, 4.6, 6.2])[1]} r={14} fill="#e8eefc" opacity={0.8} />
      <circle cx={lampTop[0]} cy={lampTop[1] - 40} r={520} fill="url(#lampGlow)" />
      {lamp ? <Lamp v={v} z={lampZ} /> : null}
    </g>
  );
};

// ---- The scene ----

export const place: Placement = {x: 980, y: 905, scale: 150, tilt: 10};
const view = sceneView(kai.body, place, 40);
const sofa = sofaPoints(view);

// What Kai does. This is the whole of the direction.
const kaiScript = character(kai)
  .at(0).look({yaw: -12, pitch: 16})
  .at(24).sit(sofa, {slouch: 0.3}).look(null)
  .at(112).hold('right', 'phone', {from: 'pocket'}).look('phone', {head: 0.3})
  .at(150).face('tired', {dur: 30})
  .at(225).sit(sofa, {slouch: 0.65});

const LIT_AT = 150;

export const Sofa: React.FC = () => (
  <AbsoluteFill style={{background: '#211c2e'}}>
    <svg viewBox="0 0 1920 1080">
      <SofaScene f={useCurrentFrame()} />
    </svg>
  </AbsoluteFill>
);

/** The scene at frame f, as SVG content (the Moves sheet tiles it). */
export const SofaScene: React.FC<{f: number}> = ({f}) => {
  const fr = kaiScript.frame(f, place);
  const lit = clamp((f - LIT_AT) / 8);
  const ph = fr.rig.s.handR;
  const light: Light = {
    dir: 40, color: '#ffc98a', shade: '#3b2a55', strength: 0.5, rim: 0.6,
    glows: lit > 0 ? [{at: [ph[0], ph[1]], color: '#6fb0ff', radius: 260, strength: 0.7 * lit}] : [],
  };
  return (
    <g>
        <Room v={view} />
        <SofaArt v={view} fr={fr} S={place.scale} />
        {fr.contacts.filter((c) => c.name.startsWith('foot')).map((c) => (
          <ellipse key={c.name} cx={c.at[0]} cy={c.at[1]} rx={46} ry={10} fill="#120c14" opacity={0.35 * c.press + 0.1} />
        ))}
        {/* The phone's light on the sofa goes under Kai; the library tints Kai himself from the Light. */}
        {lit > 0 ? <circle cx={ph[0]} cy={ph[1]} r={240} fill="url(#phoneGlow)" opacity={0.3 * lit} /> : null}
        <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={light} held={heldIn(fr, {phone: phone(lit)})} />
        <defs>
          <radialGradient id="phoneGlow">
            <stop offset="0" stopColor="#6fb0ff" stopOpacity={0.5} />
            <stop offset="1" stopColor="#6fb0ff" stopOpacity={0} />
          </radialGradient>
        </defs>
    </g>
  );
};
