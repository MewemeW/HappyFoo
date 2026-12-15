/**
 * Monthly and yearly briefs: a short look back, worked out from the diary and the day stats each
 * time it is shown (never stored, so a diary written later changes it too).
 */
import { isEn } from '../i18n';
import { PETS } from '../pets/specs';
import { addDays, keyToDate, ymd } from './dates';
import { fillBrief, type BriefTone } from './defaults';
import { holidayName } from './holidays';
import { eventsOn, latest, shownHolidays, statusOf, todosFor, type AppData, type Mood } from './store';

export interface BriefRef {
  kind: 'month' | 'year';
  y: number;
  /** 1-based, for a monthly brief */
  m?: number;
}

export interface Brief {
  ref: BriefRef;
  key: string;
  from: string;
  /** the last day counted: the end of the stretch, or today if it isn't over */
  to: string;
  /** nothing written and nothing recorded: no brief */
  empty: boolean;
  /** days with a diary */
  written: number;
  moods: Record<Mood, number>;
  top: Mood | null;
  /** stats were recorded on at least one day */
  hasStats: boolean;
  health: { label: string; n: number; avg: number }[];
  fightMin: number;
  longest: { date: string; min: number } | null;
  todos: { name: string; n: number }[];
  marks: string[];
  tone: BriefTone;
  line: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

export const briefKey = (r: BriefRef) => (r.kind === 'month' ? `m:${r.y}-${pad(r.m!)}` : `y:${r.y}`);

export function briefRange(r: BriefRef): [string, string] {
  return r.kind === 'month' ? [ymd(r.y, r.m!, 1), ymd(r.y, r.m! + 1, 0)] : [ymd(r.y, 1, 1), ymd(r.y, 12, 31)];
}

/** A stable pick, so the closing line doesn't change every time the brief is opened. */
function stablePick<T>(list: T[], seed: string): T {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0;
  return list[Math.abs(h) % list.length];
}

export function buildBrief(d: AppData, ref: BriefRef, todayKey: string): Brief {
  const [from, end] = briefRange(ref);
  const to = end < todayKey ? end : todayKey;
  const moods: Record<Mood, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const health = new Map<string, { label: string; n: number }>();
  const todos = new Map<string, number>();
  const marks: string[] = [];
  let written = 0;
  let statDays = 0;
  let statWorkdays = 0;
  let fightMin = 0;
  let longest: Brief['longest'] = null;

  for (let k = from; k <= to; k = addDays(k, 1)) {
    const v = latest(d.diary[k]);
    const st = d.stats[k];
    if (v) {
      written++;
      if (v.mood) moods[v.mood]++;
    }
    if (st) {
      statDays++;
      if (statusOf(d, k).workday) statWorkdays++;
      fightMin += st.fightMin;
      if (st.fightMin > 0 && (!longest || st.fightMin > longest.min)) longest = { date: k, min: st.fightMin };
      for (const x of st.done) {
        const h = health.get(x.id) ?? { label: x.label, n: 0 };
        // the most recent name wins
        health.set(x.id, { label: x.label, n: h.n + x.n });
      }
    }
    // plans count only on days the pet was around, or the workday events would fill every day
    if (v || st) for (const p of todosFor(d, k).list) todos.set(p, (todos.get(p) ?? 0) + 1);
    for (const h of shownHolidays(d, k)) marks.push(holidayName(h.name));
    for (const e of eventsOn(d, k)) if (e.repeat !== 'workday') marks.push(e.title);
  }

  // the mood is optional: only days with one count towards the mix
  const moodDays = moods[1] + moods[2] + moods[3] + moods[4] + moods[5];
  const top = moodDays ? ([1, 2, 3, 4, 5] as Mood[]).reduce((a, b) => (moods[b] > moods[a] ? b : a)) : null;
  const good = (moods[1] + moods[2]) / (moodDays || 1);
  const low = (moods[4] + moods[5]) / (moodDays || 1);
  const tone: BriefTone = !moodDays ? 'quiet' : low >= 0.5 ? 'low' : good >= 0.6 ? 'good' : 'mixed';

  const s = d.settings;
  const sp = PETS[s.petId].species;
  const key = briefKey(ref);
  const period = isEn() ? (ref.kind === 'month' ? 'month' : 'year') : ref.kind === 'month' ? '这个月' : '这一年';
  const hours = Math.round(fightMin / 60);
  const said = s.briefLines[tone][sp].filter((x) => x.trim());
  let line: string;
  if (tone === 'quiet' && hours < 1) line = isEn() ? (sp === 'cat' ? 'We got through it together.' : 'We made it through together!') : sp === 'cat' ? '这段时间也一起过来了。' : '这段时间也一起加油了！';
  else line = said.length ? fillBrief(stablePick(said, key), period, hours) : '';

  return {
    ref,
    key,
    from,
    to,
    empty: !written && !statDays,
    written,
    moods,
    top,
    hasStats: statDays > 0,
    health: [...health.values()].filter((h) => h.n > 0).map((h) => ({ ...h, avg: Math.round((h.n / Math.max(1, statWorkdays)) * 10) / 10 })),
    fightMin,
    longest,
    todos: [...todos].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n),
    marks: [...new Set(marks)],
    tone,
    line,
  };
}

/** Briefs switched on in the settings for this kind. */
export const briefOn = (d: AppData, kind: BriefRef['kind']) => (kind === 'month' ? d.settings.briefMonthly : d.settings.briefYearly);

/**
 * Briefs the pet should hand over today: last month's (and, in January, last year's), when they are
 * switched on, not handed over yet and have something in them.
 */
export function dueBriefs(d: AppData, todayKey: string): BriefRef[] {
  const t = keyToDate(todayKey);
  const prev = new Date(t.getFullYear(), t.getMonth() - 1, 1);
  const out: BriefRef[] = [];
  const want = (r: BriefRef) => briefOn(d, r.kind) && !d.briefsSeen.includes(briefKey(r)) && !buildBrief(d, r, todayKey).empty;
  const month: BriefRef = { kind: 'month', y: prev.getFullYear(), m: prev.getMonth() + 1 };
  if (want(month)) out.push(month);
  if (t.getMonth() === 0) {
    const year: BriefRef = { kind: 'year', y: t.getFullYear() - 1 };
    if (want(year)) out.push(year);
  }
  return out;
}

/** The month or year a day falls in, for the calendar's brief links. */
export function refsFor(key: string): { month: BriefRef; year: BriefRef } {
  const t = keyToDate(key);
  return { month: { kind: 'month', y: t.getFullYear(), m: t.getMonth() + 1 }, year: { kind: 'year', y: t.getFullYear() } };
}

