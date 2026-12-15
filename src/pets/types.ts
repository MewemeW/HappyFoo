export type PetId = 'mitten-ink' | 'bingo-ink';
export type Species = 'cat' | 'dog';
export type Pt = [number, number];

/** Everything the pet can be doing. The engine picks one; PetView draws it. */
export type Pose =
  | 'idle'
  | 'react'
  | 'drink'
  | 'stretch'
  | 'tiptoe'
  | 'fish'
  | 'fight'
  | 'tired'
  | 'sign'
  | 'sleep'
  | 'walk'
  | 'greet'
  | 'spin';

/** Body postures a real cat or dog takes. Every pose is drawn from one of these. */
export type StanceId = 'stand' | 'sit' | 'lie' | 'bow' | 'rear' | 'curl';
export type TailMode = 'up' | 'wrap' | 'rest' | 'curl';
export type LimbKind = 'front' | 'hind' | 'foot';

/** A leg drawn as an ink "tube" from its hip or shoulder (local 0,0) down to the paw. */
export interface Limb {
  at: Pt;
  d: string;
  kind: LimbKind;
  rot?: number;
  /** drawn over the body (paws tucked in front), instead of behind it */
  over?: boolean;
}

export interface Stance {
  body: string;
  /** open line for the thigh, drawn over the body */
  haunch?: string;
  far: Limb[];
  near: Limb[];
  head: { at: Pt; rot: number };
  tail: { at: Pt; rot: number; mode: Record<Species, TailMode>; front?: boolean };
}

/** Head in local coordinates: the neck joint is (0,0), the pet faces right. */
export interface HeadArt {
  skull: string;
  earFar: { d: string; base: Pt };
  earNear: { d: string; base: Pt; tint?: string; inner?: string };
  eye: Pt;
  eyeR: Pt;
  nose: string;
  noseTip: Pt;
  cheek: Pt;
  whiskers?: string;
  lines?: string[];
}

/**
 * A pet is drawn facing right in a 240-wide box with the ground at y=212. Every part is a plain
 * SVG path string, so an artist can redraw any of them without touching the animation code.
 */
export interface PetSpec {
  id: PetId;
  name: string;
  label: string;
  species: Species;
  fur: string;
  head: HeadArt;
  tail: Record<TailMode, string>;
  tailW: number;
  legW: number;
  stances: Record<StanceId, Stance>;
}
