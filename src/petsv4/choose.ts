import type { Pose } from '../pets/types';
import type { PokeLevel } from '../engine/brain';

/** Which skeletal animation plays: skeleton id (public/skel/<id>), animation, and whether it loops. */
export interface Clip {
  id: string;
  anim: string;
  loop: boolean;
}

export const SKELS = {
  cat: ['mitten-sit', 'mitten-happy', 'mitten-lie', 'mitten-tired', 'mitten-sleep', 'mitten-drink', 'mitten-stretch', 'mitten-tiptoe', 'mitten-walk'],
  dog: ['bingo-sit', 'bingo-daze', 'bingo-lie', 'bingo-tired', 'bingo-sleep', 'bingo-drink', 'bingo-stretch', 'bingo-tiptoe', 'bingo-walk'],
} as const;

/** Lengths (s) of the one-shot clips that the idle loop drops into. */
const ONE_SHOT = { 'sit-curious': 2.4, 'sit-aloof': 3.4 } as const;

/** Sitting facing you: the cat's idle loop is 14.4 s, the dog's 12 s; every third loop is a daze. */
const IDLE_LOOP = { cat: 14.4, dog: 12 } as const;
const DAZE_LOOP = 14.4;

export interface ChooseCtx {
  cat: boolean;
  pose: Pose;
  /** s since the pose began */
  t: number;
  /** s since an idle flourish began (−1 when none) and how many there have been */
  f: number;
  fk: number;
  shy: boolean;
  /** what the speech bubble is about (brain Action.kind): lunch eats, the two flags differ */
  kind?: string;
  /** a fixed random number for this pose (the walk-in's pose) */
  pick: number;
  /** the boot walk-in: walking straight at you */
  toward: boolean;
  /** a click on the pet: how worked up it is (none = the happy hop, e.g. after a reminder is done) */
  poke?: PokeLevel;
}

/** Pets with a skeleton walking straight at you (the stage moves and scales it from far to near). */
const WALK_TOWARD: Record<'cat' | 'dog', string | null> = { cat: 'mitten-walk', dog: 'bingo-walk' };

/**
 * Pose → clip, following the 2026-12-04 animation design: sitting facing you (no side-on sit),
 * a daze now and then, happy with > < eyes, the dog's happy done sitting. `null` keeps the
 * line-drawing frames (walking).
 */
export function chooseClip(c: ChooseCtx): Clip | null {
  const P = c.cat ? 'mitten' : 'bingo';
  const sit = `${P}-sit`;
  const happy = c.cat ? { id: 'mitten-happy', hop: 'happy-hop' } : { id: 'bingo-sit', hop: 'happy-hop' };
  switch (c.pose) {
    case 'idle': {
      if (c.f >= 0) {
        // a flourish: something catches her eye, or she makes a point of ignoring you
        const anim = c.cat && c.fk % 2 === 0 ? 'sit-aloof' : 'sit-curious';
        if (c.f < ONE_SHOT[anim]) return { id: sit, anim, loop: false };
      }
      // every third loop is spent daydreaming: eyes still, slower tail (the dog flops one ear)
      const n = IDLE_LOOP[c.cat ? 'cat' : 'dog'] * 2 + DAZE_LOOP;
      if (c.t % n >= n - DAZE_LOOP) return c.cat ? { id: sit, anim: 'sit-daze', loop: true } : { id: 'bingo-daze', anim: 'sit-daze', loop: true };
      return { id: sit, anim: 'sit-idle', loop: true };
    }
    case 'greet': {
      // walked up: no greeting, just settles into one of its poses (cat: sit, curious or aloof)
      const options = c.cat ? ['sit-idle', 'sit-curious', 'sit-aloof'] : ['sit-idle', 'sit-curious'];
      const anim = options[Math.floor(c.pick * options.length) % options.length];
      return { id: sit, anim, loop: anim === 'sit-idle' };
    }
    case 'react':
      // clicked: 1st a curious look; 2nd–3rd happy; 4th–6th the cat turns her chin up at you, the
      // dog gets more and more excited; 7th on the cat dozes off to ignore you, the dog is worn out
      if (c.poke === 1 && c.t >= 2.4) return { id: sit, anim: 'sit-idle', loop: true };
      if (c.poke === 1) return { id: sit, anim: 'sit-curious', loop: false };
      if (c.poke === 3) return c.cat ? { id: sit, anim: 'sit-aloof', loop: false } : { id: happy.id, anim: 'happy-loop', loop: true };
      if (c.poke === 4) return { id: `${P}-tired`, anim: 'tired', loop: true };
      return { id: happy.id, anim: happy.hop, loop: false };
    case 'sign':
      // "预备～": sitting, tail swaying, a glance at the flag; "收工！": happy, > < eyes
      return c.kind === 'offwork' ? { id: happy.id, anim: 'happy-loop', loop: true } : { id: sit, anim: 'sit-wait', loop: true };
    case 'drink':
      return { id: `${P}-drink`, anim: c.kind === 'lunch' ? 'eat' : 'drink', loop: true };
    case 'stretch':
      return { id: `${P}-stretch`, anim: 'stretch', loop: true };
    case 'tiptoe':
      return { id: `${P}-tiptoe`, anim: 'tiptoe', loop: true };
    case 'fish':
      // the mouse came close while fishing: the cat lifts her chin and looks away (once, then holds)
      return c.cat && c.shy ? { id: 'mitten-lie', anim: 'lie-shy', loop: false } : { id: `${P}-lie`, anim: 'lie-fish', loop: true };
    case 'fight':
      return { id: `${P}-lie`, anim: 'lie-fight', loop: true };
    case 'tired':
      return { id: `${P}-tired`, anim: 'tired', loop: true };
    case 'sleep':
      return { id: `${P}-sleep`, anim: 'sleep', loop: true };
    case 'walk': {
      // the boot walk-in: steps in place while the stage carries it from far to near
      const id = c.toward ? WALK_TOWARD[c.cat ? 'cat' : 'dog'] : null;
      return id ? { id, anim: 'walk-in-place', loop: true } : null;
    }
    default:
      return null;
  }
}

