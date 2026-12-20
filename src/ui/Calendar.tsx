/**
 * The Bento & Month calendar: holidays of several countries, days off and make-up days,
 * live off-work / festival countdown, luminous 2×2 festive hero cards, your own events,
 * and every day's mood diary, stats, briefs and export.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { addDays, fmtDay, fmtMD, fmtMonth, keyToDate, weekName, weekShort, ymd } from '../engine/dates';
import { countryLabel, holidayName, lunarLabel } from '../engine/holidays';
import { t } from '../i18n';
import { eventsOn, latest, newId, shownHolidays, statusOf, type CalEvent, type MarkMode, type RemindAt, type Repeat, type ShownHoliday, type Store } from '../engine/store';
import { briefOn, buildBrief, type BriefRef } from '../engine/brief';
import { briefTitle, dayInfo } from '../engine/report';
import { Chevron, Circled, MoodFace } from './hand';
import { TimeIn } from './fields';
import { DayDiary, DayLines } from './Diary';
import { BriefView } from './Brief';
import { ExportView } from './Export';
import { BentoIcon, CloseIcon, CountdownArt, GridIcon, HeroScene, LockIcon, MiniHeroIcon, SwitchIcon } from './CalArt';
import { computeCountdown, monthDiaryProgress, monthHeroMap, packBentoMonth, type CountdownKind, type CountdownState, type HeroInfo } from './calBento';

/** What the calendar window shows: the month, a brief, or the export window. */
export type CalView = 'cal' | 'export' | { brief: BriefRef };
type CalMode = 'bento' | 'month';

const MODE_KEY = 'hf-cal-mode';
function readMode(): CalMode {
  try {
    return localStorage.getItem(MODE_KEY) === 'month' ? 'month' : 'bento';
  } catch {
    return 'bento';
  }
}

/** The lunar date, small beside the day number; festivals and solar terms in the accent colour. */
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

function DiaryMark({ mood, hasEntry }: { mood?: 1 | 2 | 3 | 4 | 5 | null; hasEntry: boolean }) {
  if (mood) {
    return (
      <span className="cal-tile-mood" title={t('写了日记')}>
        <MoodFace mood={mood} size={16} />
      </span>
    );
  }
  if (hasEntry) {
    return (
      <span className="cal-tile-mood" title={t('写了日记')}>
        <svg className="mood-face" viewBox="0 0 18 18" width={16} height={16} aria-hidden="true">
          <path d="M3.5 5.5h11M3.5 9h10M3.5 12.5h6.5" />
        </svg>
      </span>
    );
  }
  return null;
}

function CountdownTile({
  cd,
  compact,
  onClick,
  style,
}: {
  cd: CountdownState;
  compact?: boolean;
  onClick: () => void;
  style?: React.CSSProperties;
}) {
  const title = cd.canToggle ? t('点击切换下班 / 节日倒计时') : cd.caption;
  return (
    <button
      type="button"
      className={`cal-cd-card ${compact ? 'is-strip' : ''} ${cd.canToggle ? 'is-toggle' : ''}`}
      style={style}
      title={title}
      onClick={onClick}
    >
      <div className="cal-cd-copy">
        <span className="cal-cd-cap">
          <span>{cd.caption}</span>
          {cd.canToggle ? (
            <span className="cal-cd-swap" aria-hidden="true">
              <SwitchIcon />
            </span>
          ) : null}
        </span>
        {cd.celebrate ? (
          <div className="cal-cd-celebrate">{cd.celebrate}</div>
        ) : (
          <div className="cal-cd-clock" aria-label={cd.parts.map((p) => `${p.value}${p.unit}`).join(' ')}>
            {cd.parts.map((p, i) => (
              <span key={i} className="cal-cd-seg">
                <b>{p.value}</b>
                <small>{p.unit}</small>
              </span>
            ))}
          </div>
        )}
      </div>
      <CountdownArt art={cd.art} />
    </button>
  );
}

/**
 * The one place for days: holidays, festive Bento cards, countdown, your events,
 * and for any day up to today its mood diary and stats; briefs and export open from here too.
 */
export function Calendar({
  store,
  todayKey,
  now,
  initialView = 'cal',
  initialDay,
  onClose,
}: {
  store: Store;
  todayKey: string;
  now: number;
  initialView?: CalView;
  /** the day picked when it opens (default today) */
  initialDay?: string;
  onClose: () => void;
}) {
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const s = data.settings;
  const today = keyToDate(todayKey);
  const start =
    typeof initialView === 'object'
      ? keyToDate(`${initialView.brief.y}-${String(initialView.brief.m ?? 12).padStart(2, '0')}-01`)
      : initialDay
        ? keyToDate(initialDay)
        : today;
  const [ym, setYm] = useState({ y: start.getFullYear(), m: start.getMonth() + 1 });
  const [sel, setSel] = useState(initialDay ?? todayKey);
  const [editing, setEditing] = useState<CalEvent | null>(null);
  const [view, setView] = useState<CalView>(initialView);
  const [mode, setModeState] = useState<CalMode>(readMode);
  const [cdPrefer, setCdPrefer] = useState<'auto' | CountdownKind>('auto');
  const [showSource, setShowSource] = useState(false);

  const setMode = (next: CalMode) => {
    setModeState(next);
    try {
      localStorage.setItem(MODE_KEY, next);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const monthRef: BriefRef = { kind: 'month', y: ym.y, m: ym.m };
  const yearRef: BriefRef = { kind: 'year', y: ym.y };
  const showBrief = (r: BriefRef) => briefOn(data, r.kind) && !buildBrief(data, r, todayKey).empty;
  const go = (d: number) => setYm(({ y, m }) => ({ y: m + d > 12 ? y + 1 : m + d < 1 ? y - 1 : y, m: ((m + d + 11) % 12) + 1 }));

  const jumpToday = () => {
    setYm({ y: today.getFullYear(), m: today.getMonth() + 1 });
    setSel(todayKey);
    setEditing(null);
  };

  const selectDay = (k: string, out: boolean) => {
    setSel(k);
    setEditing(null);
    if (out) {
      const d = keyToDate(k);
      setYm({ y: d.getFullYear(), m: d.getMonth() + 1 });
    }
  };

  // Heroes, Bento packing, standard Mon-Sun grid, countdown & monthly progress
  const heroes = monthHeroMap(data, ym.y, ym.m);
  const bento = packBentoMonth(ym.y, ym.m, heroes);
  const first = ymd(ym.y, ym.m, 1);
  const lead = (keyToDate(first).getDay() + 6) % 7;
  const monthCells = Array.from({ length: 42 }, (_, i) => addDays(first, i - lead));
  const monthRows = Math.ceil((lead + new Date(ym.y, ym.m, 0).getDate()) / 7);

  const countdown = computeCountdown(data, todayKey, now, cdPrefer);
  const progress = monthDiaryProgress(data, ym.y, ym.m, todayKey);
  const progressPct = progress.future || progress.total === 0 ? 0 : Math.round((progress.done / progress.total) * 100);

  const handleCountdownClick = () => {
    if (countdown.canToggle) {
      setCdPrefer(countdown.kind === 'offwork' ? 'festival' : 'offwork');
    } else if (countdown.targetKey) {
      const d = keyToDate(countdown.targetKey);
      setYm({ y: d.getFullYear(), m: d.getMonth() + 1 });
      setSel(countdown.targetKey);
      setEditing(null);
    }
  };

  const selStatus = statusOf(data, sel);
  const selHol = shownHolidays(data, sel);
  const selEvents = eventsOn(data, sel);
  const selLunar = lunarLabel(sel);
  const awayFromToday = ym.y !== today.getFullYear() || ym.m !== today.getMonth() + 1;

  const renderNormalTile = (
    k: string,
    opts: { out: boolean; hero: HeroInfo | null; showWeekday: boolean; wide?: boolean; style?: React.CSSProperties },
  ) => {
    const d = keyToDate(k);
    const st = statusOf(data, k);
    const evs = eventsOn(data, k);
    const names = shownHolidays(data, k).map((h) => [holidayName(h.name), holClass(h)] as const);
    const entry = latest(data.diary[k]);
    const mood = entry?.mood;
    const isToday = k === todayKey;
    const isSel = sel === k;
    const isFuture = k > todayKey;
    const dayNum = opts.out && d.getDate() === 1 ? fmtMD(k) : String(d.getDate());
    const compactHero = opts.hero && !opts.out ? opts.hero : null;
    // Avoid duplicating the hero label in the regular holiday lines
    const shownNames = compactHero ? names.filter(([n]) => n !== compactHero.label) : names;

    return (
      <button
        key={k}
        type="button"
        role="gridcell"
        aria-selected={isSel}
        style={opts.style}
        className={[
          'cal-tile',
          opts.out ? 'out' : '',
          isToday ? 'is-today' : '',
          isSel ? 'is-sel' : '',
          isFuture ? 'is-future' : '',
          !st.workday ? 'rest' : '',
          opts.wide ? 'is-wide' : '',
          compactHero ? `cal-mini-hero theme-${compactHero.theme}` : '',
        ]
          .filter(Boolean)
          .join(' ')}
        onClick={() => selectDay(k, opts.out)}
      >
        <div className="cal-tile-top">
          <span className="cal-tile-head">
            <span className="cal-tile-num">{dayNum}</span>
            {!opts.out ? <Lunar k={k} /> : null}
          </span>
          <span className="cal-tile-badges">
            {compactHero ? <MiniHeroIcon theme={compactHero.theme} /> : null}
            {st.kind === 'holiday' ? <span className={`cal-badge off ${st.tentative ? 'tent' : ''}`}>{t('休')}</span> : null}
            {st.kind === 'makeup' ? <span className="cal-badge work">{t('班')}</span> : null}
          </span>
        </div>

        <div className="cal-tile-body">
          {compactHero ? <span className="cal-mini-label">{compactHero.label}</span> : null}
          {shownNames.slice(0, compactHero ? 1 : 2).map(([n, cls]) => (
            <span key={n} className={`cal-hol ${cls}`}>
              {n}
            </span>
          ))}
          {evs.slice(0, opts.wide ? 2 : 1).map((e) => (
            <span key={e.id} className="cal-ev">
              <Tag tag={e.tag} />
              {e.title}
            </span>
          ))}
          {evs.length > (opts.wide ? 2 : 1) ? <span className="cal-more">+{evs.length - (opts.wide ? 2 : 1)}</span> : null}
        </div>

        <div className="cal-tile-foot">
          <span className={isToday ? 'cal-today-tag' : 'cal-tile-wd'}>
            {isToday ? t('今天') : opts.showWeekday ? weekName(d.getDay()) : ''}
          </span>
          {isFuture ? (
            <span className="cal-lock-wrap" title={t('还没到这天，到了再写。')}>
              <LockIcon />
            </span>
          ) : (
            <DiaryMark mood={mood} hasEntry={!!entry} />
          )}
        </div>
      </button>
    );
  };

  const renderHeroTile = (k: string, day: number, hero: HeroInfo, style: React.CSSProperties) => {
    const st = statusOf(data, k);
    const evs = eventsOn(data, k);
    const entry = latest(data.diary[k]);
    const mood = entry?.mood;
    const isToday = k === todayKey;
    const isSel = sel === k;
    const isFuture = k > todayKey;

    return (
      <button
        key={k}
        type="button"
        role="gridcell"
        aria-selected={isSel}
        style={style}
        className={`cal-tile cal-hero theme-${hero.theme} ${isToday ? 'is-today' : ''} ${isSel ? 'is-sel' : ''}`}
        onClick={() => selectDay(k, false)}
      >
        <HeroScene theme={hero.theme} banner={hero.banner} />

        <div className="cal-hero-top">
          {isToday ? <span className="cal-hero-pill today">{t('今天')}</span> : <span />}
          <span className="cal-hero-top-r">
            {st.kind === 'holiday' ? <span className={`cal-hero-pill off ${st.tentative ? 'tent' : ''}`}>{t('休')}</span> : null}
            {st.kind === 'makeup' ? <span className="cal-hero-pill work">{t('班')}</span> : null}
          </span>
        </div>

        <div className={`cal-hero-mid ${hero.banner ? 'has-banner' : ''}`}>
          <span className="cal-hero-num">{day}</span>
          <span className="cal-hero-name">{hero.label}</span>
        </div>

        {(entry || evs.length > 0 || isFuture) ? (
          <div className="cal-hero-meta">
            {evs.length > 0 ? (
              <span className="cal-hero-chip">
                <Tag tag={evs[0].tag} />
                <span>{evs.length === 1 ? evs[0].title : t('{n} 件事', { n: evs.length })}</span>
              </span>
            ) : null}
            {!isFuture && entry ? (
              <span className="cal-hero-chip mood">
                <DiaryMark mood={mood} hasEntry={!!entry} />
              </span>
            ) : null}
          </div>
        ) : null}
      </button>
    );
  };

  return (
    <div className="panel wide calendar" role="dialog" aria-label={t('日历')}>
      {view === 'export' ? (
        <>
          <header className="cal-top">
            <h2 className="cal-sub-title">{t('导出日记和统计')}</h2>
            <button type="button" className="cal-pill-btn icon" aria-label={t('关闭')} onClick={onClose}>
              <CloseIcon />
            </button>
          </header>
          <div className="panel-body cal-sub-body">
            <ExportView data={data} todayKey={todayKey} onBack={() => setView('cal')} />
          </div>
        </>
      ) : typeof view === 'object' ? (
        <>
          <header className="cal-top">
            <h2 className="cal-sub-title">{briefTitle(view.brief)}</h2>
            <button type="button" className="cal-pill-btn icon" aria-label={t('关闭')} onClick={onClose}>
              <CloseIcon />
            </button>
          </header>
          <div className="panel-body cal-sub-body">
            <BriefView data={data} refr={view.brief} todayKey={todayKey} onBack={() => setView('cal')} onExport={() => setView('export')} />
          </div>
        </>
      ) : (
        <>
          <header className="cal-top">
            <div className="cal-top-left">
              <div className="cal-nav-group">
                <button type="button" className="cal-pill-btn icon" aria-label={t('上个月')} onClick={() => go(-1)}>
                  <Chevron dir="left" />
                </button>
                <h2 className="cal-month-title">{fmtMonth(ym.y, ym.m)}</h2>
                <button type="button" className="cal-pill-btn icon" aria-label={t('下个月')} onClick={() => go(1)}>
                  <Chevron dir="right" />
                </button>
              </div>
              {awayFromToday ? (
                <button type="button" className="cal-pill-btn" onClick={jumpToday}>
                  {t('回到今天')}
                </button>
              ) : null}
            </div>

            <div className="cal-top-right">
              <div className="cal-mode-switch" role="radiogroup" aria-label={t('日历视图')}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === 'bento'}
                  className={`cal-mode-btn ${mode === 'bento' ? 'on' : ''}`}
                  onClick={() => setMode('bento')}
                >
                  <BentoIcon />
                  <span>{t('拼贴')}</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === 'month'}
                  className={`cal-mode-btn ${mode === 'month' ? 'on' : ''}`}
                  onClick={() => setMode('month')}
                >
                  <GridIcon />
                  <span>{t('月历')}</span>
                </button>
              </div>
              <button type="button" className="cal-pill-btn icon" aria-label={t('关闭')} onClick={onClose}>
                <CloseIcon />
              </button>
            </div>
          </header>

          <div className="cal-main">
            <div className="cal-stage">
              <div className="cal-board">
                {mode === 'bento' ? (
                  <div className="cal-bento" role="grid" aria-label={fmtMonth(ym.y, ym.m)}>
                    {bento.tiles.map((tile) => {
                      const pos: React.CSSProperties = {
                        gridColumn: `${tile.col + 1} / span ${tile.colSpan}`,
                        gridRow: `${tile.row + 1} / span ${tile.rowSpan}`,
                      };
                      if (tile.kind === 'countdown') {
                        return <CountdownTile key="countdown" cd={countdown} style={pos} onClick={handleCountdownClick} />;
                      }
                      if (tile.hero && tile.colSpan === 2 && tile.rowSpan === 2) {
                        return renderHeroTile(tile.key, tile.day, tile.hero, pos);
                      }
                      return renderNormalTile(tile.key, {
                        out: tile.out,
                        hero: tile.hero,
                        showWeekday: true,
                        wide: tile.colSpan > 1,
                        style: pos,
                      });
                    })}
                  </div>
                ) : (
                  <div className="cal-month-wrap">
                    <CountdownTile cd={countdown} compact onClick={handleCountdownClick} />
                    <div className="cal-month-grid" role="grid" aria-label={fmtMonth(ym.y, ym.m)}>
                      {[1, 2, 3, 4, 5, 6, 0].map((wd) => (
                        <div key={wd} className={`cal-mwd ${wd === 0 || wd === 6 ? 'we' : ''}`} role="columnheader">
                          {weekShort(wd)}
                        </div>
                      ))}
                      {monthCells.slice(0, monthRows * 7).map((k) => {
                        const d = keyToDate(k);
                        const out = d.getMonth() + 1 !== ym.m;
                        return renderNormalTile(k, {
                          out,
                          hero: out ? null : (heroes.get(k) ?? null),
                          showWeekday: false,
                        });
                      })}
                    </div>
                  </div>
                )}
              </div>

              <footer className="cal-footer">
                <div className="cal-progress" title={t('本月心情日记记录进度')}>
                  {progress.future ? (
                    <span className="cal-prog-text">{t('本月尚未开始')}</span>
                  ) : (
                    <>
                      <span className="cal-prog-text">{t('已记 {done} / {total}', { done: progress.done, total: progress.total })}</span>
                      <span className="cal-prog-bar" aria-hidden="true">
                        <i style={{ width: `${progressPct}%` }} />
                      </span>
                    </>
                  )}
                </div>
                <div className="cal-foot-links">
                  {showBrief(monthRef) ? (
                    <button type="button" className="cal-foot-link" onClick={() => setView({ brief: monthRef })}>
                      {t('这个月的简报')}
                    </button>
                  ) : null}
                  {showBrief(yearRef) ? (
                    <button type="button" className="cal-foot-link" title={briefTitle(yearRef)} onClick={() => setView({ brief: yearRef })}>
                      {t('{y} 年的简报', { y: ym.y })}
                    </button>
                  ) : null}
                  <button type="button" className="cal-foot-link" onClick={() => setView('export')}>
                    {t('导出…')}
                  </button>
                  <button type="button" className="cal-foot-link" aria-expanded={showSource} onClick={() => setShowSource((v) => !v)}>
                    {t('数据说明')}
                  </button>
                </div>
              </footer>

              {showSource ? (
                <p className="cal-source-note">
                  {t('放假和补班按{country}；其他节日只显示你在设置里标记的，不算放假。', { country: countryLabel(s.mainCountry) })}
                  {t(s.mainCountry === 'CN' ? '中国的放假和调休来自 chinese-days（国务院公布的安排，已含 2027 年）；' : '各国节假日来自 date-holidays；')}
                  {t('农历来自 tyme4ts。')}
                </p>
              ) : null}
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
                  <div className="cal-side-head">
                    <div className="cal-side-title-row">
                      <h3 className="cal-side-h">{fmtDay(sel)}</h3>
                      {sel === todayKey ? <span className="cal-side-today">{t('今天')}</span> : null}
                    </div>
                    <p className="cal-status">
                      {selStatus.kind === 'holiday'
                        ? t('放假：{name}', { name: holidayName(selStatus.label ?? '') }) + (selStatus.tentative ? t('（待官方通知）') : '')
                        : selStatus.kind === 'makeup'
                          ? t('调休上班（{name}）', { name: holidayName(selStatus.label ?? '') })
                          : t(selStatus.workday ? '工作日' : '休息日')}
                      {selLunar.text ? ` · ${selLunar.text}` : ''}
                    </p>
                  </div>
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
        </>
      )}
    </div>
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
