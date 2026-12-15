import { useRef } from 'react';
import { Ball, Feather } from '../petsv4/Moments';
import { isEn } from '../i18n';
import { Stroke } from '../engine/touch';

export function Box({ hint }: { hint: boolean }) {
  return <svg className={hint ? 'wobble' : ''} width="43" height="38" viewBox="0 0 48 42" fill="#fffdf8" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
    <path fill="#ffe8ba" d="M7 14L40 13L39 36L9 37Z" />
    <path d="M5 10L42 9L43 16L5 17Z" /><path fill="none" d="M18 23Q23 28 29 23" />
    {hint && <path className="hint-lines" d="M3 6L1 2M9 5L9 1M42 5L46 1" />}
  </svg>;
}

export function Toy({ feather, onCatch }: { feather: boolean; onCatch: () => void }) {
  const stroke = useRef(new Stroke());
  const en = isEn();
  return (
    <button type="button" className="toy" onClick={onCatch}
      aria-label={feather ? (en ? 'Wiggle the feather' : '晃动羽毛') : (en ? 'Throw the ball' : '扔出小球')}
      onPointerMove={e => {
        if (!feather) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const dx = e.clientX - rect.left - rect.width / 2;
        e.currentTarget.style.setProperty('--feather', Math.max(-60, Math.min(60, dx)) + 'px');
        if (stroke.current.move('head', dx, performance.now())) onCatch();
      }}>
      <svg width="190" height="65" viewBox="0 0 190 65" aria-hidden="true">
        {feather ? <g className="wand">
          <path d="M125 0Q100 5 94 19" stroke="currentColor" strokeWidth="1.5" fill="none" />
          <g transform="translate(100 47)"><Feather /></g>
        </g> : <>
          <ellipse cx="95" cy="55" rx="19" ry="2.5" fill="currentColor" opacity=".14" />
          <g transform="translate(95 34) scale(1.35)"><g className="bounce"><Ball /></g></g>
          <path d="M68 30L59 26M69 37L61 39M122 29L131 25M122 37L130 39" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" />
        </>}
      </svg>
    </button>
  );
}
