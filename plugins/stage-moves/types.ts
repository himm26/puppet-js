// Declares the methods the plugin installs, so `kai.moonwalk(90)` type checks. Same pattern as docs/for-agents.md.

import type {SideName} from '../../src/index';

declare module '../../src/motion/timeline' {
  interface Character {
    moonwalk(frames?: number, speed?: number, cycle?: number): this;
    starJump(height?: number): this;
    tuckJump(height?: number): this;
    spinJump(height?: number): this;
    splitLeap(height?: number, forward?: number): this;
    heroLand(height?: number): this;
    groove(beats?: number, beat?: number): this;
    disco(points?: number, beat?: number): this;
    robot(steps?: number, hold?: number): this;
    guard(len?: number): this;
    relax(): this;
    jab(o?: {high?: number}): this;
    cross(o?: {high?: number}): this;
    kick(side?: SideName, high?: number): this;
    block(len?: number): this;
    dodge(side?: SideName): this;
    combo(): this;
  }
}
