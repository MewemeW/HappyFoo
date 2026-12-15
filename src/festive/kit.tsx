/**
 * The shape of a festival outfit, and the bits every outfit file shares.
 *
 * An outfit is a hat and, optionally, something standing beside the pet. Each piece is either
 * a React component drawn in SVG (the ones we drew in code), or a picture file put in
 * public/festive/ — an .svg or a .png from anywhere. See README.md in this folder.
 */
import type { ComponentType } from 'react';

/** The hat's brim is this wide in view units: a hat piece is drawn to fit it. */
export const BRIM = 30;

/**
 * A picture file in public/festive/, with the box it fills in the piece's own units
 * (`x`, `y` = its top-left corner). For a hat the units are the brim's (brim centred on 0, 0,
 * BRIM wide, top of the hat toward −y, the face toward +x). For a thing beside the pet they are
 * view units with its foot at (0, 0) — the pet is about 100 units tall.
 */
export interface Picture {
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Drawn in code: `t` is the time in seconds, for anything that sways or twinkles (it stays 0 when
 * the system asks for less motion). `flip` is true when the piece ends up mirrored on screen, so
 * writing on it (the 福) can be turned back to read the right way.
 */
export interface DrawnProps {
  t: number;
  flip?: boolean;
}
export type Drawn = ComponentType<DrawnProps>;

export type Piece = Drawn | Picture;

export interface Outfit {
  /** shown in the time machine's 装扮 chips */
  label: string;
  /** the hat, brim centred on (0, 0) and BRIM wide; the face looks toward +x */
  hat?: Piece;
  /** the hat on drawings that face you (front, happy, curious…); `hat` if left out */
  hatFront?: Piece;
  /** things standing behind the pet's back (a tree, a lantern, a pile of presents), drawn in order */
  beside?: Beside[];
}

/** One thing standing behind the pet. */
export interface Beside {
  piece: Piece;
  /** how far behind the pet's feet its foot stands, for each species (view units, negative = behind) */
  at: { cat: number; dog: number };
  /** its size (1 = as drawn) */
  scale?: number;
  /** flip it left to right */
  mirror?: boolean;
}

/** Puts a piece on the page, whatever kind it is. */
export function PieceView({ piece, t, flip = false }: { piece: Piece; t: number; flip?: boolean }) {
  if (typeof piece === 'function') {
    const P = piece;
    return <P t={lessMotion() ? 0 : t} flip={flip} />;
  }
  const p = piece as Picture;
  return <image href={`${import.meta.env.BASE_URL}${p.src.replace(/^\//, '')}`} x={p.x} y={p.y} width={p.w} height={p.h} preserveAspectRatio="xMidYMid meet" />;
}

/** Shared cloth colours for the drawn outfits; lines use the ink colour (`.outfit-line`). */
export const RED = '#d9412f';
export const GOLD = '#efb73e';
export const PAPER = '#fffdf8';
/** fur trim and pompoms on the second-round hats */
export const CREAM = '#fbefd5';

const lessMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A four-pointed gold sparkle at (x, y), `r` across its points, pulsing with `t` (phase `i`). */
export function Twinkle({ x, y, r, t, i = 0 }: { x: number; y: number; r: number; t: number; i?: number }) {
  const k = t === 0 ? 1 : 0.55 + 0.45 * Math.max(0, Math.sin(t * 2.6 + i * 2.1));
  const q = r * 0.28;
  return (
    <path
      className="outfit-line"
      fill={GOLD}
      style={{ strokeWidth: 0.9 }}
      transform={`translate(${x} ${y}) scale(${k})`}
      d={`M0 ${-r} Q${q} ${-q} ${r} 0 Q${q} ${q} 0 ${r} Q${-q} ${q} ${-r} 0 Q${-q} ${-q} 0 ${-r} Z`}
    />
  );
}
