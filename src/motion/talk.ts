// Talking, baked once from a voice clip: a mouth shape per frame, the stressed beats (where a speaker nods and
// raises the brows) and the phrases (where a listener nods). Plain data, so a scene renders the same every time
// and the clip is never decoded during the render. Make one with scripts/talk.sh <clip> (the baking lives in scripts/talk.ts).
//
// Shapes are the classic cartoon set (Rhubarb Lip Sync's, see docs/research/talking.md):
// X rest, A closed (m b p), B slightly open with teeth (most consonants, "ee"), C open ("eh"), D wide open ("ah"),
// E slightly rounded ("o", "er"), F puckered ("oo", "w"). Picked from the sound alone: loudness for how open,
// brightness (how fast the wave wiggles) for hiss (B) and for round, dark vowels (E, F).

export type MouthShape = 'X' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export type Talk = {
  fps: number;
  /** One shape letter per frame from the start of the clip, already leading the sound by LEAD frames. */
  mouth: string;
  /** Frames of the stressed beats (loudness peaks), in clip frames. */
  stress: number[];
  /** Spoken stretches [start, end] in clip frames, split at pauses. */
  phrases: [number, number][];
};
