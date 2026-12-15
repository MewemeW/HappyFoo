/**
 * The "living doodle" toolkit: SVG filters for line boil, a global boil
 * ticker, and the draw-on animation that sketches a pet stroke by stroke.
 */
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function SketchDefs() {
  const boil = (id: string, seed: number, scale = 2.8, freq = 0.045) => (
    <filter id={id} x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency={freq} numOctaves={2} seed={seed} />
      <feDisplacementMap in="SourceGraphic" scale={scale} />
    </filter>
  );
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        {boil('b0', 2)}
        {boil('b1', 9)}
        {boil('b2', 17)}
        {/* the panels' hand-written numbers: a much smaller wobble, so small glyphs don't swim */}
        {boil('s0', 2, 0.9, 0.03)}
        {boil('s1', 9, 0.9, 0.03)}
        {boil('s2', 17, 0.9, 0.03)}
        <filter id="smudge" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
    </svg>
  );
}

let boilTimer: number | undefined;
let boilOn = true;
let frame = 0;

/**
 * One ticker for the whole page: CSS picks a different noise seed each frame. The pet boils about
 * 8 times a second; the panels' numbers ("soft") only about twice a second.
 */
export function startBoil() {
  if (boilTimer) return;
  if (reduceMotion()) boilOn = false;
  document.documentElement.dataset.boil = '0';
  document.documentElement.dataset.soft = '0';
  let tick = 0;
  boilTimer = window.setInterval(() => {
    if (!boilOn) return;
    frame = (frame + 1) % 3;
    document.documentElement.dataset.boil = String(frame);
    if (++tick % 4 === 0) document.documentElement.dataset.soft = String((tick / 4) % 3);
  }, 130);
}
export function setBoil(on: boolean) {
  boilOn = on;
}
export function isBoilOn() {
  return boilOn;
}

/** Sketch the pet: strokes are drawn one by one, then the paper fill, second pencil pass and face fade in. */
export function drawOn(svg: SVGSVGElement | null) {
  if (!svg) return;
  const paths = [...svg.querySelectorAll<SVGPathElement>('.ln')];
  const later = [...svg.querySelectorAll<SVGGraphicsElement>('.later')];
  const fast = reduceMotion();
  later.forEach((el) => {
    el.style.transition = 'none';
    el.style.opacity = '0';
  });
  paths.forEach((p) => {
    p.style.transition = 'none';
    p.style.strokeDasharray = '1 1.2';
    p.style.strokeDashoffset = '1';
  });
  svg.getBoundingClientRect();
  const step = fast ? 0 : 45;
  const dur = fast ? 0 : 420;
  paths.forEach((p, k) => {
    p.style.transition = `stroke-dashoffset ${dur}ms ease ${k * step}ms`;
    p.style.strokeDashoffset = '0';
  });
  const total = paths.length * step + dur;
  window.setTimeout(() => {
    later.forEach((el) => {
      el.style.transition = 'opacity .45s';
      el.style.opacity = '';
    });
  }, total);
  window.setTimeout(() => {
    paths.forEach((p) => {
      p.style.transition = '';
      p.style.strokeDasharray = '';
      p.style.strokeDashoffset = '';
    });
  }, total + 600);
}
