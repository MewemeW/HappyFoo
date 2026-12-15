/** The pet's portrait for briefs: the front-facing sitting line drawing, in the chosen line colour. */
import mitten from '../../design/v3/traced/mitten.svg?raw';
import bingo from '../../design/v3/traced/bingo.svg?raw';
import type { PetId } from '../pets/types';

const RAW: Record<PetId, string> = { 'mitten-ink': mitten, 'bingo-ink': bingo };

/** A standalone SVG string (works in the page, in a printed PDF, and rasterised for Word). */
export function avatarSvg(petId: PetId, ink: string): string {
  return RAW[petId].replace(/style="color: var\(--ink, #[0-9a-fA-F]+\)"/, `style="color: ${ink}"`).replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true"');
}

/** width / height of the drawing */
export function avatarRatio(petId: PetId): number {
  const m = RAW[petId].match(/viewBox="0 0 (\d+) (\d+)"/);
  return m ? +m[1] / +m[2] : 0.65;
}
