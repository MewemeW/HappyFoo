/** The "today" panel (opened from the right-click menu or the menu-bar paw). */
import { useSyncExternalStore } from 'react';
import { PETS } from '../pets/specs';
import { addDays, daysBetween, fmtDay } from '../engine/dates';
import { FESTIVALS, holidayName, nextFestival } from '../engine/holidays';
import { joinList, t } from '../i18n';
import { eventsOn, shownHolidays, statusOf, todosFor, type Store } from '../engine/store';
import { activeShiftKey, isOvernight } from '../engine/schedule';
import { fmtClock, type Snapshot } from '../engine/brain';
import { Panel } from './hand';
import { TodoEditor } from './fields';
import { holClass, Tag } from './Calendar';

export function Today({ store, st, todayKey, onClose, openCalendar, openDiary }: { store: Store; st: Snapshot; todayKey: string; onClose: () => void; openCalendar: () => void; openDiary: () => void }) {
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const s = data.settings;
  const status = statusOf(data, todayKey);
  const activeKey = activeShiftKey(st.simNow, s.workStart, s.workEnd, (k) => statusOf(data, k).workday);
  const inPrevShift = activeKey !== null && activeKey !== todayKey;
  const todoKey = inPrevShift ? activeKey : todayKey;
  const typed = data.todos[todoKey] ?? [];
  const plan = todosFor(data, todoKey);
  const endLabel = isOvernight(s.workStart, s.workEnd) ? t('次日 {time}', { time: s.workEnd }) : s.workEnd;
  const name = PETS[s.petId].name;

  // the next two weeks: your events, days off, and festival countdowns that have started
  const soon: { key: string; text: string; tag?: string }[] = [];
  for (let i = 1; i <= 14; i++) {
    const k = addDays(todayKey, i);
    for (const e of eventsOn(data, k)) if (e.repeat !== 'workday') soon.push({ key: k, text: `${e.time ? e.time + ' ' : ''}${e.title}`, tag: e.tag });
    const off = statusOf(data, k);
    if (off.kind === 'holiday' && statusOf(data, addDays(k, -1)).kind !== 'holiday') soon.push({ key: k, text: t('{name}放假', { name: holidayName(off.label ?? '') }) });
    if (off.kind === 'makeup') soon.push({ key: k, text: t('调休上班（{name}）', { name: holidayName(off.label ?? '') }) });
  }
  const countdowns = FESTIVALS.filter((f) => s.festivals[f.id].on)
    .map((f) => {
      const k = nextFestival(f.id, todayKey);
      return { label: f.label, n: k ? daysBetween(todayKey, k) : -1 };
    })
    .filter((c) => c.n >= 0 && c.n <= s.festivals[FESTIVALS.find((f) => f.label === c.label)!.id].leadDays);
  const holidays = shownHolidays(data, todayKey);
  const todayEvents = eventsOn(data, todayKey).filter((e) => e.repeat !== 'workday');

  return (
    <Panel
      title={t('今天')}
      sub={`${fmtDay(todayKey)} · ${
        inPrevShift
          ? t('夜班中，{end} 下班', { end: s.workEnd })
          : status.kind === 'holiday'
            ? t('{name}，放假', { name: holidayName(status.label ?? '') })
            : status.kind === 'makeup'
              ? t('调休上班（{name}）', { name: holidayName(status.label ?? '') })
              : status.workday
                ? t('工作日，{end} 下班', { end: endLabel })
                : t('休息日')
      }`}
      onClose={onClose}
      className="today"
    >
      {holidays.length || todayEvents.length ? (
        <ul className="cal-list">
          {holidays.map((h) => (
            <li key={h.name} className={holClass(h)}>
              {holidayName(h.name)}
            </li>
          ))}
          {todayEvents.map((e) => (
            <li key={e.id}>
              <Tag tag={e.tag} />
              {e.time ? `${e.time} ` : ''}
              {e.title}
            </li>
          ))}
        </ul>
      ) : null}

      <section className="today-sec">
        <h3 className="set-sub">{t('下班想做的事')}</h3>
        <TodoEditor saved={typed} onSave={(list) => store.setTodos(todoKey, list)} />
        <p className="tm-note">
          {plan.source === 'workday-events'
            ? t('今天没另外填，下班时会提日历里每个工作日都做的事：{list}。', { list: joinList(plan.list) })
            : plan.source === 'none'
              ? t('没填的话，下班时只提醒时间。')
              : t('下班前 {n} 分钟和下班时会提醒你。', { name, n: s.offLeadMin })}
        </p>
      </section>

      <section className="today-sec">
        <h3 className="set-sub">{t('今天的提醒')}</h3>
        <dl className="tm-stats">
          {s.reminders
            .filter((r) => r.on)
            .map((r) => (
              <div key={r.id} className="stat-row">
                <dt>{r.label}</dt>
                <dd>
                  {t('做了 {n} 次', { n: st.counts[r.id] ?? 0 })}
                  {st.phase === 'work' && st.nextDue[r.id] ? t('，下次 {time}', { time: fmtClock(st.nextDue[r.id]) }) : ''}
                </dd>
              </div>
            ))}
          <div className="stat-row">
            <dt>{t('共同奋战')}</dt>
            <dd>{st.fightMin >= 60 ? t('{h} 小时 {m} 分', { h: Math.floor(st.fightMin / 60), m: st.fightMin % 60 }) : t('{m} 分钟', { m: st.fightMin })}</dd>
          </div>
        </dl>
      </section>

      {soon.length || countdowns.length ? (
        <section className="today-sec">
          <h3 className="set-sub">{t('接下来')}</h3>
          <ul className="cal-list soon">
            {countdowns.map((c) => (
              <li key={c.label} className="fest">
                {c.n === 0 ? t('今天是{name}', { name: holidayName(c.label) }) : t('离 {name} 还有 {n} 天', { name: holidayName(c.label), n: c.n })}
              </li>
            ))}
            {soon.slice(0, 6).map((x, i) => (
              <li key={i}>
                <small>{fmtDay(x.key)}</small>
                <Tag tag={x.tag} />
                {x.text}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="f-row today-foot">
        <button type="button" className="btn" onClick={openCalendar}>
          {t('打开日历')}
        </button>
        <button type="button" className="btn" onClick={openDiary}>
          {t(data.diary[todayKey] ? '看看今天的心情日记' : '写今天的心情日记')}
        </button>
      </div>
    </Panel>
  );
}
