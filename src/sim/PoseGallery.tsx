import { useEffect } from 'react';
import { PETS, PET_ORDER } from '../pets/specs';
import type { Pose } from '../pets/types';
import { PetView } from '../pets/PetView';
import { Pet3D } from '../pets3d/Pet3D';
import { PetArt } from '../petsv3/PetArt';
import { ART, type FrameId } from '../petsv3/art';
import { SketchDefs, startBoil } from '../sketch/sketch';
import type { FestivalId } from '../engine/holidays';

const POSES: Pose[] = ['idle', 'walk', 'react', 'drink', 'stretch', 'tiptoe', 'fish', 'fight', 'tired', 'sign', 'sleep', 'greet', 'spin'];

/** Extra v3 cases that differ only by what the bubble is about (the brain's Action.kind). */
const VARIANTS: { pose: Pose; label: string; kind?: string; shy?: boolean; sign?: string }[] = [
  { pose: 'sign', label: 'sign 预备～', kind: 'offwork-pre', sign: '预备～' },
  { pose: 'sign', label: 'sign 收工！', kind: 'offwork', sign: '收工！' },
  { pose: 'drink', label: 'drink 吃饭', kind: 'lunch' },
  { pose: 'fish', label: 'fish 鼠标靠近', shy: true },
];

/**
 * `?poses&frames&calib`: click the two ends of where a hat brim should sit on a drawing (back of
 * the head first, then the front); the points are kept in `window.__calib` in art units.
 */
function calibClick(e: React.MouseEvent<HTMLElement>) {
  const fig = e.currentTarget;
  const g = fig.querySelector<SVGGElement>('g[data-frame]');
  const m = g?.getScreenCTM();
  if (!g || !m) return;
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  const w = window as unknown as { __calib: Record<string, number[][]> };
  w.__calib ??= {};
  const k = `${fig.dataset.sp}.${fig.dataset.fr}`;
  const list = (w.__calib[k] ??= []);
  if (list.length >= 2) list.length = 0;
  list.push([Math.round(p.x), Math.round(p.y)]);
}

/** Dev aid at `?poses`: every pose of every pet side by side, for reviewing the drawings. */
export function PoseGallery() {
  useEffect(() => startBoil(), []);
  // ?poses=walk,fish narrows the list and draws larger; ?pet=bingo-ink shows one pet
  const q = new URLSearchParams(window.location.search);
  const only = (q.get('poses') ?? '').split(',').filter(Boolean) as Pose[];
  const poses = only.length ? only : POSES;
  const pets = PET_ORDER.filter((id) => !q.get('pet') || q.get('pet') === id);
  // default: the v3 drawings. ?art=3d / ?art=flat show the earlier versions; ?heading=90 turns
  // the 3D pets to face you; ?zoom=2 enlarges the v3 pets; ?facing=left mirrors them
  const art = q.get('art') ?? 'v3';
  const flat = art === 'flat';
  const zoom = q.get('zoom') ? Number(q.get('zoom')) : undefined;
  const facing = q.get('facing') === 'left' ? 'left' : 'right';
  const toward = q.has('toward');
  const heading = q.get('heading') ? Number(q.get('heading')) : undefined;
  const size = q.get('size') ? Number(q.get('size')) : undefined;
  // ?dress=christmas|newyear|cny tries a festival outfit on
  const dress = (q.get('dress') as FestivalId | null) ?? null;
  // ?frames: every v3 drawing standing still, at its real size, for checking scale and anchors
  // &fr=sit,lie narrows the drawings shown
  const frs = (q.get('fr') ?? '').split(',').filter(Boolean);
  if (q.has('frames'))
    return (
      <div className={`gallery ${q.has('calib') ? 'calib' : ''}`}>
        {pets.map((id) => (
          <section key={id}>
            <h2>{PETS[id].label}</h2>
            <div className="gallery-grid">
              {(Object.keys(ART[PETS[id].species]) as FrameId[]).filter((fr) => !frs.length || frs.includes(fr)).map((fr) => (
                <figure key={fr} data-sp={PETS[id].species} data-fr={fr} onClick={q.has('calib') ? calibClick : undefined}>
                  <PetArt spec={PETS[id]} pose="idle" still={fr} zoom={zoom} dress={dress} />
                  <figcaption>{fr}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  // v3: the skeletal animations (default) or ?skeletal=0 for the line drawings
  const skeletal = q.get('skeletal') !== '0';
  const cases = [
    ...poses.filter((p) => art !== 'v3' || p !== 'sign').map((p) => ({ pose: p, label: p as string, kind: undefined as string | undefined, shy: false, sign: '收工！' })),
    ...(art === 'v3' ? VARIANTS.filter((v) => !only.length || only.includes(v.pose)).map((v) => ({ shy: false, sign: '收工！', kind: undefined, ...v })) : []),
  ];
  return (
    <div className={`gallery ${only.length ? 'big' : ''}`}>
      <SketchDefs />
      {pets.map((id) => (
        <section key={id}>
          <h2>{PETS[id].label}</h2>
          <div className="gallery-grid">
            {cases.map(({ pose: p, label, kind, shy, sign }) => (
              <figure key={label} style={size ? { height: size } : undefined}>
                {flat ? (
                  <PetView spec={PETS[id]} pose={p} signText="收工！" />
                ) : art === '3d' ? (
                  <Pet3D spec={PETS[id]} pose={p} heading={heading} signText="收工！" />
                ) : (
                  <div className="pet-box">
                    <PetArt spec={PETS[id]} pose={p} signText={sign} kind={kind} shy={shy} zoom={zoom} facing={facing} toward={toward} dress={dress} skeletal={skeletal} />
                  </div>
                )}
                <figcaption>{label}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
