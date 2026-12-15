/**
 * The festival-day effect (batch 3, Q10): about 10 seconds, the first time the pet shows up on
 * the day. Christmas is hand-drawn falling snow, New Year's Day colourful doodle fireworks,
 * Chinese New Year red-and-gold fireworks with red envelopes tumbling down. It never takes the
 * mouse (clicks go straight through), and can run full screen or only around the pet.
 *
 * Drawn on a canvas in the same spirit as the pets: thin ink strokes that wobble a little
 * ("line boil", re-jittered about 8 times a second), not glowing particles.
 */
import { useEffect, useRef, useState } from 'react';
import type { FestivalId } from '../engine/holidays';

export const FX_SECONDS = 10;
const SPAWN_UNTIL = 8.2;
const FADE_FROM = 9;

const NEWYEAR_COLOURS = ['#e5533d', '#f2a33a', '#3aa06b', '#2e6bd1', '#9b59d0', '#e0559a', '#1fa2a8'];
const CNY_COLOURS = ['#d9352b', '#efb73e', '#e8632c', '#f5d061'];
const RED = '#d9412f';
const GOLD = '#efb73e';

interface Flake {
  x: number;
  y: number;
  vy: number;
  r: number;
  rot: number;
  vr: number;
  sway: number;
  ph: number;
  dot: boolean;
  seed: number;
}
interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  top: number;
  colours: string[];
  trail: [number, number][];
  seed: number;
}
interface Spark {
  x: number;
  y: number;
  /** where it burst from: the dash never reaches back past it */
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  colour: string;
  /** what's at the end of the stroke: nothing, a little star, a small loop */
  tip: 0 | 1 | 2;
  seed: number;
}
interface Pop {
  x: number;
  y: number;
  age: number;
  colour: string;
  r: number;
}
interface Envelope {
  x: number;
  y: number;
  vy: number;
  rot: number;
  vr: number;
  flip: number;
  vf: number;
  sway: number;
  ph: number;
}

/** A repeatable little wobble (px) for stroke points: changes on each boil tick. */
function wob(seed: number, tick: number, k: number) {
  const v = Math.sin(seed * 12.9898 + tick * 78.233 + k * 37.719) * 43758.5453;
  return (v - Math.floor(v) - 0.5) * 1.6;
}

/** the last token played (shared, so a remount doesn't replay it) */
let lastPlayed = 0;

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Props {
  id: FestivalId;
  /** a new token plays the effect again */
  token: number;
  scope: 'full' | 'pet';
  ink: string;
}

export function FestivalFX({ id, token, scope, ink }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(0);

  useEffect(() => {
    // each token plays once, even if the pet (and this) is drawn again, e.g. when you switch pets
    if (!token || token <= lastPlayed || reduceMotion()) return;
    lastPlayed = token;
    setPlaying(token);
  }, [token]);

  useEffect(() => {
    if (!playing) return;
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0;
    let H = 0;
    const fit = () => {
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(cv);

    // everything scales with the size of the stage: around the pet it's a smaller show
    const small = scope === 'pet';
    const S = small ? 0.7 : 1;
    const area = () => (W * H) / (1440 * 820);

    const flakes: Flake[] = [];
    const rockets: Rocket[] = [];
    const sparks: Spark[] = [];
    const pops: Pop[] = [];
    const envs: Envelope[] = [];
    let seedN = 1;
    let nextRocket = 0.15;
    let flakeAcc = 0;
    let envAcc = 0;
    const t0 = performance.now();
    let last = t0;
    let raf = 0;

    const addFlake = (y?: number) => {
      const dot = Math.random() < 0.3;
      flakes.push({
        x: Math.random() * W,
        y: y ?? -14,
        vy: (34 + Math.random() * 46) * S,
        r: dot ? 1.6 + Math.random() * 1.4 : (4 + Math.random() * 7) * S,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.9,
        sway: 10 + Math.random() * 22,
        ph: Math.random() * 6.28,
        dot,
        seed: seedN++,
      });
    };
    const launch = (colours: string[]) => {
      const x = W * (0.12 + Math.random() * 0.76);
      const top = H * (small ? 0.12 + Math.random() * 0.25 : 0.12 + Math.random() * 0.3);
      // rise time ~1 s with a little drag
      rockets.push({ x, y: H + 6, vx: (Math.random() - 0.5) * 30 * S, vy: -(H - top) * 1.35, top, colours, trail: [], seed: seedN++ });
    };
    const burst = (r: Rocket) => {
      const n = Math.round((small ? 12 : 16) + Math.random() * 8);
      const speed = (small ? 70 : 120) + Math.random() * (small ? 40 : 70);
      const doodle = Math.random() < 0.4;
      const two = Math.random() < 0.5;
      const c1 = r.colours[Math.floor(Math.random() * r.colours.length)];
      const c2 = r.colours[Math.floor(Math.random() * r.colours.length)];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
        const v = speed * (0.85 + Math.random() * 0.3);
        sparks.push({
          x: r.x,
          y: r.y,
          ox: r.x,
          oy: r.y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          age: 0,
          life: 1.15 + Math.random() * 0.45,
          colour: two && i % 2 ? c2 : c1,
          tip: doodle ? (i % 2 ? 1 : 2) : 0,
          seed: seedN++,
        });
      }
      pops.push({ x: r.x, y: r.y, age: 0, colour: c1, r: (small ? 9 : 14) * (0.8 + Math.random() * 0.4) });
    };
    const addEnvelope = () => {
      envs.push({
        x: Math.random() * W,
        y: -26,
        vy: (60 + Math.random() * 50) * S,
        rot: (Math.random() - 0.5) * 0.6,
        vr: (Math.random() - 0.5) * 1.2,
        flip: Math.random() * 6.28,
        vf: 2 + Math.random() * 3,
        sway: 8 + Math.random() * 16,
        ph: Math.random() * 6.28,
      });
    };

    // a light dusting already on its way when it starts, so it doesn't open on an empty screen
    if (id === 'christmas') for (let i = 0; i < 40 * area() * (small ? 2.2 : 1); i++) addFlake(Math.random() * H * 0.5);

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - t0) / 1000;
      const tick = Math.floor(t / 0.13);
      const spawning = t < SPAWN_UNTIL;

      // ---------- spawn ----------
      if (spawning) {
        if (id === 'christmas') {
          flakeAcc += dt * 52 * area() * (small ? 2.2 : 1);
          while (flakeAcc > 1) {
            flakeAcc--;
            addFlake();
          }
        } else {
          if (t >= nextRocket) {
            launch(id === 'cny' ? CNY_COLOURS : NEWYEAR_COLOURS);
            // two at once now and then
            if (!small && Math.random() < 0.3) launch(id === 'cny' ? CNY_COLOURS : NEWYEAR_COLOURS);
            nextRocket = t + (id === 'cny' ? 0.7 : 0.5) + Math.random() * 0.6;
          }
          if (id === 'cny') {
            envAcc += dt * 3.2 * Math.max(0.5, area()) * (small ? 1.4 : 1);
            while (envAcc > 1) {
              envAcc--;
              addEnvelope();
            }
          }
        }
      }

      // ---------- move ----------
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.rot += f.vr * dt;
      }
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.vy *= 1 - 1.1 * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.trail.push([r.x, r.y]);
        if (r.trail.length > 9) r.trail.shift();
        if (r.y <= r.top || r.vy > -60) {
          burst(r);
          rockets.splice(i, 1);
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.age += dt;
        p.vx *= 1 - 1.6 * dt;
        p.vy = p.vy * (1 - 1.6 * dt) + 70 * S * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.age > p.life) sparks.splice(i, 1);
      }
      for (let i = pops.length - 1; i >= 0; i--) {
        pops[i].age += dt;
        if (pops[i].age > 0.35) pops.splice(i, 1);
      }
      for (const e of envs) {
        e.y += e.vy * dt;
        e.rot += e.vr * dt;
        e.flip += e.vf * dt;
      }
      for (let i = flakes.length - 1; i >= 0; i--) if (flakes[i].y > H + 20) flakes.splice(i, 1);
      for (let i = envs.length - 1; i >= 0; i--) if (envs[i].y > H + 40) envs.splice(i, 1);

      // ---------- draw ----------
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = t < FADE_FROM ? 1 : Math.max(0, 1 - (t - FADE_FROM) / (FX_SECONDS + 0.5 - FADE_FROM));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // snow: six-armed asterisks with little V-branches on the bigger ones, in the ink colour
      ctx.strokeStyle = ink;
      for (const f of flakes) {
        const x = f.x + f.sway * Math.sin(t * 1.1 + f.ph);
        const y = f.y;
        if (f.dot) {
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(x + wob(f.seed, tick, 1) * 0.4, y + wob(f.seed, tick, 2) * 0.4, f.r, 0, Math.PI * 2);
          ctx.stroke();
          continue;
        }
        ctx.lineWidth = f.r > 7 ? 1.5 : 1.2;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = f.rot + (k * Math.PI) / 3;
          const dx = Math.cos(a) * f.r;
          const dy = Math.sin(a) * f.r;
          ctx.moveTo(x - dx + wob(f.seed, tick, k), y - dy + wob(f.seed, tick, k + 3));
          ctx.lineTo(x + dx + wob(f.seed, tick, k + 6), y + dy + wob(f.seed, tick, k + 9));
        }
        if (f.r > 6.5) {
          for (let k = 0; k < 6; k++) {
            const a = f.rot + (k * Math.PI) / 3;
            const bx = x + Math.cos(a) * f.r * 0.6;
            const by = y + Math.sin(a) * f.r * 0.6;
            const b = f.r * 0.32;
            ctx.moveTo(bx + Math.cos(a + 2.4) * b, by + Math.sin(a + 2.4) * b);
            ctx.lineTo(bx, by);
            ctx.lineTo(bx + Math.cos(a - 2.4) * b, by + Math.sin(a - 2.4) * b);
          }
        }
        ctx.stroke();
      }

      // rockets: a wiggly pencil trail
      for (const r of rockets) {
        ctx.strokeStyle = r.colours[0];
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        r.trail.forEach(([x, y], k) => {
          const px = x + Math.sin(k * 1.7 + r.seed) * 1.4 + wob(r.seed, tick, k) * 0.5;
          if (k) ctx.lineTo(px, y);
          else ctx.moveTo(px, y);
        });
        ctx.stroke();
      }
      // the bang: a quick scribbled ring
      for (const p of pops) {
        const u = p.age / 0.35;
        ctx.strokeStyle = p.colour;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r * (0.4 + u), p.r * (0.35 + u * 0.9), 0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
      // sparks: short dashes flying out, some ending in a little star or loop
      for (const p of sparks) {
        const fade = 1 - Math.max(0, (p.age - p.life * 0.55) / (p.life * 0.45));
        const len = Math.min(16, Math.hypot(p.vx, p.vy) * 0.09 + 3, Math.hypot(p.x - p.ox, p.y - p.oy));
        const a = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.globalAlpha *= Math.max(0, fade);
        ctx.strokeStyle = p.colour;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(p.x - Math.cos(a) * len + wob(p.seed, tick, 1), p.y - Math.sin(a) * len + wob(p.seed, tick, 2));
        ctx.lineTo(p.x + wob(p.seed, tick, 3) * 0.5, p.y + wob(p.seed, tick, 4) * 0.5);
        ctx.stroke();
        if (p.tip === 1 && p.age > 0.3) {
          // five-point doodle star
          const s = 3.2;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (let k = 0; k <= 5; k++) {
            const b = -Math.PI / 2 + k * ((Math.PI * 4) / 5);
            const x = p.x + Math.cos(b) * s;
            const y = p.y + Math.sin(b) * s;
            if (k) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
          }
          ctx.stroke();
        } else if (p.tip === 2 && p.age > 0.3) {
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // red envelopes, tumbling as they fall
      for (const e of envs) {
        const x = e.x + e.sway * Math.sin(t * 1.3 + e.ph);
        const w = 15 * S;
        const h = 21 * S;
        const fx = Math.cos(e.flip);
        ctx.save();
        ctx.translate(x, e.y);
        ctx.rotate(e.rot);
        ctx.scale(Math.abs(fx) < 0.15 ? 0.15 * Math.sign(fx || 1) : fx, 1);
        ctx.fillStyle = RED;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.3 / Math.max(0.2, Math.abs(fx));
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 2);
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.stroke();
        if (fx > 0) {
          // the front: the flap line and a gold seal
          ctx.strokeStyle = GOLD;
          ctx.beginPath();
          ctx.moveTo(-w / 2 + 1, -h / 2 + h * 0.28);
          ctx.quadraticCurveTo(0, -h / 2 + h * 0.48, w / 2 - 1, -h / 2 + h * 0.28);
          ctx.stroke();
          ctx.fillStyle = GOLD;
          ctx.beginPath();
          ctx.arc(0, -h / 2 + h * 0.44, w * 0.17, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      if (t < FX_SECONDS + 0.5) raf = requestAnimationFrame(step);
      else setPlaying(0);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [playing, id, scope, ink]);

  if (!playing) return null;
  return <canvas ref={ref} className={`fest-fx fest-fx-${scope}`} aria-hidden="true" data-fest={id} />;
}

