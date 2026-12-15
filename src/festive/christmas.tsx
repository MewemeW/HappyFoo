/**
 * Christmas: a Santa hat, and a little Christmas tree behind the pet.
 * To change either, see README.md in this folder — the outfit at the bottom is all that the app
 * reads.
 */
import { CREAM, GOLD, PAPER, RED, Twinkle, type DrawnProps, type Outfit } from './kit';

/** The first Santa hat (batch 3, round 1): small and upright. Kept to switch back to. */
export function SantaHatV1() {
  return (
    <g className="outfit">
      <path className="outfit-line" fill={RED} d="M-12 -3 C-10 -12 -9 -22 -13 -31 C-6 -26 4 -19 12 -3 Z" />
      <path className="outfit-line" d="M-6 -20 C-4 -16 -1 -12 1 -8" opacity={0.45} fill="none" />
      <path className="outfit-line" fill={PAPER} d="M-15 0 C-15 -5 -12 -6 -8 -6 L9 -6 C13 -6 15 -4 15 0 C15 4 12 5 9 5 L-9 5 C-13 5 -15 4 -15 0 Z" />
      <circle className="outfit-line" fill={PAPER} cx={-14} cy={-32} r={4.6} />
    </g>
  );
}

/**
 * The Santa hat after the 2026-12-07 pictures (output/imagegen/*-christmas-*.png): a big soft red
 * crown that sits low over the head, its tip flopping back and down to a fat pompom, and a thick
 * rounded fur brim. Brim centred on (0, 0); the face looks toward +x.
 */
export function SantaHat() {
  return (
    <g>
      <path className="outfit-line" fill={RED}
        d="M12 -4 C12 -16 8 -24 0 -24 C-10 -24 -18 -16 -21 -6 L-17 -5 Q-15 -11 -12 -12 Q-11 -9 -12 -4 Z" />
      <path className="outfit-line" fill="none" opacity={0.4} d="M-12 -12 Q-9 -18 -4 -19" />
      <path className="outfit-line" fill={CREAM}
        d="M-15 -3 Q-15 -7 -11 -7 Q0 -5 11 -7 C16 -8 17 -1 12 0 Q0 3 -12 0 Q-15 0 -15 -3 Z" />
      <circle className="outfit-line" cx={-19} cy={-4} r={4.5} fill={CREAM} />
    </g>
  );
}

/** The same hat seen from the front: the tip flops over to the viewer's right. */
export function SantaHatFront() {
  return <g transform="scale(-1 1)"><SantaHat /></g>;
}

/**
 * A little Christmas tree beside the pet: three wavy tiers, a gold star, a few baubles, a string
 * of lights and a present at its foot. View units, the trunk's foot at (0, 0).
 */
export function XmasTree({ t }: { t: number }) {
  // the lights twinkle in turn
  const on = (i: number) => 0.45 + 0.55 * Math.max(0, Math.sin(t * 2.2 + i * 1.7));
  return (
    <g className="outfit xmas-tree">
      <rect className="outfit-line" x={-4} y={-9} width={8} height={9} rx={1} fill="#a8774b" />
      <path
        className="outfit-line"
        fill="#3f9a5b"
        d="M0 -76 C4 -68 9 -60 15 -52 C11 -52 9 -51 7 -50 C12 -42 18 -35 24 -29 C19 -29 16 -28 13 -27 C19 -20 25 -14 31 -9 C10 -7 -10 -7 -31 -9 C-25 -14 -19 -20 -13 -27 C-16 -28 -19 -29 -24 -29 C-18 -35 -12 -42 -7 -50 C-9 -51 -11 -52 -15 -52 C-9 -60 -4 -68 0 -76 Z"
      />
      <path className="outfit-line" fill="none" opacity={0.75} d="M-12 -44 Q2 -38 13 -46 M-19 -24 Q0 -16 21 -26" stroke={GOLD} />
      {(
        [
          [-6, -56, RED],
          [6, -40, '#2e6bd1'],
          [-10, -33, GOLD],
          [14, -17, RED],
          [-17, -15, '#2e6bd1'],
          [2, -22, GOLD],
        ] as [number, number, string][]
      ).map(([x, y, c], i) => (
        <circle key={i} className="outfit-line" cx={x} cy={y} r={2.4} fill={c} style={{ strokeWidth: 1 }} opacity={on(i)} />
      ))}
      <path className="outfit-line" fill={GOLD} d="M0 -85 L2.4 -80 L7.6 -79.4 L3.7 -75.8 L4.7 -70.6 L0 -73.2 L-4.7 -70.6 L-3.7 -75.8 L-7.6 -79.4 L-2.4 -80 Z" />
      {/* a present at its foot */}
      <rect className="outfit-line" x={-31} y={-12} width={15} height={12} rx={1} fill={RED} />
      <path d="M-23.5 -12 L-23.5 0 M-31 -6 L-16 -6" stroke={GOLD} strokeWidth={2} fill="none" />
      <path className="outfit-line" fill="none" d="M-23.5 -12 q-5 -6 -6 -1 q3 2 6 1 q5 -6 6 -1 q-3 2 -6 1" stroke={GOLD} />
    </g>
  );
}

const GREEN = '#3f9a5b';

/** A spiky holly leaf from (0, 0) along +x, `len` long. */
function hollyLeaf(len: number, rot: number, key: string) {
  const w = len * 0.32;
  const d = `M0 0 L${len * 0.2} ${-w * 0.7} L${len * 0.32} ${-w * 0.35} L${len * 0.5} ${-w} L${len * 0.62} ${-w * 0.45} L${len * 0.82} ${-w * 0.8} L${len} 0 L${len * 0.82} ${w * 0.8} L${len * 0.62} ${w * 0.45} L${len * 0.5} ${w} L${len * 0.32} ${w * 0.35} L${len * 0.2} ${w * 0.7} Z`;
  return (
    <g key={key} transform={`rotate(${rot})`}>
      <path className="outfit-line" d={d} fill={GREEN} style={{ strokeWidth: 1 }} />
      <path className="outfit-line" d={`M${len * 0.12} 0 L${len * 0.85} 0`} fill="none" style={{ strokeWidth: 0.7 }} />
    </g>
  );
}

/** A holly sprig: two leaves and three red berries, centred on (0, 0). */
export function Holly() {
  return (
    <g>
      {hollyLeaf(10, 200, 'l')}
      {hollyLeaf(10, -20, 'r')}
      {(
        [
          [-1.6, -0.6],
          [1.6, -0.6],
          [0, 1.6],
        ] as [number, number][]
      ).map(([x, y], i) => (
        <circle key={i} className="outfit-line" cx={x} cy={y} r={1.9} fill={RED} style={{ strokeWidth: 1 }} />
      ))}
    </g>
  );
}

/** A present: a box with a gold ribbon and bow, its bottom middle at (x, 0). */
function present(x: number, w: number, h: number, cloth: string, key: string) {
  const l = x - w / 2;
  return (
    <g key={key}>
      <rect className="outfit-line" x={l} y={-h} width={w} height={h} rx={1} fill={cloth} />
      <rect className="outfit-line" x={l - 1} y={-h - 3} width={w + 2} height={4} rx={1} fill={cloth} />
      <path d={`M${x} ${-h - 3} L${x} 0`} stroke={GOLD} strokeWidth={2.6} />
      <path className="outfit-line" fill={GOLD} style={{ strokeWidth: 1 }} d={`M${x} ${-h - 3} C${x - 2} ${-h - 8} ${x - 7} ${-h - 7} ${x - 5} ${-h - 4} Z M${x} ${-h - 3} C${x + 2} ${-h - 8} ${x + 7} ${-h - 7} ${x + 5} ${-h - 4} Z`} />
    </g>
  );
}

/** A candy cane leaning at `rot` degrees, its foot at (x, 0). */
function candyCane(x: number, rot: number) {
  const d = 'M0 0 L0 -17 C0 -23 8 -23 8 -18';
  return (
    <g transform={`translate(${x} 0) rotate(${rot})`}>
      <path d={d} fill="none" stroke="currentColor" strokeWidth={4.6} strokeLinecap="round" />
      <path d={d} fill="none" stroke={PAPER} strokeWidth={2.8} strokeLinecap="round" />
      <path d={d} fill="none" stroke={RED} strokeWidth={2.8} strokeDasharray="2.2 2.2" />
    </g>
  );
}

/**
 * A pile of presents, after the 2026-12-07 pictures: a big red box, a green one with a little
 * gold one on top, a candy cane leaning on them, a holly sprig, and gold sparkles twinkling
 * around. View units, its foot at (0, 0).
 */
export function GiftPile({ t }: DrawnProps) {
  return (
    <g>
      {candyCane(16, 14)}
      {present(-8, 18, 15, RED, 'big')}
      {present(9.5, 13, 10, GREEN, 'small')}
      <g transform="translate(0 -13)">{present(9.5, 9, 7, GOLD, 'top')}</g>
      <g transform="translate(-11 -22) rotate(-12)">
        <Holly />
      </g>
      <Twinkle x={-20} y={-28} r={3} t={t} i={0} />
      <Twinkle x={20} y={-33} r={3.4} t={t} i={1} />
    </g>
  );
}

/** A small six-armed snowflake in the ink colour. */
function flake(x: number, y: number, r: number, key: number, opacity: number) {
  let d = '';
  for (let j = 0; j < 3; j++) {
    const a = (j * 60 * Math.PI) / 180;
    d += `M${x - r * Math.cos(a)} ${y - r * Math.sin(a)} L${x + r * Math.cos(a)} ${y + r * Math.sin(a)} `;
  }
  return <path key={key} d={d} className="outfit-line" fill="none" style={{ strokeWidth: 0.9 }} opacity={opacity} />;
}

/**
 * Around the Christmas tree: a few snowflakes drifting down and gold sparkles twinkling.
 * Same units as the tree (its trunk's foot at 0, 0).
 */
export function TreeAir({ t }: DrawnProps) {
  const flakes = [
    [-34, 0, 2.6],
    [-14, 37, 2],
    [12, 71, 2.4],
    [36, 19, 2],
    [-26, 53, 1.8],
    [26, 89, 2.2],
  ];
  return (
    <g>
      {flakes.map(([x0, off, r], i) => {
        const y = -112 + ((t * 10 + off) % 108);
        const x = x0 + 3 * Math.sin(t * 0.9 + i * 1.7);
        const o = Math.min(1, (y + 112) / 12, -y / 14);
        return flake(x, y, r, i, Math.max(0, o));
      })}
      <Twinkle x={-22} y={-74} r={3.4} t={t} i={2} />
      <Twinkle x={21} y={-86} r={2.8} t={t} i={3} />
      <Twinkle x={30} y={-46} r={2.6} t={t} i={4} />
    </g>
  );
}

export const christmas: Outfit = {
  label: '圣诞帽',
  hat: SantaHat,
  hatFront: SantaHatFront,
  beside: [
    { piece: TreeAir, at: { cat: -120, dog: -132 }, scale: 1.18 },
    { piece: XmasTree, at: { cat: -120, dog: -132 }, scale: 1.18 },
    { piece: GiftPile, at: { cat: -170, dog: -174 }, scale: 1.26 },
  ],
};
