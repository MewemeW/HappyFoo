import type { Visit } from '../engine/companionship';
import type { Touch } from '../engine/touch';
import type { Offsets } from './attention';

export type Moment = Visit['effect'] | Touch;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const x = clamp(v); return x*x*(3-2*x); };
const flight = (t: number) => clamp(t / 1.25);
const bugX = (t: number) => 78 * Math.sin(t * 1.65);
const bugY = (t: number) => -165 + 18 * Math.sin(t * 3.9);

export function acting(m: Moment, t: number, cat: boolean): Offsets | undefined {
  const inTime = smooth(t / .23);
  const sway = Math.sin(t * 5);
  const blink = { sy: 1 - (cat ? .88 : .25) * inTime };
  const eyes = { 'eye-left': blink, 'eye-right': blink };
  const wag = { 'tail-2': { r: (cat ? 7 : 19) * Math.sin(t * (cat ? 4 : 15)) } };
  switch (m) {
    case 'head': case 'chin':
      return { ...eyes, ...wag, head: { r: inTime * (m === 'chin' ? 6 : sway * 9), y: inTime * (m === 'chin' ? 36 : -9), x: sway * 22 },
        'ear-left': { r: inTime * 13 }, 'ear-right': { r: -inTime * 13 } };
    case 'enough': case 'wash':
      return { ...eyes, head: { r: -inTime * 10, y: -20 + sway * 8 } };
    case 'tail':
      return cat ? { 'tail-2': { r: -32 * inTime }, 'tail-3': { r: -24 * inTime }, head: { r: 12 * inTime, x: -25 * inTime } }
        : { ...wag, head: { r: -17 * inTime, x: 29 * inTime } };
    case 'bug': case 'cloud': case 'ball': {
      const x = m === 'bug' ? bugX(t) / 78 : m === 'cloud' ? Math.sin(t * .35) : .7;
      const pupil = { x: x * 13, y: m === 'ball' ? -5 : 5 };
      return { 'pupil-left': pupil, 'pupil-right': pupil, head: { r: -x * 9, y: m === 'ball' ? -20 : 13 }, ...(m === 'ball' ? wag : {}) };
    }
    case 'fetch': case 'pounce': {
      const leap = Math.sin(Math.PI * clamp((t - .67) / .65));
      return { ...wag, root: { y: 125 * leap, x: 53 * leap }, head: { r: -9 * Math.sin(t * 4), y: 20 * leap } };
    }
  }
}

export function Ball() {
  return <g fill="#ffcc76" stroke="currentColor" strokeWidth="1.8">
    <circle r="12" /><path fill="none" d="M-9 -8Q4 -4 -8 9 M8 -9Q-3 1 10 6" />
  </g>;
}

export function Feather() {
  return <g stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
    <path fill="#f6c0b2" d="M0 0Q-18 -7 -10 -29L-3 -23L-4 -29Q11 -13 0 0Z" />
    <path fill="none" d="M2 5L-6 -18M-2 -5L2 -12M-4 -11L-9 -15" />
  </g>;
}

// Draw in the same feet-relative viewBox as the line art.
export function MomentArt({ m, t, cat }: { m: Moment; t: number; cat: boolean }) {
  const u = flight(t);
  const sway = Math.sin(t * 5);
  switch (m) {
    case 'cloud':
      return <g transform={`translate(${Math.sin(t*.35)*52} -188)`} stroke="currentColor" strokeWidth="1.5" fill="#fffdf8">
        <path d="M-28 4C-44 0 -32 -16 -21 -12C-17 -29 6 -28 10 -16C21 -23 31 -12 27 -7C43 -4 36 6 27 6Z" />
        <path d="M-17 13L3 13M10 13L18 13" />
      </g>;
    case 'bug':
      return <g transform={`translate(${bugX(t)} ${bugY(t)})`} stroke="currentColor" strokeWidth="1.6" fill="#fffdf8">
        <path d="M0 0Q-15 -12 -9 0Q-3 4 0 0Q13 -14 10 -1Q7 4 0 0" transform={`scale(1 ${.72+.27*Math.sin(t*29)})`} />
        <ellipse rx="2" ry="4" fill="currentColor" />
      </g>;
    case 'ball': case 'fetch': {
      const x = m === 'ball' ? 62 * smooth(t / 1.7) : 65 - 73 * u;
      const y = m === 'ball' ? -95 + 83 * smooth((t - .6) / .6) - 11 * Math.sin(Math.PI * clamp((t-1.2)/.4))
        : -12 - 83 * u - 69 * 4 * u * (1-u);
      return <g transform={`translate(${x} ${y}) rotate(${x*3})`}><Ball /></g>;
    }
    case 'pounce':
      return <g transform={`translate(${65*(1-u)} ${-167+145*u}) rotate(${26*sway})`}><Feather /></g>;
    case 'head': case 'chin':
      return <g stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" transform={`translate(${cat ? 45 : 40} ${-131 + 3*sway})`}>
        <path d="M0 0C-16 -9 -4 -17 0 -10C4 -17 15 -11 0 0Z" />
      </g>;
    case 'wash': case 'enough':
      if (!cat) return null;
      // Keep the elbow on the chest while the wrist brushes across the cheek.
      const wrist = m === 'wash' ? -88 + 10 * sway : -68;
      return <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="#fffdf8">
        <path stroke="none" d="M-12 -54Q0 -58 12 -57L9 -7L-6 -6Z" />
        <path d={`M-7 -48 Q-10 -55 4 ${wrist} C7 ${wrist-13} 25 ${wrist-10} 21 ${wrist+3} Q14 -53 7 -45`} />
        <path d={`M11 ${wrist-7}l-1 5 M16 ${wrist-6}l-1 5`} />
      </g>;
    case 'dizzy':
      return <g stroke="currentColor" fill="#ffcc76" strokeWidth="1.4">{[0, 2.1, 4.2].map(a =>
        <path key={a} transform={`translate(${38+30*Math.cos(t*4+a)} ${-80+8*Math.sin(t*4+a)})`} d="M0 -7L2 -2L7 0L2 2L0 7L-2 2L-7 0L-2 -2Z" />)}</g>;
    default: return null;
  }
}
