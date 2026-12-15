/**
 * Which outfit each festival wears. To swap in a new one, change its file (or point a line here
 * at another outfit) — nothing else in the app needs touching. See README.md in this folder.
 */
import type { FestivalId } from '../engine/holidays';
import { christmas } from './christmas';
import { cny } from './cny';
import type { Outfit } from './kit';
import { newyear } from './newyear';

export const OUTFITS: Record<FestivalId, Outfit> = { christmas, newyear, cny };

export { BRIM, PieceView, Twinkle, type Beside, type DrawnProps, type Outfit, type Piece, type Picture } from './kit';
