import { Box, Toy } from './Toy';
import { Stroke, zone } from '../engine/touch';
import type { Target } from '../petsv4/attention';
import { isEn } from '../i18n';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import type { Brain, Action } from '../engine/brain';
import type { PetSpec, Pose } from '../pets/types';
import { PetView, VIEWBOX } from '../pets/PetView';
import { Pet3D } from '../pets3d/Pet3D';
import { GREET_SECONDS, PetArt } from '../petsv3/PetArt';
import { FestivalFX } from '../fx/FestivalFX';
import type { FxScope } from '../engine/store';

export const PET_W = 340;
export const PET_H = (PET_W * VIEWBOX.h) / VIEWBOX.w;

export type GlassKind = 'smudge' | 'paw' | 'fog';
export interface GlassItem {
  id: number;
  kind: GlassKind;
  x: number;
  y: number;
  rot?: number;
  size?: number;
}

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

/** Boot tokens already played, shared across remounts so switching pets doesn't replay the walk-in. */
let seenBoot = 0;

function Paw({ right, treat }: { right: boolean; treat?: 'cat' | 'dog' }) {
  return (
    <svg width="32" height="28" viewBox="0 0 36 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <g transform={right ? 'translate(36 0) scale(-1 1)' : undefined}>
        {treat === 'cat' ? <>
          <path d="M3 17Q14 4 26 15L33 10L32 24L26 19Q13 29 3 17Z" />
          <path d="M14 11Q20 16 14 23M21 13L19 17L21 21" /><circle cx="10" cy="16" r="1" fill="currentColor" />
        </> : treat === 'dog' ? <>
          <path d="M9 13C1 14 1 4 8 5Q12 0 15 8L25 18C33 16 35 26 28 26Q22 32 20 24Z" />
          <path d="M13 13L14 14M18 18L19 19M18 14L19 15" />
        </> : <>
          <ellipse cx="6" cy="15" rx="3" ry="4" transform="rotate(-24 6 15)" />
          <ellipse cx="14" cy="8" rx="3.4" ry="4.6" /><ellipse cx="23" cy="9" rx="3.4" ry="4.6" />
          <ellipse cx="30" cy="16" rx="3" ry="4" transform="rotate(24 30 16)" />
          <path d="M9 22Q18 6 27 23C30 31 21 27 18 27C14 27 5 31 9 22Z" fill="currentColor" fillOpacity=".12" />
        </>}
      </g>
    </svg>
  );
}

function Bubble({ action, onRespond, species, pos, dressed }: {
  pos: { x: number; y: number };
  action: Action;
  onRespond: (id: string) => void;
  species: PetSpec['species'];
  dressed: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const wrap = el?.parentElement;
    if (!el || !wrap) return;
    const fit = () => {
      // Use the current drawing (also the WebGL hit target), ignoring the outgoing
      // frame during a dissolve. Do not chase every bob of the animated head.
      const frames = wrap.querySelectorAll<SVGGElement>('[data-frame]');
      const frame = frames[frames.length - 1];
      const bounds = frame?.getBoundingClientRect();
      const origin = wrap.getBoundingClientRect();
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      const center = origin.left + PET_W / 2;
      const top = bounds?.height ? bounds.top : origin.top + PET_H * .26;
      const bottom = bounds?.height ? bounds.bottom : origin.top + PET_H * .94;
      const gap = dressed ? 39 : 19;
      const above = top - gap - height;
      const below = bottom + 17;
      const flip = above < 34 && below + height <= window.innerHeight - 10;
      const left = Math.max(12, Math.min(center - width / 2, window.innerWidth - width - 12));
      const y = flip ? below : Math.max(34, above);
      el.style.left = (left - origin.left) + 'px';
      el.style.top = (y - origin.top) + 'px';
      el.style.setProperty('--tip-x', Math.max(17, Math.min(width - 17, center - left)) + 'px');
      el.classList.toggle('below', flip);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    // Once the skeleton loads, the hit drawing can change from side to front.
    const changes = new MutationObserver(fit);
    const drawings = wrap.querySelector('.pet-hit svg.petv3');
    if (drawings) changes.observe(drawings, { childList: true, subtree: true });
    window.addEventListener('resize', fit);
    return () => {
      changes.disconnect();
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [pos, action, dressed]);
  if (!action.lines?.length) return null;
  const visit = action.visit;
  const buttons = visit?.choices ?? action.buttons;
  return (
    <div ref={ref} className={`bubble${visit ? ' visit' : ''}`} role="status">
      {action.lines.map((l, i) => <p key={i}>{l}</p>)}
      {visit?.game && visit.game !== 'hunt' && <Toy feather={visit.game === 'feather'} onCatch={() => onRespond('catch')} />}
      {visit?.reveal && (
        <div className="paw-result">
          {['left', 'right'].map(side => (
            <span key={side} className={side === visit.treat ? 'found' : ''}>
              <Paw right={side === 'right'} treat={side === visit.treat ? species : undefined} />
            </span>
          ))}
          <span>{isEn() ? (visit.treat === 'left' ? 'Left paw' : 'Right paw') : (visit.treat === 'left' ? '在左爪' : '在右爪')}</span>
        </div>
      )}
      {buttons && (
        <div className={`bubble-btns ${visit?.game === 'hunt' ? 'boxes' : ''}`}>
          {buttons.map(b => (
            <button key={b.id} type="button" className="btn" onClick={() => onRespond(b.id)}>
              {b.id.startsWith('box') && <Box hint={b.id === 'box' + visit?.hiding} />}
              {visit?.treat && !visit.reveal && <Paw right={b.id === 'right'} />}
              {b.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** v3 = the approved line drawings (default); 3d and flat are the earlier versions, kept as fallbacks. */
export type ArtStyle = 'v3' | '3d' | 'flat';

interface Props {
  art: ArtStyle;
  brain: Brain;
  spec: PetSpec;
  deskRef: RefObject<HTMLDivElement>;
  addGlass: (items: Omit<GlassItem, 'id'>[]) => void;
  /** right-click on the pet: open the menu at this screen point */
  onMenu?: (x: number, y: number) => void;
  /** festival effect: full screen (drawn by the desk), only around the pet (drawn here), or off */
  fxScope?: FxScope;
  ink?: string;
  /** double-clicking the pet hides it (a setting, off by default) */
  dblHide?: boolean;
  /** room kept free at the right of the screen (the time machine in the prototype) */
  rightGap?: number;
}

/** Places the pet on the fake desktop: dragging, clicking, bubbles and the boot walk-in. */
export function PetStage({ art, brain, spec, deskRef, addGlass, onMenu, fxScope = 'full', ink = '#2E6BD1', dblHide = false, rightGap = 420 }: Props) {
  const st = useSyncExternalStore(brain.subscribe, brain.getSnapshot);
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [override, setOverride] = useState<Pose | null>(null);
  const [drawToken, setDrawToken] = useState(0);
  const [shy, setShy] = useState(false);
  const [facing, setFacing] = useState<'right' | 'left'>('right');
  const [heading, setHeading] = useState<number | undefined>(undefined);
  const [toward, setToward] = useState(false);
  const inBoot = useRef(false);
  const clickTimer = useRef<number>();
  const holdTimer = useRef<number>();
  const [stroke] = useState(() => new Stroke());
  const runId = useRef(0);
  const drag = useRef<{ sx: number; sy: number; px: number; py: number; moved: boolean; held: boolean; pointer: number } | null>(null);
  const target = useRef<Target>();
  const poseRef = useRef<Pose>('idle');

  const pose: Pose = override ?? st.pose;
  poseRef.current = pose;

  // Default spot: bottom-right (left of the time-machine panel). Re-clamp whenever the desk resizes.
  // On a reload the parent desk ref is attached after child layout effects.
  useEffect(() => {
    const d = deskRef.current;
    if (!d) return;
    const fit = () => {
      const w = d.clientWidth;
      const h = d.clientHeight;
      if (w < 50 || h < 50) return;
      setPos((p) => {
        const def = { x: Math.max(16, w - PET_W - rightGap), y: h - PET_H - 18 };
        if (!p) return def;
        const x = Math.min(Math.max(p.x, -PET_W * 0.3), w - PET_W * 0.7);
        const y = Math.min(Math.max(p.y, 0), h - PET_H * 0.8);
        return x === p.x && y === p.y ? p : { x, y };
      });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(d);
    return () => ro.disconnect();
  }, [deskRef, rightGap]);

  // Desktop pixel position of a marker drawn inside the pet (nose, cheek, paw tips).
  const mark = (name: string) => {
    const m = svgRef.current?.querySelector(`[data-mk="${name}"]`);
    const d = deskRef.current;
    if (!m || !d) return { x: 0, y: 0 };
    const a = m.getBoundingClientRect();
    const r = d.getBoundingClientRect();
    return { x: a.left + a.width / 2 - r.left, y: a.top + a.height / 2 - r.top };
  };

  async function runBoot() {
    const el = wrapRef.current;
    const d = deskRef.current;
    if (!el || !d || !pos) return;
    const id = ++runId.current;
    const alive = () => runId.current === id;
    brain.setBusy(true);
    el.getAnimations().forEach((a) => a.cancel());

    const W = el.offsetWidth;
    const H = el.offsetHeight;
    const restCx = pos.x + W / 2;
    const restBy = pos.y + H;
    type Spot = { x: number; y: number; s: number };
    const tf = (p: Spot) => `translate(${p.x - restCx}px, ${p.y - restBy}px) scale(${p.s})`;
    const far: Spot = { x: d.clientWidth * 0.3, y: d.clientHeight * 0.52, s: 0.3 };
    const near: Spot = { x: d.clientWidth * 0.44, y: d.clientHeight * 0.99, s: 1.3 };
    const rest: Spot = { x: restCx, y: restBy, s: 1 };
    // v3: a short walk-in from its own spot — it fades in a little way behind where it sits
    // (smaller and higher up, i.e. further away) and walks straight at you into its place
    const v3 = art === 'v3';
    if (v3) Object.assign(far, { x: restCx, y: restBy - H * 0.32, s: 0.62 });
    if (v3) Object.assign(near, rest);

    // Walk at a steady pace through space: perspective makes it grow smoothly faster as it nears.
    const walk = (a: Spot, b: Spot, ms: number) => {
      setFacing(b.x >= a.x ? 'right' : 'left');
      // v3: growing nearer means coming straight at you (front view)
      setToward(b.s > a.s * 1.05);
      // 3D: face the way it really travels — towards you as it grows, away as it shrinks
      const dxw = (b.x - a.x) / ((a.s + b.s) / 2);
      const dzw = -(1 / b.s - 1 / a.s) * 260;
      setHeading((Math.atan2(dzw, dxw) * 180) / Math.PI);
      const frames: Keyframe[] = [];
      const N = 24;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const s = 1 / (1 / a.s + (1 / b.s - 1 / a.s) * t);
        const u = a.s === b.s ? t : (s - a.s) / (b.s - a.s);
        frames.push({ transform: tf({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, s }) });
      }
      return el.animate(frames, { duration: ms, easing: 'linear', fill: 'forwards' }).finished.catch(() => {});
    };

    if (art === '3d') {
      far.x = d.clientWidth * 0.36;
      far.s = 0.32;
      near.x = d.clientWidth * 0.45;
      near.s = 1.45;
    }
    el.animate([{ transform: tf(far) }, { transform: tf(far) }], { duration: 1, fill: 'forwards' });
    inBoot.current = true;
    setFacing('right');
    setHeading(art === '3d' ? 70 : undefined);
    // v3: it appears far away already facing you, sitting in the front view
    setToward(art === 'v3');
    setOverride('idle');
    setDrawToken((t) => t + 1);
    await sleep(v3 ? 1000 : 1700);
    if (!alive()) return;

    setOverride('walk');
    // v3 stays under 3 s of walking: about 2.5 strides for the cat, 4 for the dog
    await walk(far, near, v3 ? (spec.species === 'cat' ? 2300 : 2100) : art === '3d' ? 4200 : 3600);
    if (!alive()) return;

    setOverride('greet');
    setToward(false);
    setHeading(90);
    if (art === 'v3') {
      // turns to face you and greets the way a real cat or dog would — nothing left on the screen
      setFacing('right');
      await sleep(GREET_SECONDS[spec.species] * 1000);
    } else if (art === '3d' && spec.species === 'cat') {
      // sits facing you, slow blink, then rubs a cheek on the glass
      await sleep(1900);
      if (!alive()) return;
      const c = mark('cheek');
      addGlass([{ kind: 'smudge', x: c.x, y: c.y, rot: -14, size: 150 }]);
      await sleep(1300);
    } else if (art === '3d') {
      // up on its hind legs, front paws on the glass, a puff of breath, then a full turn
      await sleep(450);
      if (!alive()) return;
      const a = mark('paw-near');
      const b = mark('paw-far');
      addGlass([
        { kind: 'paw', x: a.x, y: a.y, rot: 10, size: 58 },
        { kind: 'paw', x: b.x, y: b.y, rot: -10, size: 58 },
      ]);
      await sleep(600);
      if (!alive()) return;
      const n = mark('nose');
      addGlass([{ kind: 'fog', x: n.x, y: n.y + 6, size: 120 }]);
      await sleep(1000);
      if (!alive()) return;
      setOverride('spin');
      await sleep(1250);
    } else if (spec.species === 'cat') {
      // Slow blink first, then rub a cheek on the glass.
      await sleep(1500);
      if (!alive()) return;
      const c = mark('cheek');
      addGlass([{ kind: 'smudge', x: c.x, y: c.y, rot: -14, size: 140 }]);
      await sleep(1500);
    } else {
      // Paws on the glass, a puff of breath, then a happy turn on the spot.
      await sleep(380);
      if (!alive()) return;
      const a = mark('paw-near');
      const b = mark('paw-far');
      addGlass([
        { kind: 'paw', x: a.x, y: a.y, rot: 12, size: 54 },
        { kind: 'paw', x: b.x, y: b.y, rot: -8, size: 50 },
      ]);
      await sleep(520);
      if (!alive()) return;
      const n = mark('nose');
      addGlass([{ kind: 'fog', x: n.x + 6, y: n.y + 4, size: 110 }]);
      await sleep(1100);
      if (!alive()) return;
      setOverride('spin');
      await sleep(1150);
    }
    if (!alive()) return;

    // v3 already greets you from its own spot: nothing to walk back
    if (!v3) {
      setOverride('walk');
      const dist = Math.hypot(rest.x - near.x, rest.y - near.y);
      await walk(near, rest, Math.min(3200, Math.max(1200, dist * 4.5)));
      if (!alive()) return;
    }
    el.getAnimations().forEach((a) => a.cancel());
    setFacing('right');
    // v3: it stays sitting facing you in its place, until it does something else
    setToward(art === 'v3');
    setHeading(undefined);
    setOverride(null);
    inBoot.current = false;
    brain.setBusy(false);
  }

  // The front-facing sit after the walk-in lasts until the pet moves on to another pose.
  useEffect(() => {
    if (!inBoot.current && pose !== 'idle') setToward(false);
  }, [pose]);

  useEffect(() => {
    if (!pos) return;
    if (st.bootToken === seenBoot) {
      // Same boot already played (e.g. the user switched pets): just sketch the new pet in place.
      setDrawToken((t) => t + 1);
      return;
    }
    seenBoot = st.bootToken;
    if (!st.hidden) void runBoot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.bootToken, pos !== null]);

  // One-key hide interrupts everything instantly.
  useEffect(() => {
    if (!st.hidden) return;
    runId.current++;
    inBoot.current = false;
    wrapRef.current?.getAnimations().forEach((a) => a.cancel());
    setOverride(null);
    setFacing('right');
    setToward(false);
    setHeading(undefined);
    brain.setBusy(false);
  }, [st.hidden, brain]);

  const cancelGesture = () => {
    window.clearTimeout(holdTimer.current);
    window.clearTimeout(clickTimer.current);
    clickTimer.current = undefined;
    drag.current = null;
  };
  useEffect(() => {
    window.addEventListener('blur', cancelGesture);
    return () => {
      window.removeEventListener('blur', cancelGesture);
      cancelGesture();
    };
  }, [st.hidden]);

  useEffect(() => {
    const track = (x: number, y: number) => {
      if (poseRef.current !== 'idle' || drag.current || inBoot.current) return;
      const rect = wrapRef.current?.getBoundingClientRect();
      if (!rect?.width) return;
      const dx = x - rect.left - rect.width * .5;
      const dy = rect.top + rect.height * .48 - y;
      const dist = Math.hypot(dx, dy);
      const part = stroke.move(zone(spec.species === 'cat', dx, rect.bottom - 15 - y), x, performance.now());
      if (part) brain.stroke(part);
      if (dist > 185) { target.current = undefined; return; }
      const scale = Math.max(54, dist);
      if (target.current && target.current.x === dx / scale && target.current.y === dy / scale) return;
      target.current = { x: dx / scale, y: dy / scale, at: performance.now() / 1000 };
    };
    const mouse = (e: MouseEvent) => track(e.clientX, e.clientY);
    const desktop = (e: Event) => {
      const { x, y } = (e as CustomEvent<{ x: number; y: number }>).detail;
      track(x, y);
    };
    window.addEventListener('mousemove', mouse);
    window.addEventListener('pet-cursor', desktop);
    return () => {
      window.removeEventListener('mousemove', mouse);
      window.removeEventListener('pet-cursor', desktop);
    };
  }, [brain, spec.species, stroke]);

  // Cursor near the fishing cat → it hides its paw and looks away.
  useEffect(() => {
    const d = deskRef.current;
    if (!d) return;
    const onMove = (e: MouseEvent) => {
      if (poseRef.current !== 'fish') return;
      const r = wrapRef.current?.getBoundingClientRect();
      if (!r) return;
      // the pond sits in front of the pet
      const m = svgRef.current?.querySelector('[data-mk="pond"]')?.getBoundingClientRect();
      const px = m ? m.left : r.left + r.width * 0.72;
      const py = m ? m.top : r.top + r.height * 0.88;
      const dx = e.clientX - px;
      const dy = e.clientY - py;
      setShy(Math.hypot(dx, dy) < 190);
    };
    d.addEventListener('mousemove', onMove);
    return () => d.removeEventListener('mousemove', onMove);
  }, [deskRef]);

  useEffect(() => {
    if (pose !== 'fish') setShy(false);
  }, [pose]);

  const onDown = (e: React.PointerEvent) => {
    if (override || !pos || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, px: pos.x, py: pos.y, moved: false, held: false, pointer: e.pointerId };
    holdTimer.current = window.setTimeout(() => {
      const g = drag.current;
      if (!g || g.moved) return;
      g.held = true;
      brain.invite();
    }, 550);
  };
  const onMove = (e: React.PointerEvent) => {
    const g = drag.current;
    const d = deskRef.current;
    if (!g || !d || g.held || g.pointer !== e.pointerId) return;
    const dx = e.clientX - g.sx;
    const dy = e.clientY - g.sy;
    if (Math.hypot(dx, dy) > 6) g.moved = true;
    if (g.moved) {
      window.clearTimeout(holdTimer.current);
      window.clearTimeout(clickTimer.current);
      clickTimer.current = undefined;
      setPos({
        x: Math.min(Math.max(g.px + dx, -PET_W * 0.3), d.clientWidth - PET_W * 0.7),
        y: Math.min(Math.max(g.py + dy, 0), d.clientHeight - PET_H * 0.8),
      });
    }
  };
  // A click pokes the pet; clicks add up and its reaction changes (see Brain.poke). When
  // double-click hiding is on, a click waits briefly so a double click never also pokes it.
  // A drag is neither.
  const onUp = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g || g.pointer !== e.pointerId) return;
    window.clearTimeout(holdTimer.current);
    drag.current = null;
    if (g.held || g.moved) return;
    if (!dblHide) return brain.poke();
    if (clickTimer.current) {
      window.clearTimeout(clickTimer.current);
      clickTimer.current = undefined;
      brain.setHidden(true);
      return;
    }
    clickTimer.current = window.setTimeout(() => {
      clickTimer.current = undefined;
      brain.poke();
    }, 280);
  };

  if (!pos) return null;
  const action = override ? null : st.action;

  return (
    <div
      ref={wrapRef}
      className="pet-wrap"
      style={{ left: pos.x, top: pos.y, width: PET_W, height: PET_H, display: st.hidden ? 'none' : undefined }}
    >
      <div
        className={`pet-hit${art === 'v3' && action?.kind === 'offwork' ? ' delivering' : ''}`}
        onPointerDown={(e) => e.button === 0 && onDown(e)}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={cancelGesture}
        onLostPointerCapture={() => { if (drag.current) cancelGesture(); }}
        onContextMenu={(e) => {
          e.preventDefault();
          onMenu?.(e.clientX, e.clientY);
        }}
      >
        {art === 'v3' ? (
          <PetArt
            spec={spec}
            pose={pose}
            facing={facing}
            toward={toward}
            drawToken={drawToken}
            shy={shy}
            signText={action?.sign}
            dress={st.dress}
            kind={action?.kind}
            poke={action?.poke}
            moment={action?.touch ?? action?.visit?.effect}
            target={target}
            svgRef={(el) => {
              svgRef.current = el;
            }}
          />
        ) : art === '3d' ? (
          <Pet3D
            spec={spec}
            pose={pose}
            heading={heading}
            drawToken={drawToken}
            shy={shy}
            signText={action?.sign}
            svgRef={(el) => {
              svgRef.current = el;
            }}
          />
        ) : (
          <PetView
            spec={spec}
            pose={pose}
            drawToken={drawToken}
            shy={shy}
            facing={facing}
            signText={action?.sign}
            svgRef={(el) => {
              svgRef.current = el;
            }}
          />
        )}
      </div>
      {st.fx && fxScope === 'pet' ? <FestivalFX id={st.fx.id} token={st.fx.token} scope="pet" ink={ink} /> : null}
      {action ? <Bubble pos={pos} action={action} species={spec.species} dressed={!!st.dress} onRespond={(id) => action.visit ? brain.interact(action, id) : brain.respond(id)} /> : null}
    </div>
  );
}
