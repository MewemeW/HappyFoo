import type { Species } from '../pets/types';
import type { V3 } from './math';

/** An ellipsoid part: centre and radii in its frame (torso or head). */
export interface Blob {
  c: V3;
  r: V3;
}

export interface LegDims {
  /** joint on the torso (shoulder or hip), z is the side offset */
  joint: V3;
  l1: number;
  l2: number;
  /** widths: upper bone, lower bone, paw */
  w: [number, number, number];
}

export interface Body3D {
  species: Species;
  fur: string;
  shade: string;
  torso: Blob[];
  neckBase: V3;
  /** head centre relative to the neck base, in head frame */
  neckToHead: V3;
  head: Blob[];
  front: LegDims;
  hind: LegDims;
  /** paw length (wrist/hock to toe) used to place targets */
  pawUp: { front: number; hind: number };
  tailBase: V3;
  tail: { n: number; seg: number; w0: number; w1: number };
  eye: { at: V3; n: V3; r: [number, number] };
  nose: Blob;
  noseTri?: boolean;
  cheek: V3;
  whiskers?: [V3, V3][];
  ear: 'cat' | 'dog';
  earTint?: string;
  /** walk cycle period (s) and stride */
  gait: { period: number; stride: number; lift: number };
}

export const CAT3D: Body3D = {
  species: 'cat',
  fur: '#fffdf8',
  shade: '#efe9de',
  torso: [
    { c: [28, 64, 0], r: [22, 24, 21] },
    { c: [2, 61, 0], r: [30, 20, 19] },
    { c: [-28, 63, 0], r: [21, 22, 22] },
    { c: [42, 78, 0], r: [12, 16, 11] },
  ],
  neckBase: [44, 84, 0],
  neckToHead: [8, 13, 0],
  head: [
    { c: [0, 0, 0], r: [17, 16, 17] },
    { c: [5, -5, 0], r: [15, 12, 18] },
    { c: [16, -6, 0], r: [8, 7, 8] },
  ],
  front: { joint: [32, 56, 9], l1: 27, l2: 25, w: [13, 9, 9] },
  hind: { joint: [-30, 58, 10], l1: 27, l2: 27, w: [19, 10, 8.5] },
  pawUp: { front: 7, hind: 15 },
  tailBase: [-47, 72, 0],
  tail: { n: 10, seg: 8.6, w0: 7.5, w1: 5.5 },
  eye: { at: [12.5, 3, 8.5], n: [0.78, 0.14, 0.6], r: [5, 4.1] },
  nose: { c: [23.2, -4.2, 0], r: [1.8, 1.6, 2.6] },
  noseTri: true,
  cheek: [8, -7, 16],
  whiskers: [
    [[20, -8, 5], [38, -6, 22]],
    [[20, -9, 5], [37, -11, 21]],
    [[19, -10, 4.5], [34, -15, 19]],
  ],
  ear: 'cat',
  gait: { period: 0.95, stride: 22, lift: 8 },
};

export const DOG3D: Body3D = {
  species: 'dog',
  fur: '#fffaf0',
  shade: '#f1e8d8',
  torso: [
    { c: [28, 66, 0], r: [25, 27, 21] },
    { c: [0, 62, 0], r: [30, 21, 18] },
    { c: [-28, 64, 0], r: [21, 22, 19] },
    { c: [43, 82, 0], r: [14, 17, 13] },
  ],
  neckBase: [46, 88, 0],
  neckToHead: [8, 13, 0],
  head: [
    { c: [0, 0, 0], r: [19, 18, 18] },
    { c: [8, -5, 0], r: [15, 13, 16] },
    { c: [23, -8, 0], r: [14, 9, 10] },
  ],
  front: { joint: [32, 58, 10], l1: 29, l2: 27, w: [15, 11, 11] },
  hind: { joint: [-29, 60, 11], l1: 28, l2: 29, w: [20, 12, 10] },
  pawUp: { front: 7, hind: 15 },
  tailBase: [-46, 76, 0],
  tail: { n: 8, seg: 7.5, w0: 9.5, w1: 7 },
  eye: { at: [14, 6, 9.5], n: [0.74, 0.2, 0.62], r: [4.6, 4.2] },
  nose: { c: [36.5, -6, 0], r: [4.2, 3.6, 5] },
  cheek: [10, -6, 15],
  ear: 'dog',
  earTint: '#efcf9f',
  gait: { period: 0.66, stride: 24, lift: 9 },
};

export const BODY3D: Record<Species, Body3D> = { cat: CAT3D, dog: DOG3D };
