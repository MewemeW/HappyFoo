import type { PetId, PetSpec, StanceId, Stance } from './types';

/**
 * Side-view postures shared by both pets (they face right, ground at y=212). Legs are listed
 * far side first; far legs are drawn lighter behind the body to give depth.
 */
const STANCES: Record<StanceId, Stance> = {
  // standing / walking on four legs
  stand: {
    body: 'M150 112 C162 108 174 114 175 128 C176 146 166 158 150 162 C128 167 100 167 82 162 C64 157 58 140 66 128 C76 114 112 118 150 112 Z',
    haunch: 'M66 134 C74 124 98 126 102 142 C105 154 96 162 86 163',
    far: [
      { at: [143, 150], d: 'M0 0 C1 22 0 44 1 61', kind: 'front' },
      { at: [94, 148], d: 'M0 0 C9 16 6 30 -2 42 C-4 49 -1 57 0 63', kind: 'hind' },
    ],
    near: [
      { at: [156, 150], d: 'M0 0 C1 22 0 44 1 61', kind: 'front' },
      { at: [82, 148], d: 'M0 0 C9 16 6 30 -2 42 C-4 49 -1 57 0 63', kind: 'hind' },
    ],
    head: { at: [162, 118], rot: 0 },
    tail: { at: [68, 128], rot: 0, mode: { cat: 'up', dog: 'curl' } },
  },
  // sitting upright, hind legs folded under the haunch
  sit: {
    body: 'M146 104 C160 110 166 140 163 172 C161 194 158 208 144 210 L104 210 C84 208 80 190 88 170 C98 146 122 106 146 104 Z',
    haunch: 'M94 182 C100 162 130 162 137 184 C141 200 132 209 116 210',
    far: [{ at: [146, 160], d: 'M0 0 C0 20 0 36 1 50', kind: 'front' }],
    near: [
      { at: [155, 160], d: 'M0 0 C0 20 0 36 1 50', kind: 'front' },
      { at: [114, 207], d: 'M0 0 L24 1', kind: 'foot', over: true },
    ],
    head: { at: [150, 110], rot: -6 },
    tail: { at: [96, 204], rot: 0, mode: { cat: 'wrap', dog: 'curl' }, front: true },
  },
  // lying down like a sphinx, front legs stretched forward on the floor
  lie: {
    body: 'M146 148 C162 150 170 166 168 186 C166 202 158 210 144 210 L84 210 C66 208 60 190 66 174 C74 156 114 146 146 148 Z',
    haunch: 'M76 188 C80 172 104 170 111 186 C115 200 106 209 94 210',
    far: [{ at: [142, 196], d: 'M0 0 C12 4 26 8 38 9', kind: 'front' }],
    near: [
      { at: [150, 200], d: 'M0 0 C12 4 26 7 38 8', kind: 'front' },
      { at: [96, 207], d: 'M0 0 L20 1', kind: 'foot', over: true },
    ],
    head: { at: [152, 152], rot: 0 },
    tail: { at: [68, 204], rot: 0, mode: { cat: 'rest', dog: 'rest' } },
  },
  // play bow / forward stretch: chest down, rump up
  bow: {
    body: 'M158 162 C172 168 178 184 168 194 C158 202 144 198 132 190 C110 174 90 156 74 142 C62 130 66 112 82 112 C100 112 140 144 158 162 Z',
    haunch: 'M68 128 C72 114 94 112 100 126 C104 138 96 148 86 150',
    far: [
      { at: [150, 188], d: 'M0 0 C14 8 28 14 42 19', kind: 'front' },
      { at: [94, 134], d: 'M0 0 C6 24 4 52 2 77', kind: 'hind' },
    ],
    near: [
      { at: [160, 190], d: 'M0 0 C14 8 28 13 42 18', kind: 'front' },
      { at: [82, 132], d: 'M0 0 C6 24 4 52 2 79', kind: 'hind' },
    ],
    head: { at: [162, 166], rot: -4 },
    tail: { at: [70, 120], rot: -12, mode: { cat: 'up', dog: 'curl' } },
  },
  // up on the hind legs, front paws raised
  rear: {
    body: 'M140 80 C153 86 157 112 151 138 C145 164 128 184 110 184 C94 184 89 166 95 144 C103 114 120 78 140 80 Z',
    haunch: 'M94 164 C97 150 118 148 123 164 C127 180 119 190 106 190',
    far: [
      { at: [139, 106], d: 'M0 0 C10 6 18 14 22 26', kind: 'front', rot: -12 },
      { at: [118, 184], d: 'M0 0 C6 10 4 18 2 26 L16 27', kind: 'hind' },
    ],
    near: [
      { at: [147, 110], d: 'M0 0 C10 6 18 14 22 26', kind: 'front' },
      { at: [106, 184], d: 'M0 0 C6 10 4 18 2 26 L16 27', kind: 'hind' },
    ],
    head: { at: [142, 86], rot: -8 },
    tail: { at: [98, 176], rot: 30, mode: { cat: 'rest', dog: 'curl' } },
  },
  // curled up asleep, tail wrapped round
  curl: {
    body: 'M146 154 C166 160 172 184 165 199 C158 210 140 212 120 212 L92 212 C70 210 62 192 70 176 C80 158 116 150 146 154 Z',
    haunch: 'M80 192 C84 178 104 176 111 192',
    far: [],
    near: [{ at: [148, 205], d: 'M0 0 L16 2', kind: 'foot', over: true }],
    head: { at: [146, 184], rot: 20 },
    tail: { at: [74, 205], rot: 0, mode: { cat: 'wrap', dog: 'wrap' }, front: true },
  },
};

// ---------- Mitten · line-drawn cat ----------
const mitten: PetSpec = {
  id: 'mitten-ink',
  name: 'Mitten',
  label: 'Mitten · 线条猫',
  species: 'cat',
  fur: '#fffdf8',
  head: {
    skull: 'M-6 -4 C-10 -20 0 -34 18 -36 C32 -37 42 -30 45 -20 C46 -17 50 -15 51 -12 C52 -8 48 -5 44 -4 C40 2 30 6 18 6 C6 6 -2 2 -6 -4 Z',
    earFar: { d: 'M0 -26 L3 -50 L14 -32 Z', base: [6, -28] },
    earNear: { d: 'M12 -30 L20 -55 L32 -33 Z', base: [22, -32], inner: 'M17 -35 L20 -47 L26 -36' },
    eye: [33, -20],
    eyeR: [2.9, 4],
    nose: 'M47.5 -14.5 L52 -13.2 L49.6 -10 Z',
    noseTip: [51, -12],
    cheek: [26, -4],
    whiskers: 'M44 -7 l21 -5 M44 -5 l20 1 M43 -3 l17 6',
    lines: ['M22 4 C30 2 38 -1 44 -5'],
  },
  tail: {
    up: 'M0 0 C-16 -4 -28 -20 -28 -42 C-28 -56 -20 -64 -12 -61',
    wrap: 'M0 0 C-12 2 -14 8 -2 8 C20 8 44 8 64 3',
    rest: 'M0 0 C-16 4 -32 6 -46 2 C-53 0 -56 -5 -51 -8',
    curl: 'M0 0 C-16 -4 -28 -20 -28 -42 C-28 -56 -20 -64 -12 -61',
  },
  tailW: 7,
  legW: 9,
  stances: STANCES,
};

// ---------- Bingo · line-drawn mutt (one ear up, one folded) ----------
const bingo: PetSpec = {
  id: 'bingo-ink',
  name: 'Bingo',
  label: 'Bingo · 线条狗',
  species: 'dog',
  fur: '#fffaf0',
  head: {
    skull: 'M-8 -2 C-12 -20 -2 -36 16 -38 C30 -39 38 -32 40 -25 C45 -22 54 -20 60 -16 C64 -13 63 -6 58 -4 C50 -1 42 2 34 4 C20 8 2 8 -8 -2 Z',
    earFar: { d: 'M4 -31 C2 -45 6 -57 12 -61 C19 -53 21 -43 19 -34 Z', base: [11, -33] },
    earNear: {
      d: 'M8 -33 C14 -41 27 -41 29 -32 C31 -24 27 -16 21 -12 C19 -18 15 -24 8 -26 Z',
      base: [18, -34],
      tint: '#efcf9f',
    },
    eye: [30, -24],
    eyeR: [3.1, 3.8],
    nose: 'M56 -19 C60 -21 65 -18 65 -14 C65 -11 61 -10 58 -11 C56 -12 55 -16 56 -19 Z',
    noseTip: [63, -14],
    cheek: [34, -4],
    lines: ['M38 -25 C42 -27 46 -26 49 -23'],
  },
  tail: {
    up: 'M0 0 C-8 -10 -8 -28 6 -32 C16 -34 22 -26 16 -20',
    curl: 'M0 0 C-8 -10 -8 -28 6 -32 C16 -34 22 -26 16 -20',
    wrap: 'M0 0 C-12 2 -12 8 2 8 C24 8 44 8 60 3',
    rest: 'M0 0 C-14 2 -28 2 -40 -2',
  },
  tailW: 9,
  legW: 11,
  stances: STANCES,
};

export const PETS: Record<PetId, PetSpec> = {
  'mitten-ink': mitten,
  'bingo-ink': bingo,
};
export const PET_ORDER: PetId[] = ['mitten-ink', 'bingo-ink'];
export const DEFAULT_PET: PetId = 'mitten-ink';
