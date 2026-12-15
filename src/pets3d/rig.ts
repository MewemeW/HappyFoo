import type { Pose } from '../pets/types';
import type { Body3D } from './model';
import { bump, clamp, ease, type V3 } from './math';

export type EyeState = 'open' | 'closed' | 'half' | 'squint';
export type Prop3 = 'bowl' | 'pond' | 'laptop' | 'note' | 'zzz' | 'dots';

/** Paw targets in the body frame (yaw only): `end` is the wrist / hock, `toe` the tip of the paw. */
export interface LegT {
  end: V3;
  toe: V3;
}
export interface EarT {
  /** tilt the ear back (deg); negative pricks it forward */
  back: number;
  /** dog only: 0 = upright, 1 = folded over */
  fold: number;
}
export interface TailT {
  /** angle above "straight back" at the root */
  pitch: number;
  /** sideways angle at the root (towards +z is the pet's left) */
  yaw: number;
  /** extra upward bend, mostly near the tip */
  curl: number;
  /** sideways bend spread along the tail (wrapping round the paws) */
  curlYaw: number;
  ground?: boolean;
}
export interface Rig {
  lift: number;
  pitch: number;
  pivot: [number, number];
  /** sit the lowest point of the torso on the floor */
  grounded?: boolean;
  roll: number;
  sway: number;
  head: { pitch: number; yaw: number; roll: number };
  /** 0..1: how much the head turns to look at the viewer */
  look: number;
  legs: { fl: LegT; fr: LegT; hl: LegT; hr: LegT };
  tail: TailT;
  /** [left ear (+z), right ear (−z)] */
  ears: [EarT, EarT];
  eye: EyeState;
  open: number;
  /** extra heading, for turning round on the spot */
  turn: number;
  props: Prop3[];
  /** fishing paw reach 0..1 for the pond splash timing */
  swat?: number;
}

const blink = (T: number, period = 4.6) => 1 - bump(T % period, 0, 0.17);

function standLegs(b: Body3D): Rig['legs'] {
  const f = b.front.joint;
  const h = b.hind.joint;
  const fz = f[2];
  const hz = h[2];
  return {
    fl: { end: [f[0] + 2, b.pawUp.front, fz], toe: [f[0] + 7, 0, fz] },
    fr: { end: [f[0] + 2, b.pawUp.front, -fz], toe: [f[0] + 7, 0, -fz] },
    hl: { end: [h[0] - 5, b.pawUp.hind, hz], toe: [h[0] + 1, 0, hz] },
    hr: { end: [h[0] - 5, b.pawUp.hind, -hz], toe: [h[0] + 1, 0, -hz] },
  };
}
const leg = (end: V3, toe: V3): LegT => ({ end, toe });
const mirror = (l: LegT): LegT => ({ end: [l.end[0], l.end[1], -l.end[2]], toe: [l.toe[0], l.toe[1], -l.toe[2]] });

/** Four-beat walk: each foot slides back on the ground, then lifts and swings forward. */
function gait(b: Body3D, legs: Rig['legs'], T: number, speed = 1): Rig['legs'] {
  const { period, stride, lift } = b.gait;
  const P = period / speed;
  const phase: Record<keyof Rig['legs'], number> = { hl: 0, fl: 0.25, hr: 0.5, fr: 0.75 };
  const out = { ...legs };
  (Object.keys(phase) as (keyof Rig['legs'])[]).forEach((k) => {
    const p = (((T / P + phase[k]) % 1) + 1) % 1;
    let dx: number;
    let dy = 0;
    if (p < 0.62) dx = stride / 2 - (stride * p) / 0.62;
    else {
      const q = (p - 0.62) / 0.38;
      dx = -stride / 2 + stride * ease(q);
      dy = lift * Math.sin(q * Math.PI);
    }
    const l = legs[k];
    out[k] = {
      end: [l.end[0] + dx, l.end[1] + dy, l.end[2]],
      toe: [l.toe[0] + dx, l.toe[1] + dy * 0.8, l.toe[2]],
    };
  });
  return out;
}

const SIT_LEGS = (b: Body3D): Rig['legs'] => {
  const fz = b.front.joint[2];
  const fl = leg([22, b.pawUp.front, fz], [27, 0, fz]);
  const hl = leg([-44, 4, 21], [-22, 1, 22]);
  return { fl, fr: mirror(fl), hl, hr: mirror(hl) };
};
const LIE_LEGS = (b: Body3D): Rig['legs'] => {
  const fz = b.front.joint[2];
  const fl = leg([58, 4, fz], [69, 1.5, fz]);
  const hl = leg([-46, 4, 20], [-22, 1.5, 21]);
  return { fl, fr: mirror(fl), hl, hr: mirror(hl) };
};

const BASE = (b: Body3D): Rig => ({
  lift: 0,
  pitch: 0,
  pivot: [-28, 44],
  roll: 0,
  sway: 0,
  head: { pitch: 0, yaw: 0, roll: 0 },
  look: 0,
  legs: standLegs(b),
  tail: b.species === 'cat' ? { pitch: 70, yaw: 0, curl: 60, curlYaw: 0 } : { pitch: 62, yaw: 0, curl: 230, curlYaw: 0 },
  ears: [
    { back: 0, fold: 0 },
    { back: 0, fold: 0 },
  ],
  eye: 'open',
  open: 1,
  turn: 0,
  props: [],
});

const sit = (b: Body3D, r: Rig): Rig => ({ ...r, pitch: 40, pivot: [-28, 44], grounded: true, legs: SIT_LEGS(b) });
const lie = (b: Body3D, r: Rig): Rig => ({ ...r, pitch: 0, grounded: true, legs: LIE_LEGS(b) });
function bow(b: Body3D, r: Rig): Rig {
  const fz = b.front.joint[2];
  const fl = leg([62, 4, fz], [73, 1, fz]);
  return { ...r, pitch: -24, pivot: [-28, 60], legs: { ...standLegs(b), fl, fr: mirror(fl) } };
}
function rear(b: Body3D, r: Rig, paws: 'tuck' | 'glass'): Rig {
  const fz = b.front.joint[2];
  const fl = paws === 'glass' ? leg([28, 104, fz + 2], [36, 102, fz + 2]) : leg([14, 80, fz], [19, 73, fz]);
  const hl = leg([-38, b.pawUp.hind, 11], [-28, 0, 11]);
  return { ...r, pitch: 62, pivot: [-28, 50], lift: -8, legs: { fl, fr: mirror(fl), hl, hr: mirror(hl) } };
}

/**
 * Everything the pet does, as real animal body language. `t` is seconds since this pose began,
 * `T` a running clock for loops.
 */
export function rigFor(b: Body3D, pose: Pose, t: number, T: number, opts: { flourish: boolean; shy: boolean }): Rig {
  const cat = b.species === 'cat';
  let r = BASE(b);
  r.open = blink(T);
  const tailWrap: Rig['tail'] = { pitch: -12, yaw: 85, curl: 0, curlYaw: 105, ground: true };
  const tailRest: Rig['tail'] = { pitch: -18, yaw: 38, curl: 0, curlYaw: 85, ground: true };
  const happyCatTail: Rig['tail'] = { pitch: 78, yaw: 0, curl: 75 + 4 * Math.sin(T * 40), curlYaw: 0 };
  const wag = (hz: number, amp: number) => amp * Math.sin(T * Math.PI * 2 * hz);
  const dogTail = (hz: number, amp: number): Rig['tail'] => ({ pitch: 62, yaw: wag(hz, amp), curl: 230, curlYaw: 0 });
  const earsUp: Rig['ears'] = [
    { back: -6, fold: 0 },
    { back: -6, fold: 0 },
  ];
  const earsBack: Rig['ears'] = [
    { back: 34, fold: cat ? 0 : 0.45 },
    { back: 34, fold: cat ? 0 : 0.45 },
  ];
  const breathe = Math.sin(T * 1.7) * 0.6;

  switch (pose) {
    case 'idle': {
      r = sit(b, r);
      r.lift = breathe;
      r.look = 1;
      r.head.pitch = 4;
      if (cat) {
        r.tail = { ...tailWrap, curlYaw: 105 + 8 * Math.sin(T * 5) * (Math.sin(T * 0.5) > 0.7 ? 1 : 0) };
        if (opts.flourish) {
          r.open = 1 - 0.92 * bump(t, 0.1, 1.5);
          r.ears = [{ back: -4 + 14 * bump(t, 1.4, 1.7), fold: 0 }, { back: -4, fold: 0 }];
        }
      } else if (opts.flourish) {
        r.ears = earsUp;
        r.tail = { ...tailRest, yaw: 38 + wag(2.6, 26), pitch: -6 };
        r.eye = 'squint';
      } else {
        // zoning out: one ear up, one flopped over, tail sweeping the floor slowly
        r.ears = [
          { back: 4, fold: 0 },
          { back: 6, fold: 1 },
        ];
        r.look = 0.55;
        r.head.pitch = 10;
        r.head.roll = -6;
        r.tail = { ...tailRest, yaw: 38 + wag(0.45, 14) };
      }
      break;
    }
    case 'walk':
    case 'spin': {
      const speed = pose === 'spin' ? 1.35 : 1;
      r.legs = gait(b, r.legs, T, speed);
      const P = b.gait.period / speed;
      r.lift = Math.abs(Math.sin((T / P) * Math.PI * 2)) * (cat ? 1.2 : 2.2);
      r.roll = Math.sin((T / P) * Math.PI * 2) * 2;
      r.head.pitch = -4 + Math.sin((T / P) * Math.PI * 4) * 1.5;
      r.tail = cat ? happyCatTail : dogTail(pose === 'spin' ? 6 : 3.2, pose === 'spin' ? 30 : 22);
      r.ears = cat ? [{ back: -4, fold: 0 }, { back: -4, fold: 0 }] : [{ back: 12, fold: 0 }, { back: 12, fold: 0 }];
      if (pose === 'spin') {
        r.turn = 360 * ease(t / 1.15);
        r.eye = 'squint';
      }
      break;
    }
    case 'react': {
      r.look = 1;
      if (cat) {
        r.tail = happyCatTail;
        r.open = 1 - 0.92 * bump(t, 0.05, 1.2);
        r.head.roll = -16 * bump(t, 0.2, 1.4);
        r.head.pitch = 6 * bump(t, 0.2, 1.4);
        r.ears = [{ back: 14 * bump(t, 0.0, 0.3), fold: 0 }, { back: -4, fold: 0 }];
      } else {
        r = bow(b, r);
        r.look = 1;
        r.lift = 4 * Math.abs(Math.sin(t * 7)) * (t < 1.4 ? 1 : 0);
        r.tail = dogTail(6, 30);
        r.ears = earsUp;
        r.eye = 'squint';
        r.head.pitch = 14;
      }
      break;
    }
    case 'drink': {
      r = lie(b, r);
      r.head.pitch = -52 + 6 * Math.max(0, Math.sin(T * 11));
      r.eye = 'closed';
      r.props = ['bowl'];
      r.tail = cat ? { ...tailRest, yaw: 38 + 4 * Math.sin(T * 1.1) } : { ...tailRest, yaw: 38 + wag(1.2, 12) };
      r.ears = cat ? r.ears : [{ back: 12, fold: 0.25 }, { back: 12, fold: 0.25 }];
      break;
    }
    case 'stretch': {
      r = bow(b, r);
      const s = Math.sin(T * 1.9);
      r.sway = 0;
      r.pitch = -24 - 3 * s;
      r.head.pitch = 18;
      r.eye = 'closed';
      r.ears = earsBack;
      r.tail = cat ? { ...happyCatTail, pitch: 60 } : dogTail(1, 14);
      break;
    }
    case 'tiptoe': {
      r = rear(b, r, 'tuck');
      r.lift = -8 + 4 * (0.5 + 0.5 * Math.sin(T * 4.2));
      r.look = 0.8;
      r.head.pitch = -20;
      r.ears = earsUp;
      r.tail = cat ? { pitch: -30, yaw: 10, curl: 50, curlYaw: 0, ground: true } : { ...dogTail(3, 18), pitch: 20 };
      break;
    }
    case 'fish': {
      r = lie(b, r);
      r.props = ['pond'];
      if (!cat) {
        // chin low, eyes and nose following the fish
        r.head.pitch = -14;
        r.head.yaw = 12 * Math.sin((T / 6) * Math.PI * 2);
        r.tail = { ...tailRest, yaw: 38 + wag(0.9, 14) };
        r.ears = [{ back: 0, fold: 0.15 }, { back: 0, fold: 0.15 }];
      } else if (opts.shy) {
        r.head.yaw = -40;
        r.head.pitch = 8;
        r.props = ['pond', 'dots'];
        r.legs.fl = leg([48, 4, 12], [57, 1.5, 12]);
      } else {
        const c = (T % 1.8) / 1.8;
        const up = bump(c, 0, 0.45);
        const dip = bump(c, 0.4, 0.75);
        r.swat = dip;
        r.legs.fl = leg([64 + 16 * up + 24 * dip, 4 + 20 * up, 9], [74 + 16 * up + 26 * dip, 4 + 16 * up - 2 * dip, 8]);
        r.head.pitch = -18;
        r.head.yaw = 8;
        r.ears = earsUp;
        r.tail = { ...tailRest, yaw: 38 + 10 * Math.sin(T * 2.4) };
      }
      break;
    }
    case 'fight': {
      r = lie(b, r);
      r.props = ['laptop'];
      r.head.pitch = 6 + 2 * Math.sin(T * 0.8);
      r.head.yaw = -6;
      r.ears = earsUp;
      r.open = blink(T, 7.5);
      r.tail = cat ? { ...tailRest, yaw: 38 + 14 * Math.sin(T * 3.4) } : { ...tailRest, yaw: 38 + wag(1.1, 12) };
      break;
    }
    case 'tired': {
      r = lie(b, r);
      r.lift = Math.sin(T * 1.2) * 0.8;
      r.head.pitch = -26;
      r.eye = 'half';
      r.ears = earsBack;
      r.tail = tailRest;
      break;
    }
    case 'sign': {
      r = sit(b, r);
      r.look = 1;
      r.head.pitch = 2;
      r.props = ['note'];
      if (cat) r.tail = happyCatTail;
      else {
        r.tail = { ...tailRest, yaw: 38 + wag(3.4, 26), pitch: -4 };
        r.ears = earsUp;
        r.eye = 'squint';
      }
      break;
    }
    case 'sleep': {
      r = lie(b, r);
      r.lift = Math.sin(T * 1.1) * 1;
      r.head.pitch = -30;
      r.head.yaw = 34;
      r.head.roll = 10;
      r.eye = 'closed';
      r.ears = cat ? [{ back: 10, fold: 0 }, { back: 10, fold: 0 }] : [{ back: 20, fold: 0.7 }, { back: 20, fold: 0.7 }];
      r.tail = { pitch: -14, yaw: 40, curl: 0, curlYaw: 200, ground: true };
      r.props = ['zzz'];
      break;
    }
    case 'greet': {
      if (cat) {
        // slow blink at you, then rub a cheek on the glass
        r = sit(b, r);
        r.look = 1;
        r.tail = happyCatTail;
        r.open = 1 - 0.92 * bump(t, 0.1, 1.4);
        const rub = clamp((t - 1.5) / 1.5, 0, 1);
        const w = Math.sin(rub * Math.PI * 2) * bump(rub, 0, 1);
        r.head.roll = -20 * bump(rub, 0, 1) + 6 * w;
        r.head.yaw = 22 * bump(rub, 0, 1);
        r.roll = 5 * w;
        r.sway = 4 * w;
      } else {
        // paws up on the glass, pawing, then a puff of breath
        r = rear(b, r, 'glass');
        const k = Math.sin(t * 11);
        r.legs.fl = { end: [r.legs.fl.end[0], r.legs.fl.end[1] + 6 * k, r.legs.fl.end[2]], toe: [r.legs.fl.toe[0], r.legs.fl.toe[1] + 6 * k, r.legs.fl.toe[2]] };
        r.legs.fr = { end: [r.legs.fr.end[0], r.legs.fr.end[1] - 6 * k, r.legs.fr.end[2]], toe: [r.legs.fr.toe[0], r.legs.fr.toe[1] - 6 * k, r.legs.fr.toe[2]] };
        r.look = 1;
        r.head.pitch = -6;
        r.tail = dogTail(6, 30);
        r.ears = earsUp;
        r.eye = 'squint';
      }
      break;
    }
  }
  return r;
}

/** Which way the pet faces at rest for each pose (degrees; 90 = straight at you). */
export function restHeading(pose: Pose): number {
  if (pose === 'fish' || pose === 'drink' || pose === 'fight') return 22;
  if (pose === 'sleep') return 30;
  return 38;
}
