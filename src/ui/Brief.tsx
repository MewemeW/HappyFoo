/** Monthly and yearly briefs: the full view (in the calendar) and the card the pet hands over. */
import { useSyncExternalStore } from 'react';
import { PETS } from '../pets/specs';
import { t } from '../i18n';
import { buildBrief, type BriefRef } from '../engine/brief';
import { briefSections, briefSpan, briefTitle } from '../engine/report';
import type { AppData, Store } from '../engine/store';
import { avatarSvg } from './avatar';

export function Avatar({ data, size = 64 }: { data: AppData; size?: number }) {
  return <span className="avatar" style={{ height: size }} dangerouslySetInnerHTML={{ __html: avatarSvg(data.settings.petId, data.settings.ink) }} />;
}

export function BriefView({ data, refr, todayKey, onBack, onExport }: { data: AppData; refr: BriefRef; todayKey: string; onBack: () => void; onExport: () => void }) {
  const b = buildBrief(data, refr, todayKey);
  const name = PETS[data.settings.petId].name;
  return (
    <div className="brief">
      <div className="f-row">
        <button type="button" className="link" onClick={onBack}>
          {t('← 回到日历')}
        </button>
        <span className="f-grow" />
        <button type="button" className="link" onClick={onExport}>
          {t('导出…')}
        </button>
      </div>
      <h3 className="brief-h">{briefTitle(refr)}</h3>
      <p className="tm-note">{briefSpan(b)}</p>
      {b.empty ? (
        <p className="tm-note">{t('这段时间还没有记录。')}</p>
      ) : (
        <>
          {briefSections(b).map((s) => (
            <section key={s.h} className="brief-sec">
              <h4 className="set-sub">{s.h}</h4>
              {s.lines.map((l) => (
                <p key={l}>{l}</p>
              ))}
            </section>
          ))}
          {!data.settings.recordStats && !b.hasStats ? <p className="tm-note">{t('每日统计没有打开，这里只有心情。设置 → 数据里可以打开。')}</p> : null}
          {b.line ? (
            <div className="brief-sign">
              <Avatar data={data} size={78} />
              <p>
                <b>{name}</b>
                {b.line}
              </p>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

/** The pet holds the brief out on the first workday of a month (and of a year). */
export function BriefCard({ store, refs, onOpen, onClose }: { store: Store; refs: BriefRef[]; onOpen: (r: BriefRef) => void; onClose: () => void }) {
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const cat = PETS[data.settings.petId].species === 'cat';
  return (
    <div className="diary-card brief-card" role="dialog" aria-label={t('简报')}>
      <div className="brief-card-top">
        <Avatar data={data} size={56} />
        <h3>{t(cat ? '给你。上个月的。' : '上个月的简报来啦！')}</h3>
      </div>
      <div className="f-rows">
        {refs.map((r) => (
          <button key={r.kind} type="button" className="btn primary" onClick={() => onOpen(r)}>
            {t('看看{title}', { title: briefTitle(r) })}
          </button>
        ))}
      </div>
      <div className="f-row">
        <button type="button" className="btn ghost" onClick={onClose}>
          {t('先收起来')}
        </button>
        <span className="tm-note">{t('之后在日历里也能看。')}</span>
      </div>
    </div>
  );
}
