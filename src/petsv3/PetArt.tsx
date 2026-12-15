import { acting, MomentArt, type Moment } from '../petsv4/Moments';
import { Attention, type Target } from '../petsv4/attention';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { PetSpec, Pose } from '../pets/types';
import { VIEWBOX } from '../pets/PetView';
import { bump, ease } from '../pets3d/math';
import { ART, ART_SCALE, type Frame, type FrameId } from './art';
import { FACING_YOU, HAT } from './hatSpots';
import { BRIM, OUTFITS, PieceView } from '../festive';
import type { FestivalId } from '../engine/holidays';
import type { PokeLevel } from '../engine/brain';
import { SkelCanvas, type SkelItem } from '../petsv4/SkelCanvas';
import { boneIndex, loadSkel, poseAt, type Posed, type Skel, type SkelDoc } from '../petsv4/player';
import { chooseClip, SKELS } from '../petsv4/choose';

/** Feet of the pet in the shared viewBox. */
const FX = 120;
const FY = 212;

/** Front paw tips on the lying drawing (view units from the feet): where a typing paw presses. */
const PAW_TIPS: Record<'cat' | 'dog', [number, number][]> = {
  cat: [[70, -17], [87, -22]],
  dog: [[56, -14], [83, -16]],
};

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seg = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const hold = (t: number, a: number, b: number, c: number, d: number) => seg(t, a, b) * (1 - seg(t, c, d));
/** The eyes glance one way, then the other, then come back and stay put (`t` s from the start;
 * returns a sideways pupil shift in eye units). */
const glance = (t: number, left = 0.9, right = 0.9) => -left * hold(t, 0, 0.22, 0.6, 0.85) + right * hold(t, 0.6, 0.85, 1.2, 1.42);

type Prop = 'bowl' | 'pond' | 'laptop' | 'flag' | 'zzz' | 'dots';

/** One moment of acting: which drawing, and how the whole body moves (about the feet). */
interface Act {
  frame: FrameId;
  /** up, in view units */
  lift: number;
  /** degrees, positive leans forward */
  lean: number;
  sx: number;
  sy: number;
  /** horizontal turn: 1 = facing its way, −1 = turned round (used for spinning) */
  turn: number;
  /** swap drawings with a hard cut (walk cycles) instead of a soft dissolve */
  cut?: boolean;
  /** typing: which front paw is pressing a key (0 = near, 1 = far) and how far down (0–1) */
  tap?: { paw: number; d: number };
  /** sideways pupil shift (eye units), on drawings with live eyes */
  look?: number;
  props: Prop[];
}

/** How long the pet holds its pose after the boot walk-in (s) — PetStage waits this long.
 * No greeting any more (2026-12-04): it settles into a random pose; the cat's aloof look is 3.4 s. */
export const GREET_SECONDS = { cat: 3.4, dog: 2.4 } as const;

/** Props the skeletons draw themselves (prop → the slot that has it). */
const SKEL_PROP: Partial<Record<Prop, string>> = { bowl: 'bowl', pond: 'pond', laptop: 'laptop-base', zzz: 'zzz', dots: 'dots' };

const setupPose = new WeakMap<SkelDoc, Posed>();
function setup(doc: SkelDoc): Posed {
  let p = setupPose.get(doc);
  if (!p) setupPose.set(doc, (p = poseAt(doc, '', 0)));
  return p;
}

/** Where an art-unit point on the drawing goes as the skeleton's head moves (for the hats). */
function followHead(doc: SkelDoc, posed: Posed, x: number, y: number): [number, number] {
  const h = boneIndex(doc, 'head');
  if (h < 0) return [x, y];
  const A = doc.art;
  const s = setup(doc).bones[h];
  const b = posed.bones[h];
  const px = (x - A.axis) / A.perSpine - s.wx;
  const py = (A.ground - y) / A.perSpine - s.wy;
  const det = s.a * s.d - s.b * s.c;
  const lx = (s.d * px - s.b * py) / det;
  const ly = (-s.c * px + s.a * py) / det;
  const wx = b.a * lx + b.b * ly + b.wx;
  const wy = b.c * lx + b.d * ly + b.wy;
  return [A.axis + wx * A.perSpine, A.ground - wy * A.perSpine];
}

/**
 * Pose → acting, in the spirit of classic animated cats: hold a clear pose, move with intent,
 * let the tail and a glance do the talking. Real animal body language only; no mouths.
 * `t` = seconds since the pose began, `T` = running clock, `f` = seconds since an idle
 * flourish began (−1 when none), `fk` counts flourishes so they can vary.
 */
function actFor(cat: boolean, pose: Pose, t: number, T: number, f: number, fk: number, shy: boolean, toward: boolean, poke?: PokeLevel): Act {
  const a: Act = { frame: 'sit', lift: 0, lean: 0, sx: 1, sy: 1 + 0.008 * Math.sin(T * 1.7), turn: 1, props: [] };
  switch (pose) {
    case 'idle': {
      if (cat) {
        a.frame = 'sit';
        // now and then something catches her attention — or she makes a point of ignoring you
        if (f >= 0) a.frame = fk % 2 ? 'curious' : 'aloof';
      } else {
        // sits; drifts off into a daydream (one ear flops) for a while, then back
        a.frame = Math.floor(T / 9) % 2 ? 'zoned' : 'sit';
        if (f >= 0) a.frame = 'curious';
      }
      // at the start and end of the boot walk-in it sits facing you, never side-on
      if (toward && f < 0) {
        // sitting facing you: every so often a look to one side, the other, and back at you
        a.frame = 'front';
        a.look = glance((T % 6.5) - 4);
      }
      if (f >= 0) a.lift = 1.5 * bump(f, 0, 0.25);
      break;
    }
    case 'walk':
    case 'spin': {
      // one stride = four drawings: step, legs passing, the other step, passing again
      const P = cat ? 0.9 : 0.56;
      const beat = Math.floor((T / P) * 4) % 4;
      a.frame = (['walkA', 'walkB', 'walkC', 'walkB'] as const)[beat];
      a.cut = true;
      const ph = (T / P) * Math.PI * 2;
      // the body rides highest as the legs pass under it
      a.lift = cat ? 1.2 * Math.abs(Math.sin(ph)) : 3 * Math.abs(Math.sin(ph));
      a.lean = cat ? 0 : 0.8 * Math.sin(ph);
      if (toward && pose === 'walk') {
        // coming straight at you: step, passing, the mirrored step (other paw), passing;
        // head steady, shoulders rolling a little from side to side
        a.frame = beat % 2 ? 'walkFrontMid' : 'walkFront';
        a.turn = beat < 2 ? 1 : -1;
        a.lean = (cat ? 1.4 : 2) * Math.sin(ph / 2);
      }
      if (pose === 'spin') a.turn = Math.cos(Math.PI * 2 * ease(t / 1.15));
      break;
    }
    case 'react': {
      // the line-drawing stand-in for the poke reactions (the skeletons have the real ones)
      if (poke === 1) {
        a.frame = 'curious';
        a.lift = 1.5 * bump(t, 0, 0.25);
        break;
      }
      if (poke === 4) {
        a.frame = 'tired';
        break;
      }
      if (poke === 3 && cat) {
        a.frame = 'aloof';
        break;
      }
      if (poke === 3) t %= 1.6;
      a.frame = 'happy';
      if (cat) {
        // a light hop and a pleased landing
        a.lift = 7 * bump(t, 0.02, 0.36);
        a.sy = 1 - 0.04 * bump(t, 0.34, 0.5);
        a.sx = 1 + 0.03 * bump(t, 0.34, 0.5);
      } else {
        // play bow, bouncing on the front paws, back end wiggling
        a.lift = t < 1.6 ? 3.5 * Math.abs(Math.sin(t * 8)) : 0;
        a.lean = t < 1.6 ? -1.6 * Math.sin(t * 14) : 0;
      }
      break;
    }
    case 'drink': {
      // crouched over the bowl, lapping: the head dips a little with each lap
      a.frame = 'drink';
      a.lean = 0.8 * Math.max(0, Math.sin(T * 9));
      a.props = ['bowl'];
      break;
    }
    case 'stretch': {
      // the cat's long front stretch; the dog's play bow is his stretch
      a.frame = cat ? 'stretch' : 'happy';
      const s = 0.5 + 0.5 * Math.sin(T * 1.6);
      a.sx = 1 + 0.03 * s;
      a.sy = 1 - 0.02 * s;
      break;
    }
    case 'tiptoe': {
      // up on the hind legs, reaching a little higher and settling again
      a.frame = 'tiptoe';
      const s = 0.5 + 0.5 * Math.sin(T * 2.4);
      a.sy = 1 + 0.025 * s;
      a.lift = 1.5 * s;
      break;
    }
    case 'fish': {
      a.props = ['pond'];
      if (cat && shy) {
        a.frame = 'aloof';
        a.props = ['pond', 'dots'];
      } else {
        // lying at the edge, eyes on the fish; the cat swats as one leaps
        const j = (T % 5) / 5;
        a.frame = cat && j > 0.68 && j < 0.86 ? 'swat' : 'lie';
      }
      break;
    }
    case 'fight': {
      // lying at the laptop, paws on the keyboard, typing along with you: a run of quick
      // alternating taps, a pause to read the screen, another run
      a.frame = 'lie';
      a.props = ['laptop'];
      a.sy = 1 + 0.01 * Math.sin(T * 1.2);
      // eyes on the screen, reading: a slow sweep along a line, a quick jump back
      const r = (T % 1.7) / 1.7;
      a.look = r < 0.85 ? -0.5 + (r / 0.85) : 0.5 - (r - 0.85) / 0.15;
      const B = 0.15;
      if (T % 2.8 < 1.9) {
        const k = Math.floor(T / B);
        const d = Math.sin(Math.PI * ((T % B) / B));
        a.tap = { paw: k % 2, d };
        // the shoulders rock a little with each paw
        a.lean = 0.45 * d * (k % 2 ? 1 : -0.6);
        a.lift = 0.35 * d;
      }
      break;
    }
    case 'tired': {
      // flat out, chin on the paws, eyes half shut
      a.frame = 'tired';
      a.sy = 1 + 0.012 * Math.sin(T * 1.1);
      // a slow sideways look (left, right) under the heavy lids, then it stays put a while
      a.look = glance(((T % 7) - 3) * 0.7, 1.5, 0.3);
      break;
    }
    case 'sign': {
      // sits beside a little flag planted in the ground: "预备～" just before, "收工！" at off time
      a.frame = 'sit';
      a.props = ['flag'];
      break;
    }
    case 'sleep': {
      a.frame = 'sleep';
      a.sy = 1 + 0.015 * Math.sin(T * 1.1);
      a.props = ['zzz'];
      break;
    }
    case 'greet':
      return cat ? catGreet(a, t) : dogGreet(a, t);
  }
  return a;
}

/**
 * Mitten arrives: turns to face you and settles, takes a long curious look with her head tilted,
 * hops up with her tail high (glad you're here), then lifts her chin and looks away — of course
 * she wasn't waiting for you.
 */
function catGreet(a: Act, t: number): Act {
  // settles facing you, looks one way and the other, then straight at you
  a.frame = t < 1.6 ? 'front' : t < 2.4 ? 'curious' : t < 3.4 ? 'happy' : 'aloof';
  a.look = glance(t - 0.15);
  a.sy = 1 - 0.035 * bump(t, 0, 0.3) + 0.008 * Math.sin(t * 1.7);
  a.lift = 6 * bump(t, 2.42, 2.76);
  a.sy -= 0.035 * bump(t, 2.74, 2.9);
  a.lean = -2 * hold(t, 3.4, 3.6, 4.2, 4.3);
  return a;
}

/**
 * Bingo arrives: skids to a stop facing you, cocks his head, then drops into a play bow and
 * bounces with his whole back end wagging, and pops back up with a hop.
 */
function dogGreet(a: Act, t: number): Act {
  // skids to a stop, looks one way and the other, then at you
  a.frame = t < 1.5 ? 'front' : t < 2.2 ? 'curious' : t < 3.5 ? 'happy' : 'front';
  a.look = glance(t - 0.1);
  a.sx = 1 + 0.04 * bump(t, 0, 0.25);
  a.sy = 1 - 0.04 * bump(t, 0, 0.25);
  const bounce = hold(t, 2.25, 2.35, 3.3, 3.45);
  a.lift = 3.5 * Math.abs(Math.sin((t - 2.25) * 8)) * bounce + 9 * bump(t, 3.5, 3.9);
  a.lean = -1.6 * Math.sin(t * 14) * bounce;
  return a;
}

// ---------- props ----------
function Fish({ x, y, ang }: { x: number; y: number; ang: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${ang}) scale(0.8)`} className="fish">
      <path d="M-9 0 L-15 -5 L-15 5 Z" />
      <path d="M-9 0 Q-2 -6.5 8 0 Q-2 6.5 -9 0 Z" />
      <circle cx={4} cy={-1} r={1.1} className="fish-eye" />
    </g>
  );
}

export interface PetArtProps {
  moment?: Moment;
  target?: { current?: Target };
  spec: PetSpec;
  pose: Pose;
  facing?: 'right' | 'left';
  drawToken?: number;
  shy?: boolean;
  signText?: string;
  svgRef?: (el: SVGSVGElement | null) => void;
  /** facing the viewer (boot walk-in): walks straight at you, and sits in the front view */
  toward?: boolean;
  /** dev aid: zoom into the pet */
  zoom?: number;
  /** dev aid: show one drawing, standing still */
  still?: FrameId;
  /** festival outfit: Santa hat and a tree, party hat, or lion hat with lantern and firecrackers */
  dress?: FestivalId | null;
  /** what the speech bubble is about (the brain's Action.kind): lunch eats, the flags differ */
  kind?: string;
  /** a click on the pet: how worked up it is, and which poke (a new one plays it from the start) */
  poke?: { level: PokeLevel; n: number };
  /** play the skeletal animations where there are some (default); false = the line drawings only */
  skeletal?: boolean;
}

/** The v3 pets: the approved line drawings, acted out by swapping poses and moving the body. */
export function PetArt({ spec, moment, target, pose, facing = 'right', drawToken = 0, shy = false, signText = '收工！', svgRef, toward = false, zoom = 1, still, dress = null, kind, poke, skeletal = true }: PetArtProps) {
  const cat = spec.species === 'cat';
  const frames = ART[spec.species];
  const [now, setNow] = useState(() => performance.now() / 1000);
  const [flourishAt, setFlourishAt] = useState(-1);
  const flourishN = useRef(0);
  const [attention] = useState(() => new Attention());
  const [appear, setAppear] = useState(0);
  const poseRef = useRef({ pose, kind, moment, poke: poke?.n, start: now, pick: Math.random() });
  /** what is on screen: `f|frame` (a line drawing) or `s|skeleton|animation|loop` */
  const shown = useRef<{ cur: string; prev: string | null; at: number; prevAt: number }>({ cur: 'f|sit', prev: null, at: -10, prevAt: -10 });
  const [skels, setSkels] = useState<Record<string, Skel>>({});
  const [glFailed, setGlFailed] = useState(false);
  const appearAt = useRef(-10);

  if (poseRef.current.moment !== moment || poseRef.current.pose !== pose || poseRef.current.kind !== kind || poseRef.current.poke !== poke?.n) poseRef.current = { pose, kind, moment, poke: poke?.n, start: now, pick: Math.random() };

  useEffect(() => {
    if (!skeletal) return;
    let live = true;
    for (const id of SKELS[spec.species])
      loadSkel(id)
        .then((s) => live && setSkels((m) => ({ ...m, [id]: s })))
        .catch(() => {});
    return () => {
      live = false;
    };
  }, [spec.species, skeletal]);

  useEffect(() => {
    if (reduceMotion()) return;
    let raf = 0;
    const loop = () => {
      setNow(performance.now() / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (drawToken > 0) {
      setAppear((x) => x + 1);
      appearAt.current = performance.now() / 1000;
    }
  }, [drawToken]);

  useEffect(() => {
    if (pose !== 'idle') return;
    let t: number;
    let off: number;
    const loop = () => {
      t = window.setTimeout(() => {
        flourishN.current++;
        setFlourishAt(performance.now() / 1000);
        off = window.setTimeout(() => setFlourishAt(-1), 2600);
        loop();
      }, 7000 + Math.random() * 7000);
    };
    loop();
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(off);
      setFlourishAt(-1);
    };
  }, [pose]);

  const t = now - poseRef.current.start;
  const fl = !moment && flourishAt >= 0 ? now - flourishAt : -1;
  const delivery = pose === 'sign' && kind === 'offwork' && !still;
  const walkSeconds = cat ? 1.95 : 1.12;
  const arriving = delivery && !reduceMotion() && t < walkSeconds;
  const movement = arriving ? 'walk' : pose;
  const act = actFor(cat, movement, moment === 'chase' ? t % 1.15 : t, now, fl, flourishN.current, shy, toward || arriving, poke?.level);
  if (still) Object.assign(act, { frame: still, lift: 0, lean: 0, sx: 1, sy: 1, turn: 1, props: [] });
  if (!frames[act.frame]) act.frame = 'sit';

  // the skeletal animation for this pose, once its skeleton has loaded (walking keeps the drawings)
  const clip = skeletal && !still && !glFailed ? chooseClip({ cat, pose: movement, t: moment && movement === 'idle' ? 0 : t, f: fl, fk: flourishN.current, shy, kind, pick: poseRef.current.pick, toward: toward || arriving, poke: poke?.level }) : null;
  const clipSkel = clip ? skels[clip.id] : undefined;
  const skelOn = !!(clip && clipSkel?.doc.anims[clip.anim] && frames[clipSkel.doc.art.frame as FrameId]);
  if (skelOn) {
    // the skeleton moves itself: the drawing underneath only places it (and catches the mouse)
    Object.assign(act, { frame: clipSkel!.doc.art.frame, lift: 0, lean: 0, sx: 1, sy: 1, turn: 1, cut: false, tap: undefined, look: undefined });
    act.props = act.props.filter((p) => !SKEL_PROP[p] || !clipSkel!.doc.slots.some((sl) => sl.n === SKEL_PROP[p]));
  }
  const key = skelOn ? `s|${clip!.id}|${clip!.anim}|${clip!.loop ? 1 : 0}` : `f|${act.frame}`;
  const frameOf = (k: string): FrameId => (k[0] === 's' ? (skels[k.split('|')[1]].doc.art.frame as FrameId) : (k.slice(2) as FrameId));

  // soft dissolve between poses, hard cuts inside a walk cycle
  const sh = shown.current;
  if (sh.cur === key && poke && t === 0 && sh.at !== now) sh.at = now;
  if (sh.cur !== key) {
    shown.current = { cur: key, prev: act.cut ? null : sh.cur, at: now, prevAt: sh.at };
  }
  const anySkel = shown.current.cur[0] === 's' || shown.current.prev?.[0] === 's';
  const fade = Math.min(1, (now - shown.current.at) / (anySkel ? 0.24 : 0.16));
  const curId = frameOf(shown.current.cur);
  const cur = frames[curId]!;
  const prevKey = shown.current.prev && fade < 1 ? shown.current.prev : null;
  const prevId = prevKey ? frameOf(prevKey) : null;
  const prev = prevId ? frames[prevId]! : null;
  const curSkel = shown.current.cur[0] === 's';
  const prevSkel = prevKey?.[0] === 's';

  const S = (fr: Frame) => ART_SCALE * fr.k;
  // Live pupils: where they look (in the pet's own view units, feet at 0,0, facing right).
  // `aim` is the thing being watched as a whole (the pond, the screen); the pupils swing about
  // it more than true geometry would, so following a fish reads at desktop size.
  let gaze: { at: [number, number]; aim: [number, number] } | null = null;
  const uid = useId().replace(/:/g, '');
  const pupils = (fr: Frame, key: string) =>
    fr.eyes?.map((e, i) => {
      let ux = e.ux;
      let uy = e.uy;
      if (gaze) {
        const ex = (e.cx - fr.feet) * S(fr);
        const ey = (e.cy - fr.ground) * S(fr);
        const ang = (p: [number, number]) => Math.atan2(p[1] - ey, p[0] - ex);
        const th = ang(gaze.aim) + 2.6 * (ang(gaze.at) - ang(gaze.aim));
        // with a sideways look on top (reading the screen), keep some room for it
        const m = act.look ? 0.6 : 0.95;
        ux = m * Math.cos(th);
        uy = m * Math.sin(th);
      }
      if (act.look) ux += act.look;
      const m = e.ey ? Math.hypot(ux, uy) : Math.abs(ux);
      if (m > 1) {
        ux /= m;
        uy /= m;
      }
      const x = e.cx + ux * e.ex;
      const y = e.cy + uy * e.ey;
      const id = `${uid}-${key}-${i}`;
      return (
        <g key={i} clipPath={e.clip ? `url(#${id})` : undefined}>
          {e.clip ? (
            <clipPath id={id}>
              <path d={e.clip} />
            </clipPath>
          ) : null}
          <ellipse cx={x} cy={y} rx={e.ra} ry={e.rb} transform={`rotate(${e.ang} ${x} ${y})`} fill="currentColor" />
          {e.hl ? <circle cx={x + e.hl[0]} cy={y + e.hl[1]} r={e.hl[2]} fill="#fffdf8" /> : null}
        </g>
      );
    });
  // the hat belongs to the drawing, so it dissolves with it between poses
  const outfit = dress ? OUTFITS[dress] : undefined;
  const hat = (_fr: Frame, id: FrameId, move?: (x: number, y: number) => [number, number]) => {
    const piece = outfit && (FACING_YOU[spec.species].includes(id) ? outfit.hatFront ?? outfit.hat : outfit.hat);
    const at = piece ? HAT[spec.species][id] : undefined;
    if (!piece || !at) return null;
    let [x1, y1, x2, y2] = at;
    if (move) {
      [x1, y1] = move(x1, y1);
      [x2, y2] = move(x2, y2);
    }
    const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
    const k = Math.hypot(x2 - x1, y2 - y1) / BRIM;
    return (
      <g transform={`translate(${(x1 + x2) / 2} ${(y1 + y2) / 2}) rotate(${ang}) scale(${k})`}>
        <g className="outfit">
          <PieceView piece={piece} t={now} />
        </g>
      </g>
    );
  };
  const drawing = (fr: Frame, id: FrameId, key: string, opacity: number, dressed = true) => (
    <g key={key} data-frame={id} opacity={opacity} transform={`scale(${S(fr)}) translate(${-fr.feet} ${-fr.ground})`}>
      <g dangerouslySetInnerHTML={{ __html: fr.inner }} />
      {dressed ? pupils(fr, key) : null}
      {dressed ? hat(fr, id) : null}
    </g>
  );

  // the skeletons on the canvas: the one fading out, then the current one
  const appearA = appear ? ease(Math.min(1, (now - appearAt.current) / 1.1)) : 1;
  const skelItems: SkelItem[] = [];
  const offsets = pose === 'idle' && !reduceMotion()
    ? moment ? acting(moment, t, cat) : attention.sample(now, cat, target?.current)
    : undefined;
  let headHat: ReactNode = null;
  let mouth: [number, number] | undefined;
  const addSkel = (k: string, since: number, alpha: number, top: boolean) => {
    const [, id, anim, loop] = k.split('|');
    const sk = skels[id];
    const fr = frames[sk.doc.art.frame as FrameId]!;
    const A = sk.doc.art;
    const s = S(fr);
    const elapsed = reduceMotion() ? 0 : now - since;
    const nod = anim === 'tired' ? Math.pow(Math.max(0, Math.sin(elapsed * 1.8)), 4) : 0;
    const extra = nod ? { head: { y: -15 * nod, r: -4 * nod } } : anim === 'sit-idle' ? offsets : undefined;
    const posed = poseAt(sk.doc, anim, elapsed, loop === '1', extra);
    if (!cat && anim === 'sit-idle' && (moment === 'head' || moment === 'chin')) {
      // Use Bingo's own smiling eyes. Slot colors may be shared with the loaded clip.
      const smile = seg(t, 0, .2);
      sk.doc.slots.forEach((slot, i) => {
        if (slot.n.startsWith('pupil-')) posed.colors[i] = [1, 1, 1, 1 - smile];
        if (slot.n.endsWith('-happy')) posed.colors[i] = [1, 1, 1, smile];
      });
    }
    skelItems.push({ skel: sk, posed, alpha: alpha * appearA, k: s * A.perSpine, ox: (A.axis - fr.feet) * s, oy: (A.ground - fr.ground) * s });
    if (top && arriving && fr === frames.walkFront) {
      const [x, y] = followHead(sk.doc, posed, ...fr.nose);
      mouth = [(x - fr.feet) * s, (y - fr.ground) * s];
    }
    if (top && dress) {
      headHat = (
        <g transform={`scale(${s}) translate(${-fr.feet} ${-fr.ground})`} opacity={alpha}>
          {hat(fr, sk.doc.art.frame as FrameId, (x, y) => followHead(sk.doc, posed, x, y))}
        </g>
      );
    }
  };
  if (prevKey && prevSkel) addSkel(prevKey, shown.current.prevAt, 1 - fade, !curSkel);
  if (curSkel) addSkel(shown.current.cur, shown.current.at, prevKey ? fade : 1, true);
  const nose = (fr: Frame): [number, number] => [(fr.nose[0] - fr.feet) * S(fr), (fr.nose[1] - fr.ground) * S(fr)];

  const dir = (facing === 'left' && act.frame !== 'walkFront' ? -1 : 1) * act.turn;
  const props = new Set(act.props);
  const [nx, ny] = nose(cur);
  const behind: ReactNode[] = [];
  const front: ReactNode[] = [];
  if (moment) front.push(<MomentArt key={moment} m={moment} t={reduceMotion() ? 1 : t} cat={cat} />);
  const marks: ReactNode[] = [];

  if (props.has('pond')) {
    const cx = Math.max(104, nx + 50);
    const ang = now * 1.05;
    const fx = cx + 30 * Math.cos(ang);
    const fy = -1 + 6 * Math.sin(ang);
    const hx = cx + 30 * Math.cos(ang + 0.2);
    const hy = -1 + 6 * Math.sin(ang + 0.2);
    const j = (now % 5) / 5;
    const jumping = j > 0.72 && j < 0.92;
    const ju = (j - 0.72) / 0.2;
    // eyes on the fish: the swimming one, or the one in the air
    gaze = { at: jumping ? [cx - 20 + 26 * ju, -30 * Math.sin(ju * Math.PI)] : [fx, fy], aim: [cx, 0] };
    behind.push(
      <g key="pond">
        <ellipse cx={cx} cy={0} rx={52} ry={13} className="water3" />
        <ellipse cx={cx} cy={0} rx={28} ry={6} className="ripple3" />
        <Fish x={fx} y={fy} ang={(Math.atan2(hy - fy, hx - fx) * 180) / Math.PI} />
        {jumping ? <Fish x={cx - 20 + 26 * ju} y={-30 * Math.sin(ju * Math.PI)} ang={-50 + 100 * ju} /> : null}
        {j > 0.9 && j < 0.97 ? <path d={`M${cx + 2} -4 l-3 -6 M${cx + 8} -5 l0 -8 M${cx + 14} -4 l3 -6`} className="f-thin" /> : null}
      </g>,
    );
    marks.push(<circle key="mk-pond" className="mk" data-mk="pond" cx={cx - 40} cy={-6} r={0.5} />);
  }
  if (props.has('laptop')) {
    // the keyboard sits under the front paws, the screen just past them
    const lx = nx - (cat ? 123 : 100);
    const glow = Math.sin(now * 2.2) * 0.25 + 0.55;
    gaze = { at: [lx + 146, -34], aim: [lx + 146, -34] };
    behind.push(
      <g key="laptop" transform={`translate(${lx} 0)`}>
        <path className="prop-body" d="M78 0 L140 0 L142 -6 L80 -6 Z" />
        <path className="prop-body" d="M136 -5 L154 -62 L160 -60 L143 -4 Z" />
        <path className="f-thin" d="M86 -3 L134 -3" opacity={0.5} />
        <path className="f-thin" d="M140 -44 l-12 -4 M138 -32 l-14 0 M136 -20 l-12 4" opacity={glow} />
      </g>,
    );
    if (act.tap && act.tap.d > 0.35) {
      // a key goes down under the paw: tiny tap marks above the paw tip, a key lit on the keyboard
      const [px, py] = PAW_TIPS[spec.species][act.tap.paw];
      const o = act.tap.d;
      front.push(
        <g key="tap" opacity={o}>
          <path className="f-thin" d={`M${px - 5} ${py - 3} l-2 -3 M${px} ${py - 5} l0 -3.5 M${px + 5} ${py - 3} l2 -3`} />
          <path className="key-lit" d={`M${px - 3} -1.5 L${px + 3} -1.5`} />
        </g>,
      );
    }
  }
  if (props.has('bowl')) {
    const bx = Math.max(nx - 8, 60);
    const lap = Math.max(0, Math.sin(now * 9));
    front.push(
      <g key="bowl">
        <path className="prop-body" d={`M${bx - 18} -10 L${bx - 13} 0 L${bx + 13} 0 L${bx + 18} -10 Z`} />
        <ellipse cx={bx} cy={-10} rx={18} ry={4} className="water3" />
        <ellipse cx={bx} cy={-10} rx={8 * (0.4 + 0.6 * lap)} ry={1.8 * (0.4 + 0.6 * lap)} className="ripple3" />
      </g>,
    );
  }
  if (outfit?.beside && !still) {
    // the festival's tree, lantern and presents stand behind the pet's back, away from the flag and the bowl
    outfit.beside.forEach((b, i) => {
      const k = b.scale ?? 1;
      behind.push(
        <g key={`beside${i}`} className="outfit" transform={`translate(${b.at[spec.species]} 0) scale(${b.mirror ? -k : k} ${k})`}>
          <PieceView piece={b.piece} t={now} flip={dir < 0 !== !!b.mirror} />
        </g>,
      );
    });
  }
  if (delivery) {
    const [mx, my] = mouth ?? [nx, ny];
    const land = reduceMotion() ? 1 : seg(t, walkSeconds, walkSeconds + .42);
    const x = mx * (1 - land) + 53 * land;
    const y = (my + 3) * (1 - land) - 24 * land;
    const tilt = (cat ? 4 : 8) * Math.sin(t * (cat ? 7 : 12)) * (1 - land) - 6 * land;
    front.push(
      <g key="note" transform={`translate(${x} ${y}) rotate(${tilt}) scale(${dir < 0 ? -1 : 1} 1)`}>
        <path className="prop-body" d="M-26 0 Q0 2 26 0 L26 16 L19 23 L-25 24 Z" />
        <path className="f-thin" d="M19 23 L19 16 L26 16" />
        <text className="note-text3" textAnchor="middle" y="16" style={{ fontSize: 11 }}>{signText}</text>
      </g>,
    );
  } else if (props.has('flag')) {
    // a little flag planted in the ground in front of the pet, its cloth stirring
    const x = nx + (cat ? 22 : 26);
    const w = 1.5 * Math.sin(now * 2.6);
    front.push(
      <g key="flag" transform={`translate(${x} 0)`}>
        <path className="f-thin" d="M-5 0 l2 -2 M5 0 l-2 -2" />
        <path className="flag-pole" d="M0 1 L0 -74" />
        <path className="prop-body" d={`M0 -73 Q22 ${-76 + w} 44 -72 L40 ${-63 + w * 0.5} L44 -54 Q22 ${-57 - w} 0 -54 Z`} />
        <text x={21} y={-59.5} textAnchor="middle" className="note-text3" style={{ fontSize: 10.5 }} transform={dir < 0 ? 'translate(42 0) scale(-1 1)' : undefined}>
          {signText}
        </text>
      </g>,
    );
  }
  if (props.has('zzz'))
    front.push(
      <g key="zzz" className="zzz" transform={dir < 0 ? `translate(${2 * nx} 0) scale(-1 1)` : undefined}>
        {[0, 1, 2].map((i) => (
          <text key={i} x={nx - 6 + i * 12} y={ny - 22 - i * 13} className={`z z${i}`} style={{ fontSize: 12 + i * 4 }}>
            z
          </text>
        ))}
      </g>,
    );
  if (props.has('dots'))
    front.push(
      <text key="dots" x={nx - 10} y={ny - 26} className="dots-text">
        …
      </text>,
    );
  marks.push(<circle key="mk-nose" className="mk" data-mk="nose" cx={nx} cy={ny} r={0.5} />);

  const vbox =
    zoom === 1
      ? { x: VIEWBOX.x, y: VIEWBOX.y, w: VIEWBOX.w, h: VIEWBOX.h }
      : { x: FX - VIEWBOX.w / zoom / 2, y: FY - 70 - VIEWBOX.h / zoom / 2, w: VIEWBOX.w / zoom, h: VIEWBOX.h / zoom };
  const vb = `${vbox.x} ${vbox.y} ${vbox.w} ${vbox.h}`;
  const shadowW = Math.min(90, cur.w * 0.42 * S(cur));
  // with a skeleton on screen, what stands in front of the pet goes above the canvas
  const layered = skeletal && !glFailed && skelItems.length > 0;

  return (
    <>
      <svg ref={svgRef} className={`pet petv3 pet-${spec.species} pose-${pose}`} viewBox={vb} role="img" aria-label={spec.label}>
        <g transform={`translate(${FX} ${FY})`}>
          <g key={appear} className={appear ? 'appear' : undefined}>
            <ellipse cx={0} cy={0} rx={shadowW} ry={7} className="floor-shadow" />
            <g transform={`scale(${dir} 1)`}>
              {behind}
              <g transform={`translate(0 ${-act.lift}) rotate(${act.lean}) scale(${act.sx} ${act.sy})`} style={{ color: 'var(--ink)' }}>
                {prev && prevId && !prevSkel ? drawing(prev, prevId, 'p' + prevKey, 1 - fade) : null}
                {/* under a skeleton the drawing is invisible: it only catches the mouse */}
                {curSkel ? drawing(cur, curId, 'h' + curId, 0, false) : drawing(cur, curId, 'c' + curId, prev ? fade : 1)}
              </g>
              {layered ? null : front}
              {marks}
            </g>
          </g>
        </g>
      </svg>
      {skeletal && !glFailed ? <SkelCanvas items={skelItems} vb={vbox} fx={FX} fy={FY} dir={dir} onFail={() => setGlFailed(true)} /> : null}
      {layered ? (
        <svg className={`pet petv3 pet-front pet-${spec.species}`} viewBox={vb} aria-hidden="true">
          <g transform={`translate(${FX} ${FY})`}>
            <g opacity={appearA}>
              <g transform={`scale(${dir} 1)`} style={{ color: 'var(--ink)' }}>
                {headHat}
                {front}
              </g>
            </g>
          </g>
        </svg>
      ) : null}
    </>
  );
}
