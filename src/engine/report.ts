/**
 * The words for a day's numbers and for a brief, shared by the app, Markdown, PDF and Word, so
 * they always read the same.
 */
import { joinList, t } from '../i18n';
import { fmtDay, fmtMD, fmtMonth, keyToDate } from './dates';
import { holidayName } from './holidays';
import { eventsOn, shownHolidays, todosFor, type AppData, type DayStats, type Mood } from './store';
import { briefRange, type Brief, type BriefRef } from './brief';

const MOOD_ZH: Record<Mood, string> = { 1: '很好', 2: '不错', 3: '一般', 4: '有点累', 5: '低落' };
export const moodName = (m: Mood) => t(MOOD_ZH[m]);
export const dur = (min: number) => (min >= 60 ? t('{h} 小时 {m} 分', { h: Math.floor(min / 60), m: min % 60 }) : t('{m} 分钟', { m: min }));

export interface DayInfo {
  stats: DayStats | null;
  todos: string[];
  /** holidays, festivals and events of the day */
  marks: string[];
}

/** What sits beside a day's diary: its stats (if recorded), plans, holidays and events. */
export function dayInfo(d: AppData, key: string): DayInfo {
  const marks = [
    ...shownHolidays(d, key).map((h) => holidayName(h.name)),
    ...eventsOn(d, key)
      .filter((e) => e.repeat !== 'workday')
      .map((e) => e.title),
  ];
  return { stats: d.stats[key] ?? null, todos: todosFor(d, key).list, marks: [...new Set(marks)] };
}

/** The day's numbers and plans, one short line each. */
export function dayLines(info: DayInfo, today = false): string[] {
  const st = info.stats;
  const done = st?.done.filter((x) => x.n > 0) ?? [];
  const out: string[] = [];
  if (done.length) out.push(done.map((x) => t('{label} {n} 次', { label: x.label, n: x.n })).join(' · '));
  if (st?.fightMin) out.push(t('共同奋战 {d}', { d: dur(st.fightMin) }));
  if (info.todos.length) out.push(t('下班后：{list}', { list: joinList(info.todos) }));
  if (info.marks.length) out.push(t(today ? '今天：{list}' : '这天：{list}', { list: joinList(info.marks) }));
  return out;
}

export const dayTitle = (key: string) => `${keyToDate(key).getFullYear()} · ${fmtDay(key)}`;

export function briefTitle(r: BriefRef): string {
  return r.kind === 'month' ? t('{month} · 月度简报', { month: fmtMonth(r.y, r.m!) }) : t('{y} 年 · 年度简报', { y: r.y });
}

export function briefSpan(b: Brief): string {
  const span = `${fmtMD(b.from)}–${fmtMD(b.to)}`;
  return b.to < briefRange(b.ref)[1] ? t('{span}（到今天）', { span }) : span;
}

/** The brief in a few short sections; empty ones are left out. */
export function briefSections(b: Brief): { h: string; lines: string[] }[] {
  const out: { h: string; lines: string[] }[] = [];
  if (b.written) {
    const each = ([1, 2, 3, 4, 5] as Mood[]).filter((m) => b.moods[m]).map((m) => t('{mood} {n} 天', { mood: moodName(m), n: b.moods[m] }));
    out.push({
      h: t('心情'),
      lines: each.length
        ? [t('写了 {n} 天日记：{list}。', { n: b.written, list: joinList(each) }), t('最多的是"{mood}"。', { mood: moodName(b.top!) })]
        : [t('写了 {n} 天日记。', { n: b.written })],
    });
  } else out.push({ h: t('心情'), lines: [t('这段时间没写日记。')] });
  if (b.health.length) {
    out.push({ h: t('提醒@@brief'), lines: b.health.map((x) => t('{label} {n} 次，平均每个工作日 {avg} 次', x)) });
  }
  if (b.fightMin) {
    const lines = [t('一起奋战了 {d}。', { d: dur(b.fightMin) })];
    if (b.longest) lines.push(t('最长的一天是 {day}：{d}。', { day: fmtDay(b.longest.date), d: dur(b.longest.min) }));
    out.push({ h: t('陪伴'), lines });
  }
  const life: string[] = [];
  if (b.todos.length) life.push(t('下班后想做的事：{list}。', { list: joinList(b.todos.map((x) => t('{name} {n} 次', x))) }));
  if (b.marks.length) life.push(t('这段时间过了：{list}。', { list: joinList(b.marks) }));
  if (life.length) out.push({ h: t('生活'), lines: life });
  return out;
}
