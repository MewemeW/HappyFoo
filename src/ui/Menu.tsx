/** The right-click menu on the pet, also opened from the menu-bar paw. */
import { useEffect, useRef } from 'react';
import { fmtKey } from './fields';
import { isEn, t } from '../i18n';

export type MenuItem = { id: string; label: string; hint?: string } | 'sep';

export function Menu({ x, y, items, onPick, onClose }: { x: number; y: number; items: MenuItem[]; onPick: (id: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key);
    ref.current?.querySelector('button')?.focus();
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key);
    };
  }, [onClose]);
  // keep it on screen
  const left = Math.min(x, window.innerWidth - 230);
  const top = Math.min(y, window.innerHeight - 40 - items.length * 32);
  return (
    <div ref={ref} className="menu" role="menu" style={{ left, top }}>
      {items.map((it, i) =>
        it === 'sep' ? (
          <hr key={i} />
        ) : (
          <button
            key={it.id}
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => {
              onPick(it.id);
              onClose();
            }}
          >
            <span>{it.label}</span>
            {it.hint ? <kbd>{it.hint}</kbd> : null}
          </button>
        ),
      )}
    </div>
  );
}

export function petMenu(hideKey: string | null, hidden: boolean): MenuItem[] {
  return [
    ...(!hidden ? [{ id: 'visit', label: isEn() ? 'Spend time together' : '陪我一会儿', hint: isEn() ? 'Hold' : '长按' }] : []),
    { id: 'today', label: t('今天') },
    { id: 'calendar', label: t('日历') },
    { id: 'diary', label: t('心情日记') },
    'sep',
    { id: 'settings', label: t('设置…') },
    { id: 'hide', label: t(hidden ? '恢复显示' : '隐身'), hint: hideKey ? fmtKey(hideKey) : undefined },
    'sep',
    { id: 'feedback', label: t('反馈 / 提建议') },
  ];
}
