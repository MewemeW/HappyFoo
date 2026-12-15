import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PetSpec, Pose } from '../pets/types';
import { VIEWBOX } from '../pets/PetView';
import { BODY3D, type Blob, type Body3D } from './model';
import {
  add, ap, clamp, cross, mul, norm, project, projectEllipsoid, rotAxis, rotX, rotY, rotZ, scale, sub, viewDir, ik,
  type Ell, type M3, type V3,
} from './math';
import { restHeading, rigFor, type Rig } from './rig';

/** Visible outline width (view units). */
const LW = 1.9;
const INK = 'var(--ink)';

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Item {
  z: number;
  key: string;
  el: ReactNode;
}

function EllInk({ e }: { e: Ell }) {
  return <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} transform={`rotate(${e.rot} ${e.cx} ${e.cy})`} fill={INK} stroke={INK} strokeWidth={LW * 2} />;
}
function EllFur({ e, fill }: { e: Ell; fill: string }) {
  return <ellipse className="fur" cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} transform={`rotate(${e.rot} ${e.cx} ${e.cy})`} fill={fill} />;
}
const pt = (p: V3) => {
  const q = project(p);
  return `${q.x.toFixed(2)} ${q.y.toFixed(2)}`;
};

/** A bone chain drawn as a tube: wide ink strokes first, then narrower fur on top (one silhouette). */
interface Tube {
  pts: V3[];
  w: number[];
}
function tubeInk(t: Tube, k: string) {
  return t.pts.slice(1).map((p, i) => {
    const s = project(t.pts[i]).s;
    return <path key={k + 'i' + i} d={`M${pt(t.pts[i])} L${pt(p)}`} stroke={INK} strokeWidth={(t.w[i] + LW * 2) * s} strokeLinecap="round" fill="none" />;
  });
}
function tubeFur(t: Tube, k: string, fill: string) {
  return t.pts.slice(1).map((p, i) => {
    const s = project(t.pts[i]).s;
    return <path key={k + 'f' + i} className="fur" d={`M${pt(t.pts[i])} L${pt(p)}`} stroke={fill} strokeWidth={t.w[i] * s} strokeLinecap="round" fill="none" />;
  });
}

function Fish2D({ x, y, ang, s }: { x: number; y: number; ang: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${ang}) scale(${s})`} className="fish">
      <path d="M-9 0 L-15 -5 L-15 5 Z" />
      <path d="M-9 0 Q-2 -6.5 8 0 Q-2 6.5 -9 0 Z" />
      <circle cx={4} cy={-1} r={1.1} className="fish-eye" />
    </g>
  );
}

export interface Pet3DProps {
  spec: PetSpec;
  pose: Pose;
  /** degrees; 90 faces the viewer. Undefined = the pose's resting direction. */
  heading?: number;
  drawToken?: number;
  shy?: boolean;
  signText?: string;
  svgRef?: (el: SVGSVGElement | null) => void;
}

/**
 * The pet as a three-dimensional animal: ellipsoid body parts and bone chains posed in space,
 * seen by a camera slightly above, and drawn as 2D outlines with correct overlaps.
 */
export function Pet3D({ spec, pose, heading, drawToken = 0, shy = false, signText = '下班', svgRef }: Pet3DProps) {
  const b: Body3D = BODY3D[spec.species];
  const [now, setNow] = useState(() => performance.now() / 1000);
  const [flourish, setFlourish] = useState(false);
  const poseRef = useRef({ pose, start: now });
  const headRef = useRef<number | null>(null);
  const lastRef = useRef(now);
  const [appear, setAppear] = useState(0);

  if (poseRef.current.pose !== pose) poseRef.current = { pose, start: now };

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
    if (drawToken > 0) setAppear((a) => a + 1);
  }, [drawToken]);

  useEffect(() => {
    if (pose !== 'idle') return;
    let t: number;
    let off: number;
    const loop = () => {
      t = window.setTimeout(() => {
        setFlourish(true);
        off = window.setTimeout(() => setFlourish(false), 2600);
        loop();
      }, 8000 + Math.random() * 8000);
    };
    loop();
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(off);
      setFlourish(false);
    };
  }, [pose]);

  const t = now - poseRef.current.start;
  const r: Rig = rigFor(b, pose, t, now, { flourish, shy });

  // Turn smoothly towards the wanted heading, like an animal turning round.
  const target = heading ?? restHeading(pose);
  const dt = Math.min(0.1, Math.max(0, now - lastRef.current));
  lastRef.current = now;
  if (headRef.current === null) headRef.current = target;
  else {
    let diff = ((target - headRef.current + 540) % 360) - 180;
    const step = 320 * dt;
    if (Math.abs(diff) <= step) diff = diff;
    else diff = Math.sign(diff) * step;
    headRef.current += diff;
  }
  const yaw = headRef.current + r.turn;
  const RY = rotY(yaw);

  // ---------- torso ----------
  const torsoRot: M3 = mul(rotX(r.roll), rotZ(r.pitch));
  const piv: V3 = [r.pivot[0], r.pivot[1], 0];
  const torsoLocalRaw = (q: V3): V3 => add(piv, ap(torsoRot, sub(q, piv)));
  let lift = r.lift;
  if (r.grounded) {
    let lo = Infinity;
    for (const bl of b.torso) {
      const c = torsoLocalRaw(bl.c);
      const ext = Math.hypot(torsoRot[3] * bl.r[0], torsoRot[4] * bl.r[1], torsoRot[5] * bl.r[2]);
      lo = Math.min(lo, c[1] - ext);
    }
    lift += 1 - lo;
  }
  const torsoLocal = (q: V3): V3 => add(torsoLocalRaw(q), [0, lift, r.sway]);
  const W = (local: V3): V3 => ap(RY, local);
  const torsoW = (q: V3) => W(torsoLocal(q));
  const torsoM = mul(RY, torsoRot);
  const torsoE = b.torso.map((bl) => projectEllipsoid(torsoW(bl.c), torsoM, bl.r));
  const torsoZ = project(torsoW([0, 62, 0])).z;

  // ---------- head ----------
  const lookYaw = clamp(90 - yaw, -80, 80) * r.look;
  const RH = mul(RY, mul(rotY(r.head.yaw + lookYaw), mul(rotZ(r.head.pitch + 6 * r.look), rotX(r.head.roll))));
  const neck = torsoW(b.neckBase);
  const headC = add(neck, ap(RH, b.neckToHead));
  const HW = (p: V3): V3 => add(headC, ap(RH, p));
  const headE = b.head.map((bl: Blob) => projectEllipsoid(HW(bl.c), RH, bl.r));
  const headZ = project(headC).z + 6;

  // ---------- legs ----------
  const legs: { k: string; tube: Tube; z: number; toe: V3; far: boolean }[] = [];
  (['fl', 'fr', 'hl', 'hr'] as const).forEach((k) => {
    const front = k[0] === 'f';
    const side = k[1] === 'l' ? 1 : -1;
    const d = front ? b.front : b.hind;
    const joint = torsoW([d.joint[0], d.joint[1], d.joint[2] * side]);
    const T = r.legs[k];
    const end = W(T.end);
    const toe = W(T.toe);
    const hint = W(front ? [-1, -0.3, 0.12 * side] : [1, 0.1, 0.45 * side]);
    const mid = ik(joint, end, d.l1, d.l2, hint);
    // a leg on the far side of the body reads as slightly shaded
    const far = ap(RY, [0, 0, side])[2] < -0.25;
    legs.push({ k, tube: { pts: [joint, mid, end, toe], w: [d.w[0], d.w[1], d.w[2]] }, z: project(mid).z, toe, far });
  });

  // ---------- tail ----------
  const tailPts: V3[] = [];
  {
    let p = torsoLocal(b.tailBase);
    tailPts.push(W(p));
    const n = b.tail.n;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      const pitch = ((r.tail.pitch + r.tail.curl * Math.pow(f, 1.6)) * Math.PI) / 180;
      const yw = ((r.tail.yaw + r.tail.curlYaw * f) * Math.PI) / 180;
      const dir: V3 = [-Math.cos(pitch) * Math.cos(yw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yw)];
      p = add(p, scale(dir, b.tail.seg));
      if (r.tail.ground) p = [p[0], Math.max(p[1], b.tail.w0 / 2 + 1), p[2]];
      tailPts.push(W(p));
    }
  }
  const tw = (i: number) => b.tail.w0 + ((b.tail.w1 - b.tail.w0) * i) / b.tail.n;
  const tailBase: Tube = { pts: tailPts.slice(0, 3), w: [tw(0), tw(1)] };
  const tailRest: Tube = { pts: tailPts.slice(2), w: tailPts.slice(2).map((_, i) => tw(i + 2)) };
  const tailZ = project(tailPts[Math.floor(tailPts.length * 0.6)]).z;

  // ---------- ears ----------
  const ears = [1, -1].map((s, idx) => {
    const e = r.ears[idx];
    const Z = (v: V3): V3 => [v[0], v[1], v[2] * s];
    let pts: V3[];
    let flap: V3[] | null = null;
    const axisOf = (a: V3, c: V3) => (s > 0 ? sub(c, a) : sub(a, c));
    if (b.ear === 'cat') {
      const b1 = Z([6, 11, 2.5]);
      const b2 = Z([-2, 8, 17]);
      const tip0 = Z([2, 31, 12]);
      const tip = add(b1, rotAxis(sub(tip0, b1), axisOf(b1, b2), e.back));
      pts = [b1, tip, b2];
    } else {
      const b1 = Z([4, 11, 4]);
      const b2 = Z([-3, 8, 18]);
      const m1 = Z([3, 23, 6]);
      const m2 = Z([-3, 21, 17.5]);
      const tip0 = Z([0, 35, 12]);
      const ax = axisOf(b1, b2);
      const back = (v: V3) => add(b1, rotAxis(sub(v, b1), ax, e.back));
      const M1 = back(m1);
      const M2 = back(m2);
      const fold = (v: V3) => add(M1, rotAxis(sub(back(v), M1), axisOf(M1, M2), -118 * e.fold));
      // the upper half folds over at the M1–M2 crease and is drawn as its own flap
      pts = [b1, M1, M2, b2];
      flap = e.fold > 0.05 ? [M1, fold(tip0), M2] : null;
      if (!flap) pts = [b1, M1, tip0, M2, b2].map((v, i) => (i === 2 ? back(v) : i === 1 ? M1 : i === 3 ? M2 : v));
    }
    const w = pts.map(HW);
    const fw = flap ? flap.map(HW) : null;
    const c = w.reduce((a, v) => add(a, v), [0, 0, 0] as V3);
    const z = project(scale(c, 1 / w.length)).z;
    const inner = b.ear === 'cat' ? [w[0], add(scale(w[1], 0.8), scale(w[0], 0.2)), add(scale(w[0], 0.5), scale(w[2], 0.5))] : null;
    return { s, w, fw, z, inner, tint: b.earTint && s > 0 ? b.earTint : undefined };
  });

  // ---------- face ----------
  const upH = ap(RH, [0, 1, 0]);
  const face: ReactNode[] = [];
  const marks: { name: string; p: V3 }[] = [];
  const fwd = viewDir(ap(RH, [1, 0, 0]));
  [1, -1].forEach((s) => {
    const pos = HW([b.eye.at[0], b.eye.at[1], b.eye.at[2] * s]);
    const n = norm(ap(RH, [b.eye.n[0], b.eye.n[1], b.eye.n[2] * s]));
    const facing = viewDir(n)[2];
    if (facing < 0.06) return;
    const t1 = norm(cross(upH, n));
    const t2 = cross(n, t1);
    const m: M3 = [t1[0], t2[0], n[0], t1[1], t2[1], n[1], t1[2], t2[2], n[2]];
    const [rx, ry] = b.eye.r;
    const k = 'eye' + s;
    if (r.eye === 'closed' || r.open < 0.18) {
      const a = add(pos, scale(t1, -rx));
      const c = add(pos, scale(t1, rx));
      const ctl = add(pos, scale(t2, -ry * 1.1));
      face.push(<path key={k} d={`M${pt(a)} Q${pt(ctl)} ${pt(c)}`} className="f-stroke" />);
    } else if (r.eye === 'squint') {
      const a = add(pos, add(scale(t1, -rx), scale(t2, -ry * 0.3)));
      const c = add(pos, add(scale(t1, rx), scale(t2, -ry * 0.3)));
      const ctl = add(pos, scale(t2, ry * 1.0));
      face.push(<path key={k} d={`M${pt(a)} Q${pt(ctl)} ${pt(c)}`} className="f-stroke" />);
    } else {
      const open = r.eye === 'half' ? 0.5 * r.open : r.open;
      const c = r.eye === 'half' ? add(pos, scale(t2, -ry * 0.45)) : pos;
      const e = projectEllipsoid(c, m, [rx, ry * open, 0.3]);
      face.push(<ellipse key={k} cx={e.cx} cy={e.cy} rx={e.rx} ry={Math.max(0.4, e.ry)} transform={`rotate(${e.rot} ${e.cx} ${e.cy})`} className="f-fill" />);
      const hl = project(add(c, add(scale(t1, -rx * 0.3), scale(t2, ry * open * 0.35))));
      face.push(<circle key={k + 'h'} cx={hl.x} cy={hl.y} r={0.9 * hl.s} fill="#fff" />);
      if (r.eye === 'half') {
        const a = add(pos, scale(t1, -rx * 1.25));
        const cc = add(pos, scale(t1, rx * 1.25));
        face.push(<path key={k + 'l'} d={`M${pt(a)} L${pt(cc)}`} className="f-stroke" />);
      }
    }
  });
  const noseW = HW(b.nose.c);
  if (fwd[2] > -0.55) {
    const ne = projectEllipsoid(noseW, RH, b.nose.r);
    face.push(<ellipse key="nose" cx={ne.cx} cy={ne.cy} rx={ne.rx} ry={ne.ry} transform={`rotate(${ne.rot} ${ne.cx} ${ne.cy})`} className="f-fill" />);
    if (b.species === 'dog') {
      const hl = project(HW(add(b.nose.c, [1.5, 2, 0])));
      face.push(<circle key="noseh" cx={hl.x} cy={hl.y} r={1.1 * hl.s} fill="#fff" opacity={0.85} />);
    }
  }
  (b.whiskers ?? []).forEach(([a, c], i) => {
    [1, -1].forEach((s) => {
      const A = HW([a[0], a[1], a[2] * s]);
      const C = HW([c[0], c[1], c[2] * s]);
      face.push(<path key={`wh${i}${s}`} d={`M${pt(A)} L${pt(C)}`} className="f-thin" />);
    });
  });
  marks.push({ name: 'nose', p: noseW });
  const cheekL = HW(b.cheek);
  const cheekR = HW([b.cheek[0], b.cheek[1], -b.cheek[2]]);
  marks.push({ name: 'cheek', p: project(cheekL).z > project(cheekR).z ? cheekL : cheekR });
  const fronts = legs.filter((l) => l.k[0] === 'f').sort((a, c) => project(c.toe).z - project(a.toe).z);
  marks.push({ name: 'paw-near', p: fronts[0].toe }, { name: 'paw-far', p: fronts[1].toe });

  // ---------- assemble, far to near ----------
  const items: Item[] = [];
  const fur = b.fur;

  // floor shadow first
  const sh = projectEllipsoid(W([4, 0, 0]), RY, [60, 0.1, 24]);
  items.push({ z: -1e6, key: 'shadow', el: <ellipse key="shadow" cx={sh.cx} cy={sh.cy} rx={sh.rx} ry={sh.ry} transform={`rotate(${sh.rot} ${sh.cx} ${sh.cy})`} className="floor-shadow" /> });

  // body: torso outline, legs and tail root, then torso fill so everything joins in one silhouette
  const legsSorted = [...legs].sort((a, c) => a.z - c.z);
  // legs clearly in front of the chest (seen head-on) are drawn over the body, the rest join into it
  const inFront = (l: (typeof legs)[number]) => l.k[0] === 'f' && l.z > torsoZ + 14;
  const legsIn = legsSorted.filter((l) => !inFront(l));
  const legsOut = legsSorted.filter(inFront);
  items.push({
    z: torsoZ,
    key: 'body',
    el: (
      <g key="body">
        {torsoE.map((e, i) => (
          <EllInk key={'ti' + i} e={e} />
        ))}
        {legsIn.map((l) => (
          <g key={l.k}>
            {tubeInk(l.tube, l.k)}
            {tubeFur(l.tube, l.k, l.far ? b.shade : fur)}
          </g>
        ))}
        {tubeInk(tailBase, 'tb')}
        {tubeFur(tailBase, 'tb', fur)}
        {torsoE.map((e, i) => (
          <EllFur key={'tf' + i} e={e} fill={fur} />
        ))}
        {legsOut.map((l) => (
          <g key={l.k}>
            {tubeInk({ ...l.tube, pts: l.tube.pts.slice(1), w: l.tube.w.slice(1) }, l.k)}
            {tubeFur({ ...l.tube, pts: l.tube.pts.slice(1), w: l.tube.w.slice(1) }, l.k, fur)}
          </g>
        ))}
      </g>
    ),
  });
  items.push({
    z: tailZ,
    key: 'tail',
    el: (
      <g key="tail">
        {tubeInk(tailRest, 'tr')}
        {tubeFur(tailRest, 'tr', tailZ < torsoZ - 4 ? b.shade : fur)}
      </g>
    ),
  });
  ears.forEach((e, i) => {
    const d = 'M' + e.w.map(pt).join(' L') + ' Z';
    items.push({
      // an ear goes over the head only when it is clearly nearer than the skull (side views)
      z: e.z > headZ + 3 ? headZ + 0.5 : headZ - 0.5,
      key: 'ear' + i,
      el: (
        <g key={'ear' + i}>
          <path d={d} className="fur ear-shape" fill={e.tint ?? (e.z < headZ - 12 ? b.shade : fur)} />
          {e.inner ? <path d={`M${pt(e.inner[0])} Q${pt(e.inner[1])} ${pt(e.inner[2])}`} className="f-thin" /> : null}
          {e.fw ? <path d={'M' + e.fw.map(pt).join(' L') + ' Z'} className="fur ear-shape" fill={e.tint ?? fur} /> : null}
        </g>
      ),
    });
  });
  items.push({
    z: headZ,
    key: 'head',
    el: (
      <g key="head">
        {headE.map((e, i) => (
          <EllInk key={'hi' + i} e={e} />
        ))}
        {headE.map((e, i) => (
          <EllFur key={'hf' + i} e={e} fill={fur} />
        ))}
        {face}
      </g>
    ),
  });

  // ---------- props ----------
  const has = (p: string) => r.props.includes(p as never);
  if (has('pond')) {
    const pc: V3 = [104, 0, 6];
    const pe = projectEllipsoid(W(pc), RY, [46, 0.1, 30]);
    const ang = now * 1.05;
    const fl: V3 = [pc[0] + 26 * Math.cos(ang), 0.5, pc[2] + 15 * Math.sin(ang)];
    const ahead: V3 = [pc[0] + 26 * Math.cos(ang + 0.2), 0.5, pc[2] + 15 * Math.sin(ang + 0.2)];
    const fp = project(W(fl));
    const fa = project(W(ahead));
    const jump = (now % 5) / 5;
    const jy = jump > 0.72 && jump < 0.92 ? Math.sin(((jump - 0.72) / 0.2) * Math.PI) * 26 : 0;
    const jp = project(W([pc[0] - 18 + ((jump - 0.72) / 0.2) * 22, jy, pc[2] - 6]));
    const splash = (r.swat ?? 0) > 0.6 || (jump > 0.9 && jump < 0.97);
    const sp = project(W([pc[0] - 30, 0, pc[2]]));
    marks.push({ name: 'pond', p: W(pc) });
    items.push({
      z: -1e5,
      key: 'pond',
      el: (
        <g key="pond">
          <ellipse cx={pe.cx} cy={pe.cy} rx={pe.rx} ry={pe.ry} transform={`rotate(${pe.rot} ${pe.cx} ${pe.cy})`} className="water3" />
          <Fish2D x={fp.x} y={fp.y} ang={(Math.atan2(fa.y - fp.y, fa.x - fp.x) * 180) / Math.PI} s={0.8} />
          <ellipse cx={pe.cx} cy={pe.cy} rx={pe.rx * 0.55} ry={pe.ry * 0.5} transform={`rotate(${pe.rot} ${pe.cx} ${pe.cy})`} className="ripple3" />
          {splash ? <path d={`M${sp.x - 6} ${sp.y - 2} l-3 -6 M${sp.x} ${sp.y - 3} l0 -8 M${sp.x + 6} ${sp.y - 2} l3 -6`} className="f-thin" /> : null}
        </g>
      ),
    });
    if (jy > 0) items.push({ z: 1e5, key: 'jump', el: <Fish2D key="jump" x={jp.x} y={jp.y} ang={-50 + 100 * ((jump - 0.72) / 0.2)} s={0.8} /> });
  }
  if (has('bowl')) {
    const bc: V3 = [76, 0, 0];
    const base = projectEllipsoid(W(bc), RY, [11, 0.1, 11]);
    const rim = projectEllipsoid(W(add(bc, [0, 9, 0])), RY, [15, 0.1, 15]);
    const water = projectEllipsoid(W(add(bc, [0, 7.5, 0])), RY, [12.5, 0.1, 12.5]);
    const lap = Math.max(0, Math.sin(now * 11));
    items.push({
      z: project(W(add(bc, [10, 0, 0]))).z,
      key: 'bowl',
      el: (
        <g key="bowl">
          <path
            d={`M${rim.cx - rim.rx} ${rim.cy} L${base.cx - base.rx} ${base.cy} A${base.rx} ${base.ry} 0 0 0 ${base.cx + base.rx} ${base.cy} L${rim.cx + rim.rx} ${rim.cy} Z`}
            className="prop-body"
          />
          <ellipse cx={rim.cx} cy={rim.cy} rx={rim.rx} ry={rim.ry} className="prop-body" />
          <ellipse cx={water.cx} cy={water.cy} rx={water.rx} ry={water.ry} className="water3" />
          <ellipse cx={water.cx} cy={water.cy} rx={water.rx * (0.3 + 0.5 * lap)} ry={water.ry * (0.3 + 0.5 * lap)} className="ripple3" />
        </g>
      ),
    });
  }
  if (has('laptop')) {
    const q = (x: number, y: number, z: number) => W([x, y, z]);
    const baseQ = [q(84, 3, -26), q(120, 3, -26), q(120, 3, 26), q(84, 3, 26)];
    const scr = [q(120, 3, -26), q(128, 44, -26), q(128, 44, 26), q(120, 3, 26)];
    const sn = viewDir(norm(cross(sub(scr[1], scr[0]), sub(scr[3], scr[0]))));
    const poly = (ps: V3[]) => 'M' + ps.map(pt).join(' L') + ' Z';
    const glow = Math.sin(now * 2.2) * 0.25 + 0.55;
    items.push({
      z: project(q(102, 0, 0)).z,
      key: 'laptop',
      el: (
        <g key="laptop">
          <path d={poly(scr)} className="prop-body" style={{ fill: sn[2] > 0 ? '#fff' : '#eef3fa' }} />
          <path d={poly(baseQ)} className="prop-body" />
          <path d={`M${pt(q(90, 3.2, -16))} L${pt(q(112, 3.2, -16))} M${pt(q(90, 3.2, 0))} L${pt(q(112, 3.2, 0))} M${pt(q(90, 3.2, 16))} L${pt(q(112, 3.2, 16))}`} className="f-thin" opacity={0.5} />
          <path d={`M${pt(q(114, 24, -8))} L${pt(q(100, 26, -10))} M${pt(q(114, 32, 8))} L${pt(q(100, 36, 10))}`} className="f-thin" opacity={glow} />
        </g>
      ),
    });
  }
  if (has('note')) {
    const nx = b.nose.c[0] - 2;
    let p00 = HW([nx, -10, -10]);
    let p10 = HW([nx, -10, 10]);
    let p01 = HW([nx + 1, -24, -10]);
    let p11 = HW([nx + 1, -24, 10]);
    if (project(p10).x < project(p00).x) {
      [p00, p10] = [p10, p00];
      [p01, p11] = [p11, p01];
    }
    const a = project(p00);
    const c = project(p10);
    const d = project(p01);
    const m = `matrix(${(c.x - a.x) / 36} ${(c.y - a.y) / 36} ${(d.x - a.x) / 25} ${(d.y - a.y) / 25} ${a.x} ${a.y})`;
    items.push({
      z: headZ + 1,
      key: 'note',
      el: (
        <g key="note">
          <path d={`M${pt(p00)} L${pt(p10)} L${pt(p11)} L${pt(p01)} Z`} className="prop-body" />
          <text transform={m} x={18} y={17} textAnchor="middle" className="note-text3">
            {signText}
          </text>
        </g>
      ),
    });
  }
  const top = project(HW([0, 30, 0]));
  if (has('zzz'))
    items.push({
      z: 1e5,
      key: 'zzz',
      el: (
        <g key="zzz" className="zzz">
          {[0, 1, 2].map((i) => (
            <text key={i} x={top.x + 18 + i * 13} y={top.y - 4 - i * 14} className={`z z${i}`} style={{ fontSize: 13 + i * 4 }}>
              z
            </text>
          ))}
        </g>
      ),
    });
  if (has('dots'))
    items.push({ z: 1e5, key: 'dots', el: <text key="dots" x={top.x + 20} y={top.y} className="dots-text">…</text> });

  items.sort((a, c) => a.z - c.z);

  return (
    <svg
      ref={svgRef}
      className={`pet pet3d pet-${spec.species} pose-${pose}`}
      viewBox={`${VIEWBOX.x} ${VIEWBOX.y} ${VIEWBOX.w} ${VIEWBOX.h}`}
      role="img"
      aria-label={spec.label}
    >
      <g transform="translate(130 216) scale(1.22)">
        <g key={appear} className={appear ? 'appear' : undefined}>
          {items.map((it) => it.el)}
        </g>
        {marks.map((m) => {
          const p = project(m.p);
          return <circle key={m.name} className="mk" data-mk={m.name} cx={p.x} cy={p.y} r={0.5} />;
        })}
      </g>
    </svg>
  );
}
