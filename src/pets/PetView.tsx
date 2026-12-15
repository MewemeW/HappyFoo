import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Limb, PetSpec, Pose, Pt, Species, StanceId, TailMode } from './types';
import { drawOn } from '../sketch/sketch';

type Eye = 'open' | 'closed' | 'slowblink' | 'half' | 'happy' | 'follow' | 'away' | 'down' | 'focus';
type Legs = '' | 'walk' | 'paw' | 'swat' | 'tuck';
type Prop = 'bowl' | 'pond' | 'laptop' | 'note' | 'zzz' | 'dots';

interface Look {
  stance: StanceId;
  eye: Eye;
  root: string;
  head: string;
  headRot?: number;
  headShift?: Pt;
  legs: Legs;
  tail: string;
  tailMode?: TailMode;
  ears: string;
  props: Prop[];
}

/**
 * Pose → posture, face, motion and props. Happiness is shown the way real animals show it:
 * a cat's tail held high with a hooked, quivering tip and slow blinks; a dog's loose whole-body
 * wag, play bow and bouncy trot. No mouths, no hands, no human gestures.
 */
function lookFor(pose: Pose, sp: Species, shy: boolean, flourish: boolean): Look {
  const cat = sp === 'cat';
  const L = (o: Partial<Look> & { stance: StanceId }): Look => ({ eye: 'open', root: '', head: '', legs: '', tail: '', ears: '', props: [], ...o });
  switch (pose) {
    case 'idle':
      return cat
        ? L({ stance: 'sit', eye: flourish ? 'slowblink' : 'open', root: 'breathe', tail: 'tipflick', ears: flourish ? 'flick' : '' })
        : L({ stance: 'sit', root: 'breathe', tail: flourish ? 'wag-fast' : 'wag-slow', ears: flourish ? 'perk' : '' });
    case 'react':
      return cat
        ? L({ stance: 'stand', eye: 'slowblink', tail: 'quiver', head: 'bump', ears: 'flick' })
        : L({ stance: 'bow', eye: 'happy', root: 'playbow', tail: 'wag-fast', ears: 'perk' });
    case 'drink':
      return L({ stance: 'lie', eye: 'closed', head: 'lap', headRot: 50, headShift: [2, 10], tail: cat ? 'tipflick' : 'wag-slow', props: ['bowl'] });
    case 'stretch':
      return L({ stance: 'bow', eye: 'closed', root: 'bowstretch', tail: cat ? 'quiver' : 'wag', ears: 'back' });
    case 'tiptoe':
      return L({ stance: 'rear', eye: cat ? 'open' : 'happy', root: 'rise', tail: cat ? 'tipflick' : 'wag' });
    case 'fish':
      if (!cat) return L({ stance: 'lie', eye: 'follow', headRot: 12, tail: 'wag-slow', props: ['pond'] });
      return shy
        ? L({ stance: 'lie', eye: 'away', headRot: -14, legs: 'tuck', tail: 'tipflick', props: ['pond', 'dots'] })
        : L({ stance: 'lie', eye: 'down', headRot: 10, legs: 'swat', tail: 'swish', ears: 'perk', props: ['pond'] });
    case 'fight':
      return L({ stance: 'lie', eye: 'focus', headRot: -5, head: 'watch', tail: cat ? 'swish' : 'wag-slow', ears: 'perk', props: ['laptop'] });
    case 'tired':
      return L({ stance: 'lie', eye: 'half', headRot: 24, root: 'sigh', tail: 'still', ears: 'back' });
    case 'sign':
      return cat
        ? L({ stance: 'sit', tail: 'quiver', tailMode: 'up', props: ['note'] })
        : L({ stance: 'sit', eye: 'happy', tail: 'wag', ears: 'perk', props: ['note'] });
    case 'sleep':
      return L({ stance: 'curl', eye: 'closed', root: 'breathe-slow', tail: 'still', props: ['zzz'] });
    case 'walk':
      return cat
        ? L({ stance: 'stand', root: 'walk', head: 'bob', legs: 'walk', tail: 'quiver' })
        : L({ stance: 'stand', root: 'trot', head: 'bob', legs: 'walk', tail: 'wag', ears: 'perk' });
    case 'greet':
      return cat
        ? L({ stance: 'sit', eye: 'slowblink', root: 'rub', head: 'rub', tail: 'quiver', tailMode: 'up' })
        : L({ stance: 'rear', eye: 'happy', legs: 'paw', tail: 'wag-fast', ears: 'perk' });
    case 'spin':
      return L({ stance: 'stand', eye: 'happy', root: 'spin', legs: 'walk', tail: 'wag-fast', ears: 'perk' });
  }
}

const T = (p: Pt) => `translate(${p[0]} ${p[1]})`;

/** Last point of a path string, used to put a marker on the paw at the end of a leg. */
function endOf(d: string): Pt {
  const n = d.match(/-?\d*\.?\d+/g)!.map(Number);
  return [n[n.length - 2], n[n.length - 1]];
}

/** Rotate/scale children around a point using a CSS-animated middle group. */
function Pivot({ at, rot = 0, cls, children }: { at: Pt; rot?: number; cls: string; children: ReactNode }) {
  return (
    <g transform={`${T(at)} rotate(${rot})`}>
      <g className={cls}>{children}</g>
    </g>
  );
}

/** A closed shape: paper-coloured fill, an ink outline and a fainter second pencil pass. */
function Shape({ d, fill, tint }: { d: string; fill: string; tint?: string }) {
  return (
    <>
      <path className="fur later" d={d} style={{ fill: tint ?? fill }} />
      <path className="ink ln" pathLength={1} d={d} />
      <path className="ink2 later" d={d} transform="translate(1.2 -0.8)" />
    </>
  );
}
function Line({ d }: { d: string }) {
  return (
    <>
      <path className="ink ln" pathLength={1} d={d} />
      <path className="ink2 later" d={d} transform="translate(1.2 -0.8)" />
    </>
  );
}
/** Legs and tails: a wide ink stroke with a narrower fur stroke on top reads as an outlined tube. */
function Tube({ d, w, fill }: { d: string; w: number; fill: string }) {
  return (
    <>
      <path className="tube-ink ln" pathLength={1} d={d} style={{ strokeWidth: w + 5 }} />
      <path className="tube-fur ln" pathLength={1} d={d} style={{ strokeWidth: w, stroke: fill }} />
    </>
  );
}

function EyeMark({ at, r, kind }: { at: Pt; r: Pt; kind: Eye }) {
  const [rx, ry] = r;
  let inner: ReactNode;
  if (kind === 'closed') inner = <path className="stroke" d="M-4 -0.5 Q0 3 4 -0.5" />;
  else if (kind === 'happy') inner = <path className="stroke" d="M-4 1.5 Q0 -2.5 4 1.5" />;
  else if (kind === 'half')
    inner = (
      <>
        <ellipse className="fill" cx={0} cy={1.4} rx={rx * 0.9} ry={ry * 0.45} />
        <path className="stroke" d={`M${-rx - 1.5} -0.2 L${rx + 1.5} 0.4`} />
      </>
    );
  else inner = <ellipse className="fill" cx={0} cy={0} rx={rx} ry={ry} transform="rotate(-8)" />;
  return (
    <g transform={T(at)} className={`eye eye-${kind}`}>
      <g className="eye-look">
        <g className="eye-blink">{inner}</g>
      </g>
    </g>
  );
}

function Head({ spec, look, signText }: { spec: PetSpec; look: Look; signText?: string }) {
  const h = spec.head;
  return (
    <>
      <Pivot at={h.earFar.base} cls={`ear ear-far ears-${look.ears}`}>
        <g transform={T([-h.earFar.base[0], -h.earFar.base[1]])} className="far">
          <Shape d={h.earFar.d} fill={spec.fur} />
        </g>
      </Pivot>
      <Shape d={h.skull} fill={spec.fur} />
      <Pivot at={h.earNear.base} cls={`ear ears-${look.ears}`}>
        <g transform={T([-h.earNear.base[0], -h.earNear.base[1]])}>
          <Shape d={h.earNear.d} fill={spec.fur} tint={h.earNear.tint} />
          {h.earNear.inner ? <path className="thin later" d={h.earNear.inner} /> : null}
        </g>
      </Pivot>
      <g className="later">
        {(h.lines ?? []).map((d, i) => (
          <path key={i} className="thin" d={d} />
        ))}
        {h.whiskers ? <path className="thin whisker" d={h.whiskers} /> : null}
        <path className="nose" d={h.nose} />
        <EyeMark at={h.eye} r={h.eyeR} kind={look.eye} />
      </g>
      <circle className="mk" data-mk="nose" cx={h.noseTip[0]} cy={h.noseTip[1]} r={0.5} />
      <circle className="mk" data-mk="cheek" cx={h.cheek[0]} cy={h.cheek[1]} r={0.5} />
      {look.props.includes('note') ? <Note at={[h.noseTip[0] - 8, h.noseTip[1] + 6]} text={signText ?? '下班'} /> : null}
    </>
  );
}

/** A little paper note held in the mouth. */
function Note({ at, text }: { at: Pt; text: string }) {
  return (
    <g transform={`${T(at)} rotate(8)`} className="note">
      <path className="note-paper" d="M-3 0 L48 -2 L50 22 L-1 24 Z" />
      <path className="note-fold" d="M-3 0 L48 -2 L50 22 L-1 24 Z" />
      <text x={24} y={15} textAnchor="middle" className="note-text">
        {text}
      </text>
    </g>
  );
}

const WALK_PHASE: Record<string, string> = { 'near-hind': 'd0', 'near-front': 'd1', 'far-hind': 'd2', 'far-front': 'd3' };

function LegSet({ spec, limbs, side, look, over }: { spec: PetSpec; limbs: Limb[]; side: 'far' | 'near'; look: Look; over: boolean }) {
  return (
    <g className={side === 'far' ? 'far' : undefined}>
      {limbs
        .filter((l) => !!l.over === over)
        .map((l, i) => {
          let cls = 'leg';
          if (l.kind !== 'foot') {
            if (look.legs === 'walk') cls += ` step ${WALK_PHASE[`${side}-${l.kind}`]}`;
            if (look.legs === 'paw' && l.kind === 'front') cls += side === 'near' ? ' paw-a' : ' paw-b';
            if (side === 'near' && l.kind === 'front' && (look.legs === 'swat' || look.legs === 'tuck')) cls += ` ${look.legs}`;
          }
          const tip = endOf(l.d);
          return (
            <Pivot key={i} at={l.at} rot={l.rot} cls={cls}>
              <Tube d={l.d} w={l.kind === 'foot' ? spec.legW - 1 : spec.legW} fill={spec.fur} />
              {l.kind === 'front' ? <circle className="mk" data-mk={`paw-${side}`} cx={tip[0]} cy={tip[1]} r={0.5} /> : null}
            </Pivot>
          );
        })}
    </g>
  );
}

// ---------- props ----------
function Fish() {
  return (
    <g className="fish">
      <path d="M-9 0 L-15 -5 L-15 5 Z" />
      <path d="M-9 0 Q-2 -6.5 8 0 Q-2 6.5 -9 0 Z" />
      <circle cx={4} cy={-1} r={1.1} className="fish-eye" />
    </g>
  );
}

function Pond() {
  const rim = 'M188 206 C188 190 290 190 290 206 C290 222 188 222 188 206 Z';
  return (
    <g className="pond">
      <ellipse className="water" cx={239} cy={206} rx={50} ry={14} />
      <g transform="translate(244 208)">
        <g className="fish-swim">
          <g className="fish-flip">
            <Fish />
          </g>
        </g>
      </g>
      <g className="boil">
        <path className="ink" d={rim} />
        <path className="thin" d="M206 203 q6 -3 12 0 M252 213 q6 -3 12 0 M270 200 q5 -2 10 0" />
      </g>
      <g transform="translate(262 204)">
        <g className="fish-jump">
          <Fish />
        </g>
        <g className="splash boil">
          <path className="thin" d="M14 -2 l-3 -6 M20 -3 l0 -8 M26 -2 l3 -6" />
        </g>
      </g>
    </g>
  );
}

function Bowl() {
  return (
    <g className="bowl boil">
      <path className="bowl-side" d="M181 200 L186 211 L214 211 L219 200" />
      <ellipse className="water" cx={200} cy={200} rx={17} ry={3.2} />
      <g transform="translate(197 200)">
        <ellipse className="ripple" rx={8} ry={1.8} />
      </g>
      <ellipse className="bowl-rim" cx={200} cy={200} rx={19} ry={4} />
    </g>
  );
}

function Laptop() {
  return (
    <g className="laptop boil">
      <path className="lap-body" d="M194 204 L256 204 L258 210 L192 210 Z" />
      <path className="lap-body" d="M252 205 L270 150 L276 152 L259 206 Z" />
      <path className="thin" d="M200 207 L248 207" />
      <g className="glow">
        <path className="thin" d="M246 168 l-12 -4 M244 180 l-14 0 M242 192 l-12 4" />
      </g>
    </g>
  );
}

function Zzz({ at }: { at: Pt }) {
  return (
    <g className="zzz">
      {[0, 1, 2].map((i) => (
        <text key={i} x={at[0] + i * 14} y={at[1] - i * 16} className={`z z${i}`} style={{ fontSize: 14 + i * 4 }}>
          z
        </text>
      ))}
    </g>
  );
}

// ---------- the pet ----------
export interface PetViewProps {
  spec: PetSpec;
  pose: Pose;
  drawToken?: number;
  shy?: boolean;
  signText?: string;
  facing?: 'right' | 'left';
  svgRef?: (el: SVGSVGElement | null) => void;
}

export const VIEWBOX = { x: -90, y: -70, w: 420, h: 300 };

export function PetView({ spec, pose, drawToken = 0, shy = false, signText, facing = 'right', svgRef }: PetViewProps) {
  const ref = useRef<SVGSVGElement | null>(null);
  const [flourish, setFlourish] = useState(false);

  // Now and then while idle: a cat slow-blinks at you, a dog's tail picks up speed.
  useEffect(() => {
    if (pose !== 'idle') return;
    let t: number;
    let off: number;
    const loop = () => {
      t = window.setTimeout(() => {
        setFlourish(true);
        off = window.setTimeout(() => setFlourish(false), 2600);
        loop();
      }, 9000 + Math.random() * 9000);
    };
    loop();
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(off);
      setFlourish(false);
    };
  }, [pose]);

  useEffect(() => {
    if (drawToken > 0) drawOn(ref.current);
  }, [drawToken]);

  const look = lookFor(pose, spec.species, shy, flourish);
  const st = spec.stances[look.stance];
  const has = (p: Prop) => look.props.includes(p);
  const tailMode = look.tailMode ?? st.tail.mode[spec.species];
  const tailRot = look.tailMode === 'up' && look.stance === 'sit' ? -20 : st.tail.rot;
  const tailFront = look.tailMode ? false : !!st.tail.front;
  const tail = (
    <Pivot at={st.tail.at} rot={tailRot} cls={`tail t-${look.tail} tail-${tailMode}`}>
      <Tube d={spec.tail[tailMode]} w={spec.tailW} fill={spec.fur} />
    </Pivot>
  );
  const headAt: Pt = [st.head.at[0] + (look.headShift?.[0] ?? 0), st.head.at[1] + (look.headShift?.[1] ?? 0)];
  const headRot = st.head.rot + (look.headRot ?? 0);

  return (
    <svg
      ref={(el) => {
        ref.current = el;
        svgRef?.(el);
      }}
      className={`pet pet-${spec.species} pose-${pose} stance-${look.stance}`}
      viewBox={`${VIEWBOX.x} ${VIEWBOX.y} ${VIEWBOX.w} ${VIEWBOX.h}`}
      role="img"
      aria-label={spec.label}
    >
      {has('pond') ? <Pond /> : null}
      {has('laptop') ? <Laptop /> : null}

      <g transform={facing === 'left' ? 'translate(240 0) scale(-1 1)' : undefined}>
        <Pivot at={[130, 212]} cls={`body r-${look.root}`}>
          <g transform="translate(-130 -212)">
            <g className="boil animal">
              {tailFront ? null : tail}
              <LegSet spec={spec} limbs={st.far} side="far" look={look} over={false} />
              <LegSet spec={spec} limbs={st.near} side="near" look={look} over={false} />
              <Shape d={st.body} fill={spec.fur} />
              {st.haunch ? <Line d={st.haunch} /> : null}
              <LegSet spec={spec} limbs={st.near} side="near" look={look} over />
              {tailFront ? tail : null}
              <Pivot at={headAt} rot={headRot} cls={`head h-${look.head}`}>
                <Head spec={spec} look={look} signText={signText} />
              </Pivot>
            </g>
          </g>
        </Pivot>
      </g>

      {/* the bowl is in front, so a long muzzle dips into it */}
      {has('bowl') ? <Bowl /> : null}
      {has('zzz') ? <Zzz at={[196, 150]} /> : null}
      {has('dots') ? (
        <text x={214} y={118} className="dots-text">
          …
        </text>
      ) : null}
    </svg>
  );
}
