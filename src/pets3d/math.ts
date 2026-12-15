/**
 * Tiny 3D helpers for drawing the pets as real bodies seen through a camera.
 * Body-local axes: x = forward (nose direction), y = up, z = the pet's side. Ground is y = 0.
 * World: x = screen right, y = up, z = towards the viewer.
 */
export type V3 = [number, number, number];
export type M3 = [number, number, number, number, number, number, number, number, number];

export const rad = (d: number) => (d * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const I3: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export function mul(a: M3, b: M3): M3 {
  const r = new Array(9) as unknown as M3;
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return r;
}
export const ap = (m: M3, v: V3): V3 => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];
/** Turn about the vertical axis. 0° faces screen-right, 90° faces the viewer. */
export function rotY(d: number): M3 {
  const c = Math.cos(rad(d));
  const s = Math.sin(rad(d));
  return [c, 0, -s, 0, 1, 0, s, 0, c];
}
/** Pitch: positive raises the nose. */
export function rotZ(d: number): M3 {
  const c = Math.cos(rad(d));
  const s = Math.sin(rad(d));
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}
/** Roll about the forward axis. */
export function rotX(d: number): M3 {
  const c = Math.cos(rad(d));
  const s = Math.sin(rad(d));
  return [1, 0, 0, 0, c, -s, 0, s, c];
}
/** Rotate v about a unit axis by d degrees (Rodrigues). */
export function rotAxis(v: V3, axis: V3, d: number): V3 {
  const k = norm(axis);
  const c = Math.cos(rad(d));
  const s = Math.sin(rad(d));
  return add(add(scale(v, c), scale(cross(k, v), s)), scale(k, dot(k, v) * (1 - c)));
}

// ---------- camera ----------
/** The camera looks slightly down at the desk, so the floor and the top of the back are visible. */
const ELEV = 14;
const FOCAL = 950;
const CAM = rotX(ELEV);

export interface P2 {
  x: number;
  y: number;
  /** towards the viewer: larger is nearer */
  z: number;
  /** perspective scale at this point */
  s: number;
}
export function project(p: V3): P2 {
  const q = ap(CAM, p);
  const s = FOCAL / (FOCAL - q[2]);
  return { x: q[0] * s, y: -q[1] * s, z: q[2], s };
}
/** Direction as seen by the camera (no perspective): z > 0 faces the viewer. */
export function viewDir(v: V3): V3 {
  const q = ap(CAM, v);
  return [q[0], -q[1], q[2]];
}

export interface Ell {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rot: number;
  z: number;
}
/**
 * Outline of an ellipsoid (centre c, orientation m, radii r) on screen: under a parallel
 * projection that is exactly an ellipse; perspective is applied at the centre.
 */
export function projectEllipsoid(c: V3, m: M3, r: V3): Ell {
  const p = project(c);
  const full = mul(CAM, m);
  const a0: V3 = [full[0] * r[0], full[1] * r[1], full[2] * r[2]];
  const a1: V3 = [-full[3] * r[0], -full[4] * r[1], -full[5] * r[2]];
  const A = dot(a0, a0);
  const B = dot(a0, a1);
  const C = dot(a1, a1);
  const tr = (A + C) / 2;
  const disc = Math.sqrt(Math.max(0, ((A - C) / 2) ** 2 + B * B));
  const l1 = tr + disc;
  const l2 = Math.max(0, tr - disc);
  const rot = 0.5 * Math.atan2(2 * B, A - C);
  return { cx: p.x, cy: p.y, rx: Math.sqrt(l1) * p.s, ry: Math.sqrt(l2) * p.s, rot: deg(rot), z: p.z };
}

/** Two-bone IK: from joint a, reach target c with bones l1, l2; the middle joint bends towards `hint`. */
export function ik(a: V3, c: V3, l1: number, l2: number, hint: V3): V3 {
  const dv = sub(c, a);
  const d = Math.min(Math.max(len(dv), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const u = norm(dv);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let pole = sub(hint, scale(u, dot(hint, u)));
  if (len(pole) < 1e-6) pole = [0, 1, 0];
  return add(add(a, scale(u, x)), scale(norm(pole), h));
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const ease = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
/** 0→1→0 bump between t0 and t1 */
export const bump = (t: number, t0: number, t1: number) => (t <= t0 || t >= t1 ? 0 : Math.sin(((t - t0) / (t1 - t0)) * Math.PI));
