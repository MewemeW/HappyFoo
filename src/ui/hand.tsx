/** Hand-drawn bits shared by every panel: numbers, the ink circle, arrows, mood faces, window frame. */
import { useEffect, type ReactNode } from 'react';
import type { Mood } from '../engine/store';
import { t } from '../i18n';

const DIGITS: Record<number, string> = {
  1: 'M5 7 C7 6 9 4 10.5 2.5 L10 21',
  2: 'M4 7.5 C5 3 14 2 14.5 7.5 C15 12 8 15.5 4 20.5 C8 20 12 20.2 16 20',
  3: 'M4 5 C8 2 15 3 14 8 C13.4 10.6 10.5 11 8.5 11 C13 11 16 13.6 15 17.6 C13.6 22 6.5 22 3.5 19',
  4: 'M12.5 21 L12 3 C9 8 6 12 3 15.5 C8 15.2 13 15 17 15.2',
  5: 'M15 3.2 C12 3 9 3.2 6.5 3.4 L5.5 11 C9 9 15.5 10 15.4 15.4 C15.3 21 8 22 4 19',
};

export function Num({ n }: { n: number }) {
  return (
    <svg className="tm-num" viewBox="0 0 24 24" aria-hidden="true">
      <g className="boil">
        <path d={DIGITS[n]} />
        <path d="M19.6 19.6 l0.6 0.6" />
      </g>
    </svg>
  );
}

/** The ink-coloured hand-drawn circle used to mark the current choice (and "today"). */
export function Circled({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <span className="circled">
      {children}
      {on ? (
        <svg className="circle-mark" viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true">
          <path d="M10 31 C2 15 30 3 60 4 C88 5 99 16 96 28 C93 41 66 47 40 46 C16 45 3 37 6 24 C8 15 22 8 36 7" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : null}
    </span>
  );
}

export function Arrow() {
  return (
    <svg className="tm-arrow" viewBox="0 0 40 28" aria-hidden="true">
      <path d="M4 3 C3 14 10 22 30 22 M24 16 L31 22 L23 26" />
    </svg>
  );
}

export function Step({ n, title, note, children }: { n: number; title: string; note?: string; children: ReactNode }) {
  return (
    <section className="tm-step">
      <h3>
        <Num n={n} />
        <span>{title}</span>
      </h3>
      {note ? <p className="tm-note">{note}</p> : null}
      {children}
    </section>
  );
}

/** Left / right page-turn arrows for the calendar. */
export function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg className="chev" viewBox="0 0 20 20" aria-hidden="true">
      <path d={dir === 'left' ? 'M13 3.5 C10 7 7.5 9 5.5 10.2 C8 11.5 10.5 13.6 13.2 16.6' : 'M7 3.5 C10 7 12.5 9 14.5 10.2 C12 11.5 9.5 13.6 6.8 16.6'} />
    </svg>
  );
}

// ---------- mood faces: five doodles, from great to low (labels go through t() where shown) ----------
export const MOODS: { id: Mood; label: string }[] = [
  { id: 1, label: '很好' },
  { id: 2, label: '不错' },
  { id: 3, label: '一般' },
  { id: 4, label: '有点累' },
  { id: 5, label: '低落' },
];

const FACE: Record<Mood, ReactNode> = {
  1: (
    <>
      <path d="M12 17 C13 14.5 15.5 14.5 16.5 17" />
      <path d="M23.5 17 C24.5 14.5 27 14.5 28 17" />
      <path d="M11.5 23 C14 30 26 30 28.5 23 C22 24.5 17 24.5 11.5 23 Z" />
    </>
  ),
  2: (
    <>
      <path d="M14 16.2 l0.2 1.6" />
      <path d="M26 16.2 l0.2 1.6" />
      <path d="M13 24 C16 28.5 24 28.5 27 24" />
    </>
  ),
  3: (
    <>
      <path d="M14 16.2 l0.2 1.6" />
      <path d="M26 16.2 l0.2 1.6" />
      <path d="M14 26 C18 25.4 22 26.4 26 25.6" />
    </>
  ),
  4: (
    <>
      <path d="M11.8 17.4 C13.5 18.6 15.5 18.6 17 17.2" />
      <path d="M23 17.2 C24.5 18.6 26.5 18.6 28.2 17.4" />
      <path d="M17 26.4 C18.6 25.4 21.4 25.4 23 26.4" />
      <path d="M30.5 9 l2.5 -0.2 l-2.4 3.2 l2.8 -0.1" className="thin-mark" />
    </>
  ),
  5: (
    <>
      <path d="M14 16.6 l0.2 1.6" />
      <path d="M26 16.6 l0.2 1.6" />
      <path d="M13.5 28 C16 23.6 24 23.6 26.5 28" />
      <path d="M27.4 20.5 C26.6 22 27 23.2 27.9 23.2 C28.8 23.2 29 22 27.4 20.5 Z" className="tear" />
    </>
  ),
};

export function MoodFace({ mood, size = 40 }: { mood: Mood; size?: number }) {
  return (
    <svg className="mood-face" viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
      <path className="mood-ring" d="M20 3.5 C30 3.2 36.8 10 36.6 20.4 C36.3 30.5 29.4 36.8 19.6 36.5 C9.6 36.2 3.3 29.6 3.5 19.8 C3.8 10.2 10.4 3.8 21 4.2" />
      {FACE[mood]}
    </svg>
  );
}

// ---------- a floating window in the PageIndex style ----------
export function Panel({
  title,
  sub,
  onClose,
  wide,
  className = '',
  children,
}: {
  title: string;
  sub?: string;
  onClose?: () => void;
  wide?: boolean;
  className?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!onClose) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className={`panel ${wide ? 'wide' : ''} ${className}`} role="dialog" aria-label={title}>
      <header className="panel-head">
        <div>
          <h2>{title}</h2>
          {sub ? <p className="tm-sub">{sub}</p> : null}
        </div>
        {onClose ? (
          <button type="button" className="btn ghost" onClick={onClose}>
            {t('关闭')}
          </button>
        ) : null}
      </header>
      <div className="panel-body">{children}</div>
    </div>
  );
}

/** A labelled on/off switch drawn as a small hand-drawn box. */
export function Toggle({ on, onChange, children, disabled }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode; disabled?: boolean }) {
  return (
    <label className={`tm-check toggle ${disabled ? 'off' : ''}`}>
      <input type="checkbox" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

/** Saves text as a file through the browser (the Tauri app will use a save dialog). */
export function download(name: string, text: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A short row of words, the chosen one circled by hand. */
export function Choice<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[] }) {
  return (
    <div className="tm-chips" role="radiogroup">
      {options.map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} className={`link ${value === k ? 'on' : ''}`} onClick={() => onChange(k)}>
          <Circled on={value === k}>{l}</Circled>
        </button>
      ))}
    </div>
  );
}
