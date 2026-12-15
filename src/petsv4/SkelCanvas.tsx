import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { parseColor, SkelRenderer, type Posed, type Skel } from './player';

/** One skeleton to draw, already posed, placed on the pet's own coordinates. */
export interface SkelItem {
  skel: Skel;
  posed: Posed;
  alpha: number;
  /** Spine units → the pet's view units (Y down, before the left/right flip): x' = k·x + ox, y' = −k·y + oy */
  k: number;
  ox: number;
  oy: number;
}

interface Props {
  items: SkelItem[];
  /** the svg's viewBox, and where the pet's feet are in it */
  vb: { x: number; y: number; w: number; h: number };
  fx: number;
  fy: number;
  /** 1 facing right, −1 mirrored */
  dir: number;
  /** called once if WebGL cannot be used, so the drawings take over again */
  onFail: () => void;
}

/** One hidden WebGL canvas shared by every pet on the page (browsers allow only ~16 contexts);
 * each pet copies the result onto its own 2D canvas. Rebuilt if the context is ever lost. */
let shared: { canvas: HTMLCanvasElement; r: SkelRenderer } | null = null;
function sharedGL(): { canvas: HTMLCanvasElement; r: SkelRenderer } {
  if (!shared) {
    const canvas = document.createElement('canvas');
    const r = new SkelRenderer(canvas);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (shared?.canvas === canvas) shared = null;
    });
    shared = { canvas, r };
  }
  return shared;
}

/**
 * A canvas over the pet's svg (same box, same viewBox mapping, xMidYMid meet) that draws the
 * skeletal animation with HappyFoo's own WebGL player.
 */
export function SkelCanvas({ items, vb, fx, fy, dir, onFail }: Props) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const ctx = useRef<CanvasRenderingContext2D | null>(null);
  const ink = useRef<{ v: [number, number, number]; n: number }>({ v: [0.18, 0.42, 0.82], n: 0 });
  const [, setSize] = useState(0);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    try {
      sharedGL();
      ctx.current = c.getContext('2d');
    } catch {
      onFail();
      return;
    }
    const ro = new ResizeObserver(() => setSize((n) => n + 1));
    ro.observe(c);
    return () => {
      ro.disconnect();
      ctx.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    const c = ref.current;
    const g = ctx.current;
    if (!c || !g) return;
    let gl: ReturnType<typeof sharedGL>;
    try {
      gl = sharedGL();
    } catch {
      onFail();
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    const cw = c.clientWidth;
    const ch = c.clientHeight;
    const W = Math.max(1, Math.round(cw * dpr));
    const H = Math.max(1, Math.round(ch * dpr));
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    if (gl.canvas.width !== W || gl.canvas.height !== H) {
      gl.canvas.width = W;
      gl.canvas.height = H;
    }
    // the line colour can change at any time (settings); re-read it now and then
    if (ink.current.n++ % 20 === 0) ink.current.v = parseColor(getComputedStyle(c).getPropertyValue('--ink') || '#2e6bd1');
    // viewBox → canvas pixels (preserveAspectRatio xMidYMid meet)
    const s = Math.min(cw / vb.w, ch / vb.h);
    const x0 = (cw - vb.w * s) / 2 - vb.x * s;
    const y0 = (ch - vb.h * s) / 2 - vb.y * s;
    gl.r.draw(
      items.map((it) => {
        const a = dpr * s * dir * it.k;
        const d = -dpr * s * it.k;
        const e = dpr * (x0 + s * (fx + dir * it.ox));
        const f = dpr * (y0 + s * (fy + it.oy));
        return { skel: it.skel, posed: it.posed, alpha: it.alpha, m: [a, 0, 0, d, e, f] as [number, number, number, number, number, number] };
      }),
      ink.current.v,
    );
    // copy now, while the WebGL frame is still there
    g.clearRect(0, 0, W, H);
    g.drawImage(gl.canvas, 0, 0);
  });

  return <canvas ref={ref} className="pet-skel" aria-hidden="true" />;
}
