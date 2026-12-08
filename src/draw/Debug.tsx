// Debug overlay: bones and joints of a solved pose. Near side is drawn solid, far side faded.

import React from 'react';
import {Solved, Joint} from '../body/skeleton';
import {GroundOutline} from './GroundOutline';
import type {Frame} from '../motion/timeline';
import type {Follow} from '../motion/actions/follow';
import {pointIn} from './points';
import {V3} from '../math';


const BONES: [Joint, Joint][] = [
  ['hip', 'belly'], ['belly', 'chest'], ['chest', 'neck'], ['neck', 'head'],
  ['shoulderL', 'shoulderR'], ['hipL', 'hipR'],
  ['shoulderL', 'elbowL'], ['elbowL', 'wristL'], ['wristL', 'handL'],
  ['shoulderR', 'elbowR'], ['elbowR', 'wristR'], ['wristR', 'handR'],
  ['hipL', 'kneeL'], ['kneeL', 'ankleL'], ['heelL', 'toeL'],
  ['hipR', 'kneeR'], ['kneeR', 'ankleR'], ['heelR', 'toeR'],
];

const STAGES = ['shoulder', 'chest', 'hips', 'toes'] as const;
const used = (f: Follow | undefined): boolean[] => !f ? [false, false, false, false] : [Math.abs(f.shrug) * 20 + Math.abs(f.push) > 0.5, Math.abs(f.twist) + Math.abs(f.lean) > 0.5, Math.abs(f.hinge) + Math.abs(f.squat) * 50 + Math.abs(f.back) * 50 > 0.5, Math.abs(f.rise) > 0.5];
const LOCKS: Record<string, number> = {chest: 1, hips: 2, feet: 3, heels: 3};

/**
 * Where each hand is meant to go and what Follow does for it: a ring on every reach target (a line from the hand's point when
 * it is off), and per arm a row of the four stages, shoulder, chest, hips, toes: filled when the body uses it, grey with a bar
 * when it is locked, an outline when it is not needed.
 */
export const ReachMarks: React.FC<{fr: Pick<Frame, 'rig' | 'aims' | 'follow'>; color?: string}> = ({fr, color = '#c0392b'}) => {
  const rig = fr.rig, k = rig.place.scale, sides = (['L', 'R'] as const).filter((s) => fr.aims[s] || fr.follow[s]);
  const at = (p: V3) => rig.toScene(p);
  return (
    <g>
      {sides.map((s, row) => {
        const a = fr.aims[s], on = used(fr.follow[s]), locked = new Set((a?.locks ?? []).map((l) => LOCKS[l]));
        const hp = a ? pointIn(rig, s, rig.pose[`hand${s}`], a.holding ? {thing: a.holding.thing, by: a.holding.by, level: 1, angle: a.holding.angle, turn: a.holding.turn} : null, a.what) : null;
        const t = a ? at(a.target) : null, h = hp ? at(hp) : null;
        const x0 = rig.s.head[0] - 0.45 * k, y0 = rig.s.head[1] - 0.78 * k + row * 0.2 * k;
        return (
          <g key={s}>
            {t && <circle cx={t[0]} cy={t[1]} r={0.11 * k} fill="none" stroke={color} strokeWidth={0.04 * k} />}
            {t && h && Math.hypot(t[0] - h[0], t[1] - h[1]) > 0.02 * k && (
              <g>
                <line x1={t[0]} y1={t[1]} x2={h[0]} y2={h[1]} stroke={color} strokeWidth={0.045 * k} strokeLinecap="round" />
                <circle cx={h[0]} cy={h[1]} r={0.05 * k} fill={color} stroke="#fff" strokeWidth={0.015 * k} />
              </g>
            )}
            <text x={x0 - 0.1 * k} y={y0 + 0.13 * k} fontSize={0.13 * k} fontFamily="sans-serif" fill={color} textAnchor="end">{s}</text>
            {STAGES.map((n, i) => (
              <g key={n}>
                <rect x={x0 + i * 0.27 * k} y={y0} width={0.25 * k} height={0.17 * k} rx={0.03 * k} fill={locked.has(i) ? '#9aa0a6' : on[i] ? color : 'none'} stroke={locked.has(i) ? '#6b7076' : color} strokeWidth={0.015 * k} opacity={locked.has(i) || on[i] ? 1 : 0.45} />
                <text x={x0 + i * 0.27 * k + 0.125 * k} y={y0 + 0.13 * k} fontSize={0.11 * k} fontFamily="sans-serif" textAnchor="middle" fill={on[i] && !locked.has(i) ? '#fff' : '#4b3f30'}>{locked.has(i) ? 'x' : n[0].toUpperCase()}</text>
              </g>
            ))}
          </g>
        );
      })}
    </g>
  );
};

/** Bones and joints of a solved pose, and with a scene ground its outline (groundSpan: half-width drawn, px flat / metres with a camera). */
export const Debug: React.FC<{rig: Solved; color?: string; groundSpan?: number; /** With the frame: reach targets and Follow's stages are marked too. */ frame?: Pick<Frame, 'rig' | 'aims' | 'follow'>}> = ({rig, color = '#e11d48', groundSpan, frame}) => {
  const far = rig.near === 'L' ? 'R' : 'L';
  const fade = (n: string) => (n.endsWith(far) ? 0.35 : 1);
  const w = rig.place.scale * 0.03;
  return (
    <g>
      <GroundOutline rig={rig} span={groundSpan} />
      {BONES.map(([a, b]) => (
        <line key={a + b} x1={rig.s[a][0]} y1={rig.s[a][1]} x2={rig.s[b][0]} y2={rig.s[b][1]} stroke={color} strokeWidth={w} strokeLinecap="round" opacity={Math.min(fade(a), fade(b))} />
      ))}
      {(Object.keys(rig.s) as Joint[]).map((k) => (
        <circle key={k} cx={rig.s[k][0]} cy={rig.s[k][1]} r={w * 1.3} fill="#fff" stroke={color} strokeWidth={w * 0.5} opacity={fade(k)} />
      ))}
      <circle cx={rig.s.head[0]} cy={rig.s.head[1]} r={rig.place.scale * 0.46} fill="none" stroke={color} strokeWidth={w * 0.6} />
      {frame && <ReachMarks fr={frame} />}
    </g>
  );
};
