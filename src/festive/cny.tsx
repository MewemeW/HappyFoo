/**
 * Chinese New Year: a lion-dance hat (one eye from the side, both eyes from the front), and a red
 * lantern with a string of firecrackers hanging from a stick behind the pet.
 * To change any of them, see README.md in this folder — the outfit at the bottom is all that the
 * app reads.
 */
import { CREAM, GOLD, PAPER, RED, Twinkle, type DrawnProps, type Outfit } from './kit';

/** The fur trim along a lion hat's brim: a row of little scallops from x0 to x1. */
function trim(x0: number, x1: number) {
  const n = 7;
  const w = (x1 - x0) / n;
  let d = `M${x0} -1`;
  for (let i = 0; i < n; i++) d += ` q${w / 2} ${i % 2 ? 7 : 6} ${w} 0`;
  return `${d} L${x1} -4 L${x0} -4 Z`;
}

/**
 * A lion-dance hat for Chinese New Year: a red lion's head with a gold horn, big eyes under
 * gold brows, little ears and a white fur trim. Side view looks forward (+x); `front` shows
 * both eyes.
 */
/** The first lion hat (round 1). Kept to switch back to. */
export function LionHatV1({ front }: { front: boolean }) {
  const eye = (x: number, look: number) => (
    <g key={x}>
      <ellipse className="outfit-line" cx={x} cy={-12} rx={4.6} ry={5} fill={PAPER} />
      <circle cx={x + look} cy={-11.2} r={2.3} fill="currentColor" />
      <path d={`M${x - 5.5} -17 Q${x} -21.5 ${x + 5.5} -17`} stroke={GOLD} strokeWidth={2.4} strokeLinecap="round" fill="none" />
    </g>
  );
  if (front)
    return (
      <g className="outfit lion">
        <path className="outfit-line" fill={RED} d="M-13 -24 Q-19 -30 -17 -20 Z M13 -24 Q19 -30 17 -20 Z" />
        <path className="outfit-line" fill={RED} d="M-16 1 C-17 -15 -9 -25 0 -25 C9 -25 17 -15 16 1 Z" />
        <path className="outfit-line" fill={GOLD} d="M-3 -24 L0 -32 L3 -24 Z" />
        <circle cx={0} cy={-20} r={1.8} fill={GOLD} />
        {eye(-6.5, 0.6)}
        {eye(6.5, -0.6)}
        <path className="outfit-line" fill={PAPER} d={trim(-17, 17)} />
      </g>
    );
  return (
    <g className="outfit lion">
      <path className="outfit-line" fill={RED} d="M-7 -21 Q-14 -31 -2 -25 Z" />
      <path className="outfit-line" fill={RED} d="M-16 1 C-17 -14 -9 -24 3 -24 C13 -24 19 -16 18 -5 L17 1 Z" />
      <path className="outfit-line" fill={GOLD} d="M3 -23 L7 -31 L10 -22 Z" />
      <path d="M-11 -17 q-3 -4 0 -7 M-7 -20 q-2 -4 1 -6" stroke={GOLD} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <path d="M18 -9 Q21 -5 18 -1" stroke={GOLD} strokeWidth={2} strokeLinecap="round" fill="none" />
      {eye(9.5, 1)}
      <path className="outfit-line" fill={PAPER} d={trim(-17, 18)} />
    </g>
  );
}

/**
 * A red lantern and a string of firecrackers hanging from a bent stick planted beside the pet
 * (Chinese New Year), both swaying a little. View units, the stick's foot at (0, 0).
 */
/** The first lantern and firecrackers (round 1). Kept to switch back to. */
export function LanternV1({ t }: { t: number }) {
  const sway = 5 * Math.sin(t * 1.5);
  const sway2 = 6 * Math.sin(t * 1.9 + 1);
  return (
    <g className="outfit lantern">
      <path className="flag-pole" d="M0 1 L0 -84 Q0 -88 4 -88 L40 -88" />
      <path className="f-thin" d="M-5 0 l2 -2 M5 0 l-2 -2" />
      <g transform={`rotate(${sway} 16 -88)`}>
        <path className="outfit-line" d="M16 -88 L16 -80" fill="none" />
        <rect className="outfit-line" x={11} y={-81} width={10} height={4} rx={1} fill={GOLD} />
        <ellipse className="outfit-line" cx={16} cy={-67} rx={14} ry={11.5} fill={RED} />
        <path className="outfit-line" fill="none" opacity={0.55} d="M16 -78.5 Q8 -67 16 -55.5 M16 -78.5 Q24 -67 16 -55.5 M16 -78.5 L16 -55.5" />
        <rect className="outfit-line" x={11} y={-57} width={10} height={4} rx={1} fill={GOLD} />
        <path d="M13 -53 L12 -42 M16 -53 L16 -40 M19 -53 L20 -42" stroke={GOLD} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      </g>
      {/* firecrackers: little red tubes braided down a string, gold tassel at the end */}
      <g transform={`rotate(${sway2} 38 -88)`}>
        <path className="outfit-line" d="M38 -88 L38 -36" fill="none" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const y = -82 + i * 6.6;
          const side = i % 2 ? 1 : -1;
          return (
            <g key={i} transform={`translate(38 ${y}) rotate(${side * 58})`}>
              <rect className="outfit-line" x={-2} y={0} width={4} height={8.5} rx={0.8} fill={RED} />
              <path d="M-2 1.6 L2 1.6" stroke={GOLD} strokeWidth={1.1} />
            </g>
          );
        })}
        <path d="M36 -36 L35 -28 M38 -36 L38 -27 M40 -36 L41 -28" stroke={GOLD} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      </g>
    </g>
  );
}

/**
 * A fluffy band of fur from x0 to x1 around y = 0: puffs along its top edge and its bottom edge,
 * like the trim on the 2026-12-07 pictures.
 */
function fur(x0: number, x1: number, top = -5.5, bottom = 2, n = 7) {
  const w = (x1 - x0) / n;
  let d = `M${x0} ${(top + bottom) / 2} Q${x0 - 1.5} ${top} ${x0 + w / 2} ${top}`;
  for (let i = 0; i < n - 1; i++) d += ` q${w / 2} -4.4 ${w} 0`;
  d += ` Q${x1 + 1.5} ${top} ${x1} ${(top + bottom) / 2}`;
  d += ` Q${x1 + 1} ${bottom} ${x1 - w / 2} ${bottom}`;
  for (let i = 0; i < n - 1; i++) d += ` q${-w / 2} 4 ${-w} 0`;
  return `${d} Q${x0 - 1} ${bottom} ${x0} ${(top + bottom) / 2} Z`;
}

/** A round lion eye: cream ball, big pupil in the ink colour, gold lid above. */
function eye(x: number, y: number, r: number, look: number) {
  return (
    <g key={x}>
      <circle className="outfit-line" cx={x} cy={y} r={r} fill={CREAM} />
      <circle cx={x + look} cy={y + 0.4} r={r * 0.5} fill="currentColor" />
      <circle cx={x + look + r * 0.18} cy={y - r * 0.12} r={r * 0.14} fill={PAPER} />
      <path d={`M${x - r - 0.6} ${y - 1} Q${x} ${y - r * 2.1} ${x + r + 0.6} ${y - 1}`} stroke={GOLD} strokeWidth={2.2} strokeLinecap="round" fill="none" />
    </g>
  );
}

/** A fluffy lion ear: a round cream puff with a red inside. */
function ear(x: number, y: number, r: number) {
  return (
    <g key={`ear${x}`}>
      <circle className="outfit-line" cx={x} cy={y} r={r} fill={CREAM} />
      <path className="outfit-line" fill={RED} d={`M${x - r * 0.55} ${y + r * 0.45} Q${x - r * 0.3} ${y - r * 0.55} ${x + r * 0.05} ${y - r * 0.62} Q${x + r * 0.45} ${y - r * 0.2} ${x + r * 0.55} ${y + r * 0.45} Z`} style={{ strokeWidth: 1 }} />
    </g>
  );
}

/** The gold knob on top: a stack of rings. */
function knob(x: number, y: number) {
  return (
    <g key="knob">
      <path className="outfit-line" fill={GOLD} d={`M${x - 4.6} ${y + 1} L${x - 3.4} ${y - 3} L${x + 3.4} ${y - 3} L${x + 4.6} ${y + 1} Z`} />
      <path className="outfit-line" fill={RED} d={`M${x - 3.4} ${y - 3} L${x - 2.6} ${y - 5.6} L${x + 2.6} ${y - 5.6} L${x + 3.4} ${y - 3} Z`} />
      <circle className="outfit-line" cx={x} cy={y - 7.4} r={2.6} fill={GOLD} />
    </g>
  );
}

/** A red tassel on a gold bead, hanging from (x, y). */
function tassel(x: number, y: number) {
  return (
    <g key="tassel">
      <circle className="outfit-line" cx={x} cy={y + 1.6} r={1.7} fill={GOLD} style={{ strokeWidth: 1 }} />
      <path className="outfit-line" fill={RED} d={`M${x - 1.3} ${y + 3.2} L${x - 2.4} ${y + 10} L${x + 2.4} ${y + 10} L${x + 1.3} ${y + 3.2} Z`} style={{ strokeWidth: 1 }} />
    </g>
  );
}

/**
 * The lion-dance hat after the 2026-12-07 pictures (output/imagegen/*-spring-festival-*.png):
 * a red dome with fluffy ears, a gold knob on top, a gold mirror on the forehead, big round eyes
 * under gold lids, gold swirls, a thick fluffy fur brim and a red tassel at one side.
 */
export function LionHat() {
  // from the side: one ear at the back, one eye and the mirror at the front (+x)
  return (
    <g transform="translate(0 -1.5) scale(.78)">
      {ear(-12, -22, 5.6)}
      <path className="outfit-line" fill={RED} d="M-17 -2 C-18.5 -16 -9 -26 2 -26 C12 -26 18 -18 18 -3 Z" />
      {knob(1, -25)}
      <path d="M-12 -6 Q-6 -15 3 -9" stroke={GOLD} strokeWidth={2.6} strokeLinecap="round" fill="none" />
      <path d="M-14 -12 Q-11 -17 -6 -15" stroke={GOLD} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      {eye(9.5, -14, 5.4, 1.1)}
      <circle className="outfit-line" cx={17.2} cy={-20.5} r={2.8} fill={GOLD} />
      <circle cx={17.2} cy={-20.5} r={1.3} fill={CREAM} />
      <path className="outfit-line" fill={CREAM} d={fur(-18.5, 19.5)} />
      {tassel(-17.5, 1)}
    </g>
  );
}

/** The lion hat from the front: both ears, both eyes, the mirror between them. */
export function LionHatFront() {
  return (
    <g transform="translate(0 -1.5) scale(.78)">
      {ear(-14.5, -19, 5.4)}
      {ear(14.5, -19, 5.4)}
      <path className="outfit-line" fill={RED} d="M-17 -2 C-18 -17 -9 -26 0 -26 C9 -26 18 -17 17 -2 Z" />
      {knob(0, -25)}
      <path d="M-15 -6 Q-11 -10 -6 -8 M15 -6 Q11 -10 6 -8" stroke={GOLD} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      {eye(-8.2, -13, 5, 0.6)}
      {eye(8.2, -13, 5, -0.6)}
      <circle className="outfit-line" cx={0} cy={-19.5} r={3.6} fill={GOLD} />
      <circle cx={0} cy={-19.5} r={1.9} fill={CREAM} />
      <path className="outfit-line" fill={CREAM} d={fur(-19, 19)} />
      {tassel(18.5, 1)}
    </g>
  );
}

/**
 * The red lantern after the 2026-12-07 pictures — a round red lantern with gold caps, gold ribs and
 * a red tassel — and a string of firecrackers in the same style, both hanging from a bent stick
 * planted beside the pet and swaying a little. View units, the stick's foot at (0, 0).
 */
export function Lantern({ t, flip }: DrawnProps) {
  const sway = 5 * Math.sin(t * 1.5);
  const sway2 = 6 * Math.sin(t * 1.9 + 1);
  // every few seconds the firecrackers go off at the bottom: a little burst of red and gold
  const ph = (t % 2.8) / 2.8;
  const pop = t > 0 && ph < 0.2 ? ph / 0.2 : -1;
  const fu = 3 * Math.sin(t * 1.2 + 2);
  return (
    <g className="lantern">
      <path className="flag-pole" d="M0 1 L0 -84 Q0 -88 4 -88 L62 -88" />
      <path className="f-thin" d="M-5 0 l2 -2 M5 0 l-2 -2" />
      {/* a 福 diamond hanging from the far end of the bar, where the pet never covers it */}
      <g transform={`rotate(${fu} 58 -88)`}>
        <path className="outfit-line" d="M58 -88 L58 -74" fill="none" style={{ strokeWidth: 1 }} />
        <rect className="outfit-line" x={-8.5} y={-8.5} width={17} height={17} rx={1.5} fill={RED} transform="translate(58 -62) rotate(45)" />
        <rect x={-6.6} y={-6.6} width={13.2} height={13.2} fill="none" stroke={GOLD} strokeWidth={0.9} transform="translate(58 -62) rotate(45)" />
        <g transform={`translate(58 -62) ${flip ? 'scale(-1 1)' : ''}`}>
          <text x={0} y={4.6} textAnchor="middle" fontSize={13} fontWeight={700} fill={GOLD} style={{ fontFamily: '"Songti SC", "STSong", "Noto Serif SC", serif' }}>
            福
          </text>
        </g>
        <path d="M56.5 -49.5 L56 -44 M58 -49.5 L58 -43.5 M59.5 -49.5 L60 -44" stroke={RED} strokeWidth={1.3} strokeLinecap="round" fill="none" />
      </g>
      <Twinkle x={6} y={-99} r={3.6} t={t} i={0} />
      <Twinkle x={31} y={-101} r={2.8} t={t} i={1} />
      <Twinkle x={70} y={-96} r={3.2} t={t} i={2} />
      <g transform={`rotate(${sway} 17 -88)`}>
        <path className="outfit-line" d="M17 -88 L17 -83" fill="none" />
        <circle className="outfit-line" cx={17} cy={-84.5} r={1.6} fill="none" style={{ strokeWidth: 1.1 }} />
        <rect className="outfit-line" x={11} y={-82} width={12} height={4.4} rx={1.2} fill={GOLD} />
        <ellipse className="outfit-line" cx={17} cy={-67.5} rx={15} ry={11.5} fill={RED} />
        <path d="M17 -78.8 L17 -56.2 M17 -78.8 Q9.5 -67.5 17 -56.2 M17 -78.8 Q24.5 -67.5 17 -56.2 M17 -78.8 Q2.5 -67.5 17 -56.2 M17 -78.8 Q31.5 -67.5 17 -56.2" stroke={GOLD} strokeWidth={1.1} fill="none" />
        <ellipse className="outfit-line" cx={17} cy={-67.5} rx={15} ry={11.5} fill="none" />
        <rect className="outfit-line" x={11} y={-57.5} width={12} height={4.4} rx={1.2} fill={GOLD} />
        <path className="outfit-line" fill={RED} d="M15.4 -53 L13.6 -42.5 L20.4 -42.5 L18.6 -53 Z" style={{ strokeWidth: 1.1 }} />
      </g>
      {/* firecrackers: chunky red tubes with gold bands, braided down a string, a gold knot on top */}
      <g transform={`rotate(${sway2} 43 -88)`}>
        <path className="outfit-line" d="M43 -88 L43 -38" fill="none" />
        <circle className="outfit-line" cx={43} cy={-84} r={2} fill={GOLD} style={{ strokeWidth: 1.1 }} />
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const y = -80 + i * 7.4;
          const side = i % 2 ? 1 : -1;
          return (
            <g key={i} transform={`translate(43 ${y}) rotate(${side * 62})`}>
              <rect className="outfit-line" x={-2.6} y={0} width={5.2} height={10} rx={1.3} fill={RED} style={{ strokeWidth: 1.1 }} />
              <path d="M-2.4 2.2 L2.4 2.2 M-2.4 7.8 L2.4 7.8" stroke={GOLD} strokeWidth={1.2} />
            </g>
          );
        })}
        <path className="outfit-line" fill={RED} d="M41.6 -38 L40.2 -30 L45.8 -30 L44.4 -38 Z" style={{ strokeWidth: 1.1 }} />
        {pop >= 0 ? (
          <g opacity={1 - pop * pop}>
            <circle cx={43} cy={-25} r={2 + 4 * pop} fill={PAPER} className="outfit-line" style={{ strokeWidth: 0.8 }} />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((j) => {
              const a = ((j * 45 + 22) * Math.PI) / 180;
              const r0 = 3 + 6 * pop;
              const r1 = 6 + 11 * pop;
              return (
                <path
                  key={j}
                  d={`M${43 + r0 * Math.cos(a)} ${-25 + r0 * Math.sin(a)} L${43 + r1 * Math.cos(a)} ${-25 + r1 * Math.sin(a)}`}
                  stroke={j % 2 ? GOLD : RED}
                  strokeWidth={1.8}
                  strokeLinecap="round"
                />
              );
            })}
          </g>
        ) : null}
      </g>
    </g>
  );
}

/** A plum blossom: five round red petals and a cream heart, centred on (0, 0), about 2r across. */
export function Plum({ r = 4 }: { r?: number }) {
  return (
    <g>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = ((i * 72 - 90) * Math.PI) / 180;
        return <circle key={i} className="outfit-line" cx={r * 0.55 * Math.cos(a)} cy={r * 0.55 * Math.sin(a)} r={r * 0.5} fill={RED} style={{ strokeWidth: 0.9 }} />;
      })}
      <circle cx={0} cy={0} r={r * 0.5} fill={RED} />
      <circle cx={0} cy={0} r={r * 0.22} fill={CREAM} />
    </g>
  );
}

/** A gold ingot (yuanbao), its bottom middle at (0, 0), `w` wide. */
function ingot(x: number, w: number, key: string) {
  const k = w / 16;
  return (
    <g key={key} transform={`translate(${x} 0) scale(${k})`}>
      <ellipse className="outfit-line" cx={0} cy={-7} rx={4.2} ry={3.4} fill={GOLD} />
      <path className="outfit-line" fill={GOLD} d="M-8 -7.5 Q-8.5 -4.5 -5 -5.5 L5 -5.5 Q8.5 -4.5 8 -7.5 Q8 -1 0 0 Q-8 -1 -8 -7.5 Z" />
      <path d="M-4 -3.2 Q0 -2 4 -3.2" stroke={PAPER} strokeWidth={0.9} strokeLinecap="round" fill="none" opacity={0.8} />
    </g>
  );
}

/** A red envelope (hongbao) standing up: flap, gold seal. Bottom-left corner at (0, 0). */
function hongbao(x: number, rot: number, key: string) {
  return (
    <g key={key} transform={`translate(${x} 0) rotate(${rot})`}>
      <rect className="outfit-line" x={0} y={-17} width={12} height={17} rx={1.2} fill={RED} />
      <path className="outfit-line" fill="none" d="M0.4 -12 Q6 -7.5 11.6 -12" style={{ strokeWidth: 1 }} />
      <circle className="outfit-line" cx={6} cy={-9.6} r={1.9} fill={GOLD} style={{ strokeWidth: 0.9 }} />
    </g>
  );
}

/**
 * Red envelopes, gold ingots and a couple of plum blossoms, after the 2026-12-07 pictures.
 * View units, the pile's foot at (0, 0).
 */
export function LuckyPile({ t }: DrawnProps) {
  return (
    <g>
      {hongbao(-22, -14, 'a')}
      {hongbao(-11, -2, 'b')}
      {hongbao(0, 10, 'c')}
      {ingot(-15, 11, 'small')}
      {ingot(5, 17, 'big')}
      {ingot(19, 10, 'small2')}
      <g transform="translate(25 -4)">
        <Plum r={3.8} />
      </g>
      <g transform="translate(-20 -24)">
        <Plum r={3.4} />
      </g>
      <g transform="translate(-6 -21)">
        <Plum r={2.6} />
      </g>
      <Twinkle x={9} y={-24} r={3.4} t={t} i={3} />
      <Twinkle x={24} y={-16} r={2.6} t={t} i={4} />
      <Twinkle x={-12} y={-31} r={2.6} t={t} i={5} />
    </g>
  );
}

export const cny: Outfit = {
  label: '红灯笼',
  hat: LionHat,
  hatFront: LionHatFront,
  beside: [
    { piece: Lantern, at: { cat: -99, dog: -110 }, scale: 1.28, mirror: true },
    { piece: LuckyPile, at: { cat: -159, dog: -166 }, scale: 1.25 },
  ],
};
