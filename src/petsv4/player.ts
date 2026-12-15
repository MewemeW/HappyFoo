import type { Offsets } from './attention';
/**
 * HappyFoo's own skeleton player: plays the pets' skeletal animations (built as Spine 4.2 JSON,
 * then packed by `.claude/skills/spine-pet-animation/scripts/to_app.py` into public/skel/*.json)
 * with WebGL. No Spine runtime is shipped (its licence does not fit an MIT app).
 *
 * Supports what the pet rigs use: bones with normal inheritance (rotate / translate / scale /
 * shear), region and weighted-mesh attachments, clipping polygons (stencil), and slot colours.
 * Timelines are pre-sampled at a fixed fps, so playing is a lookup plus a lerp.
 * The drawings' blue ink is recoloured in the shader to the chosen line colour; anything that is
 * not on the paper-white ↔ blue-ink line (water, fish) keeps its own colour.
 */

type Ch = number | number[];

export interface SkelDoc {
  v: 1;
  fps: number;
  id: string;
  /** where the skeleton sits on the app's drawing of the same pose (src/petsv3/art.ts) */
  art: { frame: string; perSpine: number; axis: number; ground: number };
  bones: { n: string; p: number; x: number; y: number; r?: number; sx?: number; sy?: number; hx?: number; hy?: number }[];
  slots: { n: string; b: number; a: string | null; c?: number[] }[];
  atts: Record<string, Att>;
  anims: Record<string, { n: number; dur: number; bones: Record<string, Partial<Record<'r' | 'x' | 'y' | 'sx' | 'sy', Ch>>>; slots: Record<string, number[]> }>;
}

type Att =
  | { t: 'region'; x: number; y: number; r: number; sx: number; sy: number; w: number; h: number; uv: [number, number, number, number] }
  | { t: 'mesh'; uv: number[]; tri: number[]; v: number[]; wt: boolean }
  | { t: 'clip'; end: number; v: number[] };

/** World transform of a bone: x' = a·x + b·y + wx, y' = c·x + d·y + wy (Spine units, Y up). */
export interface Bone {
  a: number;
  b: number;
  c: number;
  d: number;
  wx: number;
  wy: number;
}

export interface Skel {
  doc: SkelDoc;
  img: HTMLImageElement;
}

const cache = new Map<string, Promise<Skel>>();

/** Load a skeleton and its texture from public/skel (cached). */
export function loadSkel(id: string): Promise<Skel> {
  let p = cache.get(id);
  if (!p) {
    const base = `${import.meta.env.BASE_URL}skel/${id}`;
    p = Promise.all([
      fetch(`${base}.json`).then((r) => {
        if (!r.ok) throw new Error(`skeleton ${id}: ${r.status}`);
        return r.json() as Promise<SkelDoc>;
      }),
      new Promise<HTMLImageElement>((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => rej(new Error(`skeleton ${id}: texture`));
        img.src = `${base}.png`;
      }),
    ]).then(([doc, img]) => ({ doc, img }));
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return p;
}

export function animLength(doc: SkelDoc, anim: string): number {
  return doc.anims[anim]?.dur ?? 0;
}

const DEG = Math.PI / 180;

function chAt(ch: Ch | undefined, i: number, j: number, u: number, dflt: number): number {
  if (ch === undefined) return dflt;
  if (typeof ch === 'number') return ch;
  return ch[i] + (ch[j] - ch[i]) * u;
}

export interface Posed {
  bones: Bone[];
  colors: number[][];
}

/**
 * Pose the skeleton `t` seconds into `anim`. `loop` wraps the time; otherwise it holds the last
 * frame. Unknown animations give the setup pose.
 */
export function poseAt(doc: SkelDoc, anim: string, t: number, loop = true, offsets?: Offsets): Posed {
  const A = doc.anims[anim];
  let i = 0;
  let j = 0;
  let u = 0;
  if (A) {
    const span = (A.n - 1) / doc.fps;
    const tt = loop && span > 0 ? ((t % span) + span) % span : Math.max(0, Math.min(t, span));
    const f = tt * doc.fps;
    i = Math.min(A.n - 1, Math.floor(f));
    j = Math.min(A.n - 1, i + 1);
    u = f - i;
    if (loop && i === A.n - 1) j = 0;
  }
  const bones: Bone[] = [];
  doc.bones.forEach((b, k) => {
    const c = A?.bones[k];
    const delta = offsets?.[b.n];
    const r = (delta?.r ?? 0) + (b.r ?? 0) + chAt(c?.r, i, j, u, 0);
    const x = (delta?.x ?? 0) + b.x + chAt(c?.x, i, j, u, 0);
    const y = (delta?.y ?? 0) + b.y + chAt(c?.y, i, j, u, 0);
    const sx = (b.sx ?? 1) * chAt(c?.sx, i, j, u, 1);
    const sy = (delta?.sy ?? 1) * (b.sy ?? 1) * chAt(c?.sy, i, j, u, 1);
    const rx = (r + (b.hx ?? 0)) * DEG;
    const ry = (r + 90 + (b.hy ?? 0)) * DEG;
    const la = Math.cos(rx) * sx;
    const lb = Math.cos(ry) * sy;
    const lc = Math.sin(rx) * sx;
    const ld = Math.sin(ry) * sy;
    if (b.p < 0) {
      bones.push({ a: la, b: lb, c: lc, d: ld, wx: x, wy: y });
    } else {
      const p = bones[b.p];
      bones.push({
        a: p.a * la + p.b * lc,
        b: p.a * lb + p.b * ld,
        c: p.c * la + p.d * lc,
        d: p.c * lb + p.d * ld,
        wx: p.a * x + p.b * y + p.wx,
        wy: p.c * x + p.d * y + p.wy,
      });
    }
  });
  const colors = doc.slots.map((s, k) => {
    const c = A?.slots[k];
    if (!c) return s.c ?? [1, 1, 1, 1];
    if (c.length === 4) return c;
    const o = i * 4;
    const q = j * 4;
    return [0, 1, 2, 3].map((n) => c[o + n] + (c[q + n] - c[o + n]) * u);
  });
  return { bones, colors };
}

/** Find a bone by name (−1 when missing). */
export function boneIndex(doc: SkelDoc, name: string): number {
  return doc.bones.findIndex((b) => b.n === name);
}

// ---------------------------------------------------------------------------------------------
// WebGL

const VS = `
attribute vec2 aPos; attribute vec2 aUV; attribute vec4 aCol;
uniform mat3 uM; varying vec2 vUV; varying vec4 vCol;
void main() { vec3 p = uM * vec3(aPos, 1.0); gl_Position = vec4(p.xy, 0.0, 1.0); vUV = aUV; vCol = aCol; }`;

const FS = `
precision mediump float;
uniform sampler2D uTex; uniform vec3 uInk; uniform float uRecolor; uniform float uSolid;
varying vec2 vUV; varying vec4 vCol;
const vec3 FUR = vec3(1.0, 0.992, 0.973);
const vec3 BLUE = vec3(0.180, 0.420, 0.820);
void main() {
  if (uSolid > 0.5) { gl_FragColor = vec4(1.0); return; }
  vec4 t = texture2D(uTex, vUV);
  if (t.a < 0.002) discard;
  vec3 c = t.rgb / t.a;
  vec3 d = BLUE - FUR;
  float k = clamp(dot(c - FUR, d) / dot(d, d), 0.0, 1.0);
  float off = length(c - (FUR + k * d));
  vec3 re = mix(FUR, uInk, k);
  c = mix(c, re, uRecolor * (1.0 - smoothstep(0.02, 0.05, off)));
  float a = t.a * vCol.a;
  gl_FragColor = vec4(c * vCol.rgb * a, a);
}`;

/** One thing to draw: a skeleton posed at a time, faded by `alpha`, placed by `m`. */
export interface DrawItem {
  skel: Skel;
  posed: Posed;
  alpha: number;
  /** Spine units → canvas pixels (Y down): [a, b, c, d, e, f] as in x' = a·x + c·y + e, y' = b·x + d·y + f */
  m: [number, number, number, number, number, number];
}

export class SkelRenderer {
  private gl: WebGLRenderingContext;
  private prog: WebGLProgram;
  private vbuf: WebGLBuffer;
  private ibuf: WebGLBuffer;
  private tex = new Map<HTMLImageElement, WebGLTexture>();
  private loc: { pos: number; uv: number; col: number; m: WebGLUniformLocation; ink: WebGLUniformLocation; rec: WebGLUniformLocation; solid: WebGLUniformLocation };
  private verts = new Float32Array(8 * 4096);
  private nv = 0;
  private idx = new Uint16Array(3 * 8192);
  private ni = 0;
  private curTex: WebGLTexture | null = null;
  ok = true;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, stencil: true });
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    this.prog = p;
    this.loc = {
      pos: gl.getAttribLocation(p, 'aPos'),
      uv: gl.getAttribLocation(p, 'aUV'),
      col: gl.getAttribLocation(p, 'aCol'),
      m: gl.getUniformLocation(p, 'uM')!,
      ink: gl.getUniformLocation(p, 'uInk')!,
      rec: gl.getUniformLocation(p, 'uRecolor')!,
      solid: gl.getUniformLocation(p, 'uSolid')!,
    };
    this.vbuf = gl.createBuffer()!;
    this.ibuf = gl.createBuffer()!;
  }

  private texture(img: HTMLImageElement): WebGLTexture {
    let t = this.tex.get(img);
    if (!t) {
      const gl = this.gl;
      t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.tex.set(img, t);
    }
    return t;
  }

  private flush() {
    if (!this.ni) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.verts.subarray(0, this.nv * 8), gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.idx.subarray(0, this.ni), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(this.loc.pos, 2, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(this.loc.uv, 2, gl.FLOAT, false, 32, 8);
    gl.vertexAttribPointer(this.loc.col, 4, gl.FLOAT, false, 32, 16);
    gl.drawElements(gl.TRIANGLES, this.ni, gl.UNSIGNED_SHORT, 0);
    this.nv = 0;
    this.ni = 0;
  }

  /** Room for `v` more vertices and `i` more indices (flushes, grows as needed). */
  private reserve(v: number, i: number) {
    if (this.nv + v > 65535) this.flush();
    if ((this.nv + v) * 8 > this.verts.length) {
      const n = new Float32Array(Math.max(this.verts.length * 2, (this.nv + v) * 8));
      n.set(this.verts);
      this.verts = n;
    }
    if (this.ni + i > this.idx.length) {
      const n = new Uint16Array(Math.max(this.idx.length * 2, this.ni + i));
      n.set(this.idx);
      this.idx = n;
    }
  }

  private push(x: number, y: number, u: number, v: number, c: number[]) {
    const o = this.nv * 8;
    const V = this.verts;
    V[o] = x;
    V[o + 1] = y;
    V[o + 2] = u;
    V[o + 3] = v;
    V[o + 4] = c[0];
    V[o + 5] = c[1];
    V[o + 6] = c[2];
    V[o + 7] = c[3];
    return this.nv++;
  }

  /** Clear and draw. `ink` is the line colour (0–1 RGB). */
  draw(items: DrawItem[], ink: [number, number, number], recolor = true) {
    const gl = this.gl;
    const W = this.canvas.width;
    const H = this.canvas.height;
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.enableVertexAttribArray(this.loc.pos);
    gl.enableVertexAttribArray(this.loc.uv);
    gl.enableVertexAttribArray(this.loc.col);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform3f(this.loc.ink, ink[0], ink[1], ink[2]);
    gl.uniform1f(this.loc.rec, recolor ? 1 : 0);
    gl.uniform1f(this.loc.solid, 0);
    gl.activeTexture(gl.TEXTURE0);

    for (const it of items) {
      if (it.alpha <= 0.001) continue;
      const [a, b, c, d, e, f] = it.m;
      // pixels → clip space, Y up
      gl.uniformMatrix3fv(this.loc.m, false, [
        (2 * a) / W, (-2 * b) / H, 0,
        (2 * c) / W, (-2 * d) / H, 0,
        (2 * e) / W - 1, 1 - (2 * f) / H, 1,
      ]);
      const t = this.texture(it.skel.img);
      if (t !== this.curTex) {
        this.flush();
        gl.bindTexture(gl.TEXTURE_2D, t);
        this.curTex = t;
      }
      this.drawSkel(it);
      this.flush();
    }
    gl.disable(gl.STENCIL_TEST);
    this.curTex = null;
  }

  private drawSkel(it: DrawItem) {
    const gl = this.gl;
    const { doc } = it.skel;
    const { bones, colors } = it.posed;
    let clipEnd = -1;
    doc.slots.forEach((s, si) => {
      const att = s.a ? doc.atts[`${s.n}/${s.a}`] : undefined;
      const sc = colors[si];
      const col = [sc[0], sc[1], sc[2], sc[3] * it.alpha];
      const B = bones[s.b];
      if (att && (att.t === 'clip' || col[3] > 0.001)) {
        if (att.t === 'clip') {
          this.flush();
          // even-odd fill of the polygon into the stencil: works for concave outlines
          const n = att.v.length / 2;
          this.reserve(n, (n - 2) * 3);
          const base = this.nv;
          for (let k = 0; k < n; k++) {
            const x = att.v[2 * k];
            const y = att.v[2 * k + 1];
            this.push(B.a * x + B.b * y + B.wx, B.c * x + B.d * y + B.wy, 0, 0, col);
          }
          for (let k = 1; k < n - 1; k++) {
            this.idx[this.ni++] = base;
            this.idx[this.ni++] = base + k;
            this.idx[this.ni++] = base + k + 1;
          }
          gl.enable(gl.STENCIL_TEST);
          gl.clear(gl.STENCIL_BUFFER_BIT);
          gl.colorMask(false, false, false, false);
          gl.stencilFunc(gl.ALWAYS, 0, 1);
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
          gl.uniform1f(this.loc.solid, 1);
          this.flush();
          gl.uniform1f(this.loc.solid, 0);
          gl.colorMask(true, true, true, true);
          gl.stencilFunc(gl.EQUAL, 1, 1);
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
          clipEnd = att.end;
        } else if (att.t === 'region') {
          this.reserve(4, 6);
          const cr = Math.cos(att.r * DEG);
          const sr = Math.sin(att.r * DEG);
          const hw = (att.w / 2) * att.sx;
          const hh = (att.h / 2) * att.sy;
          const [u0, v0, u1, v1] = att.uv;
          const corner = (lx: number, ly: number, u: number, v: number) => {
            const x = lx * cr - ly * sr + att.x;
            const y = lx * sr + ly * cr + att.y;
            return this.push(B.a * x + B.b * y + B.wx, B.c * x + B.d * y + B.wy, u, v, col);
          };
          const q0 = corner(-hw, -hh, u0, v1);
          const q1 = corner(-hw, hh, u0, v0);
          const q2 = corner(hw, hh, u1, v0);
          const q3 = corner(hw, -hh, u1, v1);
          this.idx.set([q0, q1, q2, q0, q2, q3], this.ni);
          this.ni += 6;
        } else {
          const nvert = att.uv.length / 2;
          this.reserve(nvert, att.tri.length);
          const base = this.nv;
          const V = att.v;
          if (att.wt) {
            let p = 0;
            for (let k = 0; k < nvert; k++) {
              const n = V[p++];
              let x = 0;
              let y = 0;
              for (let q = 0; q < n; q++) {
                const bb = bones[V[p]];
                const vx = V[p + 1];
                const vy = V[p + 2];
                const w = V[p + 3];
                x += (bb.a * vx + bb.b * vy + bb.wx) * w;
                y += (bb.c * vx + bb.d * vy + bb.wy) * w;
                p += 4;
              }
              this.push(x, y, att.uv[2 * k], att.uv[2 * k + 1], col);
            }
          } else {
            for (let k = 0; k < nvert; k++) {
              const vx = V[2 * k];
              const vy = V[2 * k + 1];
              this.push(B.a * vx + B.b * vy + B.wx, B.c * vx + B.d * vy + B.wy, att.uv[2 * k], att.uv[2 * k + 1], col);
            }
          }
          for (const t of att.tri) this.idx[this.ni++] = base + t;
        }
      }
      if (si === clipEnd) {
        this.flush();
        gl.disable(gl.STENCIL_TEST);
        clipEnd = -1;
      }
    });
  }

  dispose() {
    const gl = this.gl;
    this.tex.forEach((t) => gl.deleteTexture(t));
    gl.deleteBuffer(this.vbuf);
    gl.deleteBuffer(this.ibuf);
    gl.deleteProgram(this.prog);
  }
}

/** '#2e6bd1' / 'rgb(46, 107, 209)' → [0–1, 0–1, 0–1] */
export function parseColor(s: string): [number, number, number] {
  s = s.trim();
  const m = s.match(/^#([0-9a-f]{6})$/i);
  if (m) {
    const n = parseInt(m[1], 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const r = s.match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/);
  if (r) return [+r[1] / 255, +r[2] / 255, +r[3] / 255];
  return [0.18, 0.42, 0.82];
}
