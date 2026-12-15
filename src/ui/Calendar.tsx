/** The sketchbook calendar (Q8, Q9, Q31): holidays of several countries, days off and make-up days, your own events. */
import { useState, useSyncExternalStore } from 'react';
import { addDays, fmtDay, fmtMonth, keyToDate, weekShort, ymd } from '../engine/dates';
import { countryLabel, holidayName, lunarLabel } from '../engine/holidays';
import { t } from '../i18n';
import { eventsOn, latest, newId, shownHolidays, statusOf, type CalEvent, type MarkMode, type RemindAt, type Repeat, type ShownHoliday, type Store } from '../engine/store';
import { briefOn, buildBrief, type BriefRef } from '../engine/brief';
import { briefTitle, dayInfo } from '../engine/report';
import { Chevron, Circled, MoodFace, Panel } from './hand';
import { TimeIn } from './fields';
import { DayDiary, DayLines } from './Diary';
import { BriefView } from './Brief';
import { ExportView } from './Export';

/** What the calendar window shows: the month, a brief, or the export window. */
export type CalView = 'cal' | 'export' | { brief: BriefRef };

/** The lunar date, small beside the day number; festivals and solar terms in the accent colour. (English shows only those.) */
function Lunar({ k }: { k: string }) {
  const l = lunarLabel(k);
  if (!l.text) return null;
  return <small className={`cal-lunar ${l.special ? 'on' : ''}`}>{l.text}</small>;
}

const REPEATS: [Repeat, string][] = [
  ['none', '不重复'],
  ['workday', '每个工作日'],
  ['weekly', '每周'],
  ['monthly', '每月'],
  ['yearly', '每年'],
];
const REMINDS: [RemindAt, string][] = [
  ['day', '当天'],
  ['1d', '提前 1 天'],
  ['1w', '提前 1 周'],
];
const TAGS = ['❤️', '🏃', '🎂', '🍜', '🎬', '✈️', '📌', '#e5533d', '#2e9e6b', '#8a5cd6'];

export const holClass = (h: ShownHoliday) => (h.fest ? 'fest' : h.off ? '' : 'foreign');
/** labels below are translated where shown */
const MODE_NOTE: Record<Exclude<MarkMode, 'show'>, string> = { day: '当天提醒@@note', '1d': '提前 1 天提醒@@note', '1w': '提前 1 周提醒@@note' };

export function Tag({ tag }: { tag?: string }) {
  if (!tag) return null;
  return tag.startsWith('#') ? <i className="ev-dot" style={{ background: tag }} /> : <span className="ev-emoji">{tag}</span>;
}

/**
 * The one place for days (Q2, 2026-12-08): holidays and your events, and for any day up to today
 * its mood diary (write, change, older versions) and its stats; briefs and export open from here too.
 */
export function Calendar({ store, todayKey, now, initialView = 'cal', initialDay, onClose }: { store: Store; todayKey: string; now: number; initialView?: CalView; /** the day picked when it opens (default today) */ initialDay?: string; onClose: () => void }) {
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const s = data.settings;
  const today = keyToDate(todayKey);
  const start = typeof initialView === 'object' ? keyToDate(`${initialView.brief.y}-${String(initialView.brief.m ?? 12).padStart(2, '0')}-01`) : initialDay ? keyToDate(initialDay) : today;
  const [ym, setYm] = useState({ y: start.getFullYear(), m: start.getMonth() + 1 });
  const [sel, setSel] = useState(initialDay ?? todayKey);
  const [editing, setEditing] = useState<CalEvent | null>(null);
  const [view, setView] = useState<CalView>(initialView);
  const monthRef: BriefRef = { kind: 'month', y: ym.y, m: ym.m };
  const yearRef: BriefRef = { kind: 'year', y: ym.y };
  const showBrief = (r: BriefRef) => briefOn(data, r.kind) && !buildBrief(data, r, todayKey).empty;

  // Monday-first grid, as many weeks as the month needs
  const first = ymd(ym.y, ym.m, 1);
  const lead = (keyToDate(first).getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i - lead));
  const rows = Math.ceil((lead + new Date(ym.y, ym.m, 0).getDate()) / 7);
  const go = (d: number) => setYm(({ y, m }) => ({ y: m + d > 12 ? y + 1 : m + d < 1 ? y - 1 : y, m: ((m + d + 11) % 12) + 1 }));

  const selStatus = statusOf(data, sel);
  const selHol = shownHolidays(data, sel);
  const selEvents = eventsOn(data, sel);

  return (
    <Panel title={t('日历')} sub={t('节假日、调休、你自己的日子，还有每天的心情日记。')} onClose={onClose} wide className="calendar">
      {view === 'export' ? (
        <ExportView data={data} todayKey={todayKey} onBack={() => setView('cal')} />
      ) : typeof view === 'object' ? (
        <BriefView data={data} refr={view.brief} todayKey={todayKey} onBack={() => setView('cal')} onExport={() => setView('export')} />
      ) : (
      <div className="cal-layout">
        <div className="cal-book">
          <div className="cal-head">
            <button type="button" className="link" aria-label={t('上个月')} onClick={() => go(-1)}>
              <Chevron dir="left" />
            </button>
            <h3>{fmtMonth(ym.y, ym.m)}</h3>
            <button type="button" className="link" aria-label={t('下个月')} onClick={() => go(1)}>
              <Chevron dir="right" />
            </button>
            {ym.y !== today.getFullYear() || ym.m !== today.getMonth() + 1 ? (
              <button
                type="button"
                className="link"
                onClick={() => {
                  setYm({ y: today.getFullYear(), m: today.getMonth() + 1 });
                  setSel(todayKey);
                }}
              >
                {t('回到今天')}
              </button>
            ) : null}
            <span className="f-grow" />
            {showBrief(monthRef) ? (
              <button type="button" className="link" onClick={() => setView({ brief: monthRef })}>
                {t('这个月的简报')}
              </button>
            ) : null}
            {showBrief(yearRef) ? (
              <button type="button" className="link" title={briefTitle(yearRef)} onClick={() => setView({ brief: yearRef })}>
                {t('{y} 年的简报', { y: ym.y })}
              </button>
            ) : null}
            <button type="button" className="link" onClick={() => setView('export')}>
              {t('导出…')}
            </button>
          </div>
          <div className="cal-grid" role="grid" aria-label={fmtMonth(ym.y, ym.m)}>
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <div key={d} className={`cal-wd ${d === 0 || d === 6 ? 'we' : ''}`} role="columnheader">
                {weekShort(d)}
              </div>
            ))}
            {cells.slice(0, rows * 7).map((k) => {
              const d = keyToDate(k);
              const st = statusOf(data, k);
              const evs = eventsOn(data, k);
              // main-country holidays first, then festivals; marked ones of other countries in a quieter colour
              const names = shownHolidays(data, k).map((h) => [holidayName(h.name), holClass(h)] as const);
              const out = d.getMonth() + 1 !== ym.m;
              const entry = latest(data.diary[k]);
              const mood = entry?.mood;
              return (
                <button
                  key={k}
                  type="button"
                  role="gridcell"
                  aria-selected={sel === k}
                  className={`cal-day ${out ? 'out' : ''} ${sel === k ? 'sel' : ''} ${st.workday ? '' : 'rest'}`}
                  onClick={() => {
                    setSel(k);
                    setEditing(null);
                    if (out) setYm({ y: d.getFullYear(), m: d.getMonth() + 1 });
                  }}
                >
                  <span className="cal-num">
                    <Circled on={k === todayKey}>{d.getDate()}</Circled>
                    <Lunar k={k} />
                  </span>
                  {st.kind === 'holiday' ? <span className={`stamp off ${st.tentative ? 'tent' : ''}`}>{t('休')}</span> : null}
                  {st.kind === 'makeup' ? <span className="stamp work">{t('班')}</span> : null}
                  {names.slice(0, 2).map(([n, cls]) => (
                    <span key={n} className={`cal-hol ${cls}`}>
                      {n}
                    </span>
                  ))}
                  {evs.slice(0, 2).map((e) => (
                    <span key={e.id} className="cal-ev">
                      <Tag tag={e.tag} />
                      {e.title}
                    </span>
                  ))}
                  {evs.length > 2 ? <span className="cal-more">{t('还有 {n} 件', { n: evs.length - 2 })}</span> : null}
                  {mood ? (
                    <span className="cal-mood" title={t('写了日记')}>
                      <MoodFace mood={mood} size={18} />
                    </span>
                  ) : entry ? (
                    // written without a mood: a few hand-drawn lines of text
                    <span className="cal-mood" title={t('写了日记')}>
                      <svg className="mood-face" viewBox="0 0 18 18" width={18} height={18} aria-hidden="true">
                        <path d="M3.5 5.5h11M3.5 9h10M3.5 12.5h6.5" />
                      </svg>
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <p className="tm-note cal-foot">
            {t('放假和补班按{country}；其他节日只显示你在设置里标记的，不算放假。', { country: countryLabel(s.mainCountry) })}
            {t(s.mainCountry === 'CN' ? '中国的放假和调休来自 chinese-days（国务院公布的安排，已含 2027 年）；' : '各国节假日来自 date-holidays；')}
            {t('农历来自 tyme4ts。')}
          </p>
        </div>

        <aside className="cal-side">
          {editing ? (
            <EventForm
              ev={editing}
              onSave={(ev) => {
                store.saveEvent(ev);
                setEditing(null);
                setSel(ev.date);
              }}
              onDelete={
                data.events.some((e) => e.id === editing.id)
                  ? () => {
                      store.deleteEvent(editing.id);
                      setEditing(null);
                    }
                  : undefined
              }
              onCancel={() => setEditing(null)}
            />
          ) : (
            <>
              <h3 className="cal-side-h">{fmtDay(sel)}</h3>
              <p className="cal-status">
                {selStatus.kind === 'holiday'
                  ? t('放假：{name}', { name: holidayName(selStatus.label ?? '') }) + (selStatus.tentative ? t('（待官方通知）') : '')
                  : selStatus.kind === 'makeup'
                    ? t('调休上班（{name}）', { name: holidayName(selStatus.label ?? '') })
                    : t(selStatus.workday ? '工作日' : '休息日')}
                {sel === todayKey ? t('　今天') : ''}
              </p>
              {selHol.length ? (
                <ul className="cal-list">
                  {selHol.map((h) => (
                    <li key={h.name} className={holClass(h)}>
                      {holidayName(h.name)}
                      {h.mode && h.mode !== 'show' ? <small>{t(MODE_NOTE[h.mode])}</small> : null}
                    </li>
                  ))}
                </ul>
              ) : null}
              <span className="tm-label">{t('心情日记')}</span>
              <DayDiary key={sel} store={store} data={data} dayKeyStr={sel} todayKey={todayKey} now={now} />
              {sel <= todayKey ? (
                <>
                  <span className="tm-label">{t('这天的统计')}</span>
                  {data.stats[sel] || dayInfo(data, sel).todos.length ? (
                    <DayLines info={dayInfo(data, sel)} today={sel === todayKey} />
                  ) : (
                    <p className="tm-note">{t(s.recordStats ? '这天没有记录。' : '每日统计没有打开（设置 → 数据）。')}</p>
                  )}
                </>
              ) : null}
              <span className="tm-label">{t('你的事')}</span>
              {selEvents.length ? (
                <ul className="cal-list evs">
                  {selEvents.map((e) => (
                    <li key={e.id}>
                      <button type="button" className="ev-row" onClick={() => setEditing(e)}>
                        <Tag tag={e.tag} />
                        <span className="ev-title">{e.title}</span>
                        <small>
                          {e.time ?? t('全天')}
                          {e.repeat !== 'none' ? ` · ${t(REPEATS.find((r) => r[0] === e.repeat)![1])}` : ''}
                        </small>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="tm-note">{t('这天还没有安排。')}</p>
              )}
              <button type="button" className="btn primary" onClick={() => setEditing({ id: newId(), title: '', date: sel, repeat: 'none', remind: 'day' })}>
                {t('添加一件事')}
              </button>
              <p className="tm-note cal-hint">{t('到时间会提醒你。选"每个工作日"重复的事，会出现在下班提醒里（当天没另外填想做的事时）。')}</p>
            </>
          )}
        </aside>
      </div>
      )}
    </Panel>
  );
}

function EventForm({ ev, onSave, onDelete, onCancel }: { ev: CalEvent; onSave: (e: CalEvent) => void; onDelete?: () => void; onCancel: () => void }) {
  const [e, setE] = useState<CalEvent>(ev);
  const [confirmDel, setConfirmDel] = useState(false);
  const set = (p: Partial<CalEvent>) => setE((x) => ({ ...x, ...p }));
  const ok = e.title.trim() && /^\d{4}-\d{2}-\d{2}$/.test(e.date);
  return (
    <form
      className="ev-form"
      onSubmit={(x) => {
        x.preventDefault();
        if (ok) onSave({ ...e, title: e.title.trim(), note: e.note?.trim() || undefined, time: e.time || undefined });
      }}
    >
      <h3 className="cal-side-h">{t(onDelete ? '改一下' : '添加一件事')}</h3>
      <input className="tm-input" autoFocus value={e.title} placeholder={t('比如：和小林吃饭、跑 5 公里')} aria-label={t('标题')} onChange={(x) => set({ title: x.target.value })} />
      <div className="f-row">
        <span className="f-label">{t('日期')}</span>
        <input type="date" className="tm-input" value={e.date} aria-label={t('日期')} onChange={(x) => x.target.value && set({ date: x.target.value })} />
      </div>
      <div className="f-row">
        <span className="f-label">{t('时间')}</span>
        {e.time ? <TimeIn value={e.time} label={t('时间')} onChange={(time) => set({ time })} /> : null}
        {e.time ? (
          <button type="button" className="link" onClick={() => set({ time: undefined })}>
            {t('全天')}
          </button>
        ) : (
          <button type="button" className="link" onClick={() => set({ time: '19:00' })}>
            {t('全天（点这里设个时间）')}
          </button>
        )}
      </div>
      <div className="f-row wrap">
        <span className="f-label">{t('标签')}</span>
        <div className="tm-chips">
          {TAGS.map((tg) => (
            <button key={tg} type="button" className="swatch-btn" aria-label={t('标签 {tag}', { tag: tg })} aria-pressed={e.tag === tg} onClick={() => set({ tag: e.tag === tg ? undefined : tg })}>
              <Circled on={e.tag === tg}>
                <Tag tag={tg} />
              </Circled>
            </button>
          ))}
        </div>
      </div>
      <div className="f-row">
        <span className="f-label">{t('重复')}</span>
        <select className="tm-input sel" value={e.repeat} aria-label={t('重复')} onChange={(x) => set({ repeat: x.target.value as Repeat })}>
          {REPEATS.map(([k, l]) => (
            <option key={k} value={k}>
              {t(l)}
            </option>
          ))}
        </select>
      </div>
      <div className="f-row">
        <span className="f-label">{t('提醒')}</span>
        <select className="tm-input sel" value={e.remind} disabled={e.repeat === 'workday'} aria-label={t('提醒')} onChange={(x) => set({ remind: x.target.value as RemindAt })}>
          {REMINDS.map(([k, l]) => (
            <option key={k} value={k}>
              {t(l)}
            </option>
          ))}
        </select>
      </div>
      {e.repeat === 'workday' ? <p className="tm-note">{t('每个工作日的事不单独提醒，会在下班提醒里提一句。')}</p> : null}
      <textarea className="tm-input area" rows={2} value={e.note ?? ''} placeholder={t('备注（可不填）')} aria-label={t('备注')} onChange={(x) => set({ note: x.target.value })} />
      <div className="f-row">
        <button type="submit" className="btn primary" disabled={!ok}>
          {t('保存')}
        </button>
        <button type="button" className="btn ghost" onClick={onCancel}>
          {t('取消')}
        </button>
        <span className="f-grow" />
        {onDelete ? (
          confirmDel ? (
            <button type="button" className="btn danger" onClick={onDelete}>
              {t('确定删除')}
            </button>
          ) : (
            <button type="button" className="todo-x" onClick={() => setConfirmDel(true)}>
              {t('删除')}
            </button>
          )
        ) : null}
      </div>
    </form>
  );
}

