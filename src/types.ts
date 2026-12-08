// A skin is a character as data: shape numbers, colours and hair. The library draws it.

export type Clump = {
  /** Around the head in degrees: 0 = front centre, + = toward the character's left (screen right in front view). */
  az: number;
  /** Up the head in degrees: 0 = level with the centre, 90 = crown. */
  el: number;
  /** Length and root width, in cranium radii. */
  len: number;
  w: number;
  /** 0 = hangs along the head, 1 = sticks straight out. */
  lift?: number;
  /** Turn around the root normal, in degrees (sweeps a fringe sideways). */
  sweep?: number;
  /** Bend of the lock, -1..1. */
  curl?: number;
  /**
   * Long hair: after its arc over the head the lock falls this far (cranium radii) with gravity, in screen space,
   * so it hangs past the neck onto the shoulders and back whatever way the head turns.
   */
  fall?: number;
  /** Where a falling lock lies: 'back' = behind the neck and body (default), 'front' = over the shoulders. */
  drape?: 'back' | 'front';
  /** Sideways spread of a falling lock away from the face, in cranium radii (default 0.25). */
  flare?: number;
  /** Grey mix for this lock, 0..1 (a grey streak); palette.hairGrey. */
  grey?: number;
};

/** Age marks, each 0 (none) .. 1 (strong). They are drawn as thin warm lines, never as dark patches. */
export type AgeMarks = {
  underEye?: number;
  /** Nasolabial (smile) folds, nose to mouth corners. */
  smile?: number;
  forehead?: number;
  crowsFeet?: number;
  /** A small crease between the lower lip and the chin. */
  chin?: number;
};

export type HeadShape = {
  /** Half-widths of the face at the cheekbone, the jaw corner and the chin, in cranium radii. */
  cheek: number;
  jaw: number;
  chin: number;
  /** How far below the cranium centre the chin ends. */
  chinY: number;
  /** How far forward the face sits (z of the face front at cheek level; the cranium front is at 1). */
  depth: number;
  eyeX: number;
  eyeY: number;
  /** Eye half-width and half-height. */
  eyeW: number;
  eyeH: number;
  /** Iris radius relative to eyeH. */
  iris: number;
  /** Outer eye corner drop against the inner one, in eyeH: + = soft and droopy, - = sharp and lifted. */
  eyeTilt?: number;
  browY: number;
  /** Brow thickness at the inner end, in cranium radii. */
  browThick?: number;
  noseY: number;
  noseLen: number;
  mouthY: number;
  mouthW: number;
  earY: number;
  earSize: number;
  /** Hairline heights (y): at the forehead, at the sideburn tip and at the nape. */
  hairFront: number;
  hairSide?: number;
  hairBack: number;
  /** Hair volume: the hair cap is the cranium scaled by this. */
  puff: number;
  clumps: Clump[];

  // Everything below is optional; leaving it out draws the head exactly as before.
  /** Eye opening: + = rounder (taller arch, fuller lower lid), - = narrower. */
  eyeRound?: number;
  /** Hooded upper lid, 0..1: the lid crease sits lower, closer to the lash line (age, some eye types). */
  hood?: number;
  /** Brow arch and length multipliers (1 = default). */
  browArch?: number;
  browLen?: number;
  /** Nose drawing size multiplier (1 = default). */
  noseSize?: number;
  /** Upper and lower lash weight (1 = default). Above 1 the outer corner gets lash flicks. */
  lash?: number;
  lowerLash?: number;
  /** Lip tone and lower-lip line, 0..1 (palette.lip). */
  lips?: number;
  /** Freckles over the nose and cheeks, 0..1 (palette.freckle). */
  freckles?: number;
  /** Short beard and moustache along the jaw, 0 (none) .. 1 (full, trimmed); 0.3 reads as stubble (palette.beard). */
  beard?: number;
  marks?: AgeMarks;
  /** Face values this character rests at, added to every Face (a slight smile, raised brows). */
  rest?: {smile?: number; browRaise?: number; browWorry?: number; lid?: number};
  /** Whole-hair grey mix, 0..1 (palette.hairGrey). */
  grey?: number;
  /** A bun (sphere of radius r on the hair, az/el in degrees), drawn behind the head. */
  bun?: {az: number; el: number; r: number};
  /** A hair tie (ponytail band) at az/el; combed lines on the cap run toward it. */
  tie?: {az: number; el: number};
  /** Combed strand lines on the cap toward the tie (or the crown), 0..1. */
  combed?: number;
  /** Rounder hairline: the temples sit lower than the centre (pulled-back hair), 0..1. */
  hairArch?: number;
  /** A man's short cut at the sides, 0..1: the hairline stays high over the temple and comes down only as a narrow
   *  sideburn just in front of the ear, instead of a broad wedge toward the brow. */
  temple?: number;
  /** Sideburns, 0..1 (default 1): how far the hair, and a beard, come down in front of the ear. At 0 the hair stops
   *  above the ear and a beard starts below the middle of it. */
  sideburn?: number;
  /** A parting: azimuth in degrees (0 = centre) of a line from the hairline back over the crown. */
  part?: number;
  /** No hair at all: the bare skull (also the face-comparison test). */
  bald?: boolean;
};

export type Palette = {
  line: string;
  skin: string;
  skinShade: string;
  blush: string;
  hair: string;
  hairShade: string;
  hairShine: string;
  irisTop: string;
  irisBottom: string;
  pupil: string;
  white: string;
  mouth: string;
  tongue: string;
  brow: string;
  [part: string]: string;
};

/**
 * Body proportions, in head heights (1 = crown to chin). One shared skeleton; these numbers make the character.
 * "w" values are half-widths across the body (left-right), "d" values are half-depths (front-back).
 */
export type BodyShape = {
  /** Segment lengths. */
  ankle: number;
  shin: number;
  thigh: number;
  lowerSpine: number;
  upperSpine: number;
  neck: number;
  /** Skull base to cranium centre: up and forward. */
  headUp: number;
  headFwd: number;
  upperArm: number;
  forearm: number;
  hand: number;
  foot: number;
  /** Half-distance between the shoulder joints and between the hip joints. */
  shoulderW: number;
  hipW: number;
  /** How far the shoulder joints sit below the chest joint (top of the spine). */
  shoulderDrop: number;
  /** Torso cross-sections. */
  chest: {w: number; d: number};
  waist: {w: number; d: number};
  hips: {w: number; d: number};
  /** Limb radii: [start, end]. */
  neckR: number;
  upperArmR: [number, number];
  forearmR: [number, number];
  thighR: [number, number];
  shinR: [number, number];
  /** Optional: forward bust volume at the chest (0 = flat), and how far the belly rounds forward. */
  bust?: number;
  belly?: number;
};

/** Clothes as numbers, in head heights. Looseness is added to the body radii. */
export type Outfit = {
  /** Hoodie: extra half-width/depth over the torso, hem drop below the hip joint, hood bulk. */
  hoodieLoose: number;
  hem: number;
  hood: number;
  /** Sleeves: extra radius over the arm, cuff length. */
  sleeveLoose: number;
  cuff: number;
  /** Trousers: extra radius over the leg, hem flare. */
  trouserLoose: number;
  flare: number;
  /** Shoes: half-width at the ball, height at the heel collar, sole thickness. */
  shoeW: number;
  shoeH: number;
  sole: number;
  /** Which garments (defaults: hoodie, trousers, sneaker). The hoodie numbers above serve every top. */
  top?: 'hoodie' | 'tee' | 'cardigan';
  bottom?: 'trousers' | 'skirt';
  shoe?: 'sneaker' | 'flat';
  /** Sleeve end along the arm: 0 = shoulder, 1 = upper arm only, 2 = wrist. Default 2. */
  sleeve?: number;
  /** Skirt: length below the hip joint and extra flare at the hem (head heights). */
  skirtLen?: number;
  skirtFlare?: number;
};

/** A character's habitual stance, added to any pose by `applyPosture` (src/body/build.ts). Angles in degrees. */
export type Posture = {
  /** Pelvis tilt, + = forward; lower and upper spine bends, + = forward (rounding). */
  pelvis?: number;
  spine?: number;
  chest?: number;
  /** Neck lean, + = forward; head pitch, + = looks down (a stooped person tips the head up to compensate). */
  neck?: number;
  headPitch?: number;
  /** Arms hang a little out (deg) and forward (deg); knee softness (deg); extra half stance width (head heights). */
  armOut?: number;
  armFwd?: number;
  knee?: number;
  stance?: number;
};

export type Skin = {
  name: string;
  head: HeadShape;
  body: BodyShape;
  /** Clothes; optional so bare skins still render. */
  outfit?: Outfit;
  palette: Palette;
  /** Outline width in px at a head radius of 100 px. */
  line: number;
  /** Standing height in cm, crown to floor. Used by `placeScale` so characters share one scene scale. */
  height?: number;
  /** Habitual stance added to poses. */
  posture?: Posture;
};

/** Cranium radius in head heights (1 head height = crown to chin). */
export const craniumR = (h: HeadShape) => 1 / (1 + h.chinY);
