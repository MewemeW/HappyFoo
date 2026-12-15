/**
 * New Year's Day: a little paper party hat.
 * To change it, see README.md in this folder — the outfit at the bottom is all that the app reads.
 */
import { GOLD, RED, type Outfit } from './kit';

/** A little paper party hat for New Year's Day, with stripes and a pompom. */
export function PartyHat() {
  return (
    <g className="outfit" transform="scale(1 .83)">
      <path className="outfit-line" fill={GOLD} d="M-9 -1 L-1 -27 L9 -1 Q0 3 -9 -1 Z" />
      <path className="outfit-line" fill="none" d="M-6.5 -9 L4.5 -14 M-4 -17 L2.5 -20.5 M-8 -3 L7 -6" opacity={0.7} />
      <path className="outfit-line" fill={RED} d="M-9 -4 Q0 -1 9 -4 Q12 -1 9 0 Q0 3 -9 0 Q-12 -1 -9 -4 Z" />
      <circle cx={-2.5} cy={-11} r={1.1} fill={RED} />
      <circle cx={3.6} cy={-6.5} r={1.1} fill="#3aa06b" />
      <path className="outfit-line" fill={RED} d="M-1 -27 l-3.5 -3.5 M-1 -27 l1 -4.8 M-1 -27 l4 -3 M-1 -27 l-4.5 0.5 M-1 -27 l4.3 1.6" />
    </g>
  );
}

export const newyear: Outfit = {
  label: '新年小帽',
  hat: PartyHat,
};
