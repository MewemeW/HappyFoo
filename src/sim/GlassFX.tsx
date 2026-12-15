import type { GlassItem } from './PetStage';

/** Marks the pet leaves on the "screen glass" when it greets you: a rub smudge, paw prints, breath fog. */
export function GlassFX({ items }: { items: GlassItem[] }) {
  return (
    <div className="glass" aria-hidden="true">
      {items.map((it) => {
        const s = it.size ?? 80;
        const style = { left: it.x - s / 2, top: it.y - s / 2, width: s, height: s, transform: `rotate(${it.rot ?? 0}deg)` };
        if (it.kind === 'fog') return <div key={it.id} className="glass-item fog" style={style} />;
        if (it.kind === 'paw')
          return (
            <svg key={it.id} className="glass-item" style={style} viewBox="-20 -20 40 40">
              <g className="print">
                <ellipse cx={0} cy={5} rx={8} ry={6.5} />
                <ellipse cx={-8} cy={-5} rx={3} ry={4} />
                <ellipse cx={-2.8} cy={-9.5} rx={3} ry={4} />
                <ellipse cx={2.8} cy={-9.5} rx={3} ry={4} />
                <ellipse cx={8} cy={-5} rx={3} ry={4} />
              </g>
            </svg>
          );
        return (
          <svg key={it.id} className="glass-item" style={style} viewBox="-50 -50 100 100">
            <ellipse cx={0} cy={0} rx={38} ry={24} className="smudge-blur" filter="url(#smudge)" />
            <path className="smudge-streak" d="M-30 -6 Q0 -16 30 -8 M-28 4 Q0 -4 28 2 M-22 13 Q0 7 22 11" />
          </svg>
        );
      })}
    </div>
  );
}
