/**
 * Everything the user sets up or writes down, kept on this machine only (Q12).
 * The web prototype keeps it in localStorage; the Tauri app will keep the same JSON in a file.
 */
import { joinList, t, type Lang, type LangPref } from '../i18n';
import { DEFAULT_PET, PETS } from '../pets/specs';
import type { PetId, Pose } from '../pets/types';
import { dayKey, keyToDate, weekday } from './dates';
import { BRIEF_EN, BRIEF_ZH, DEFAULT_CONFIG, DEFAULT_EN, LUNCH_ZH, type BriefLines, type BriefTone, type Config, type Voice } from './defaults';
import { dayStatus, festivalOn, holidaysOn, INTL, markId, type FestivalId } from './holidays';
import { isOvernight } from './schedule';

export interface ReminderSetting {
  id: string;
  label: string;
  everyMin: number;
  on: boolean;
  pose: Pose;
  phrases: Voice;
  /** added by the user (the built-in ones can be renamed and deleted too) */
  custom?: boolean;
}

export type FxScope = 'full' | 'pet' | 'off';
export type ThemePref = 'system' | 'light' | 'dark';
export type { LangPref } from '../i18n';

/** A festival of another country (or a common one like Halloween) you chose to see: shown, never a day off. */
export type MarkMode = 'show' | 'day' | '1d' | '1w';

export interface Settings {
  petId: PetId;
  ink: string;
  workStart: string;
  workEnd: string;
  lunch: [string, string];
  /** 0 = Sunday */
  workdays: number[];
  /** Reminders with the same interval are given together, in one bubble. */
  reminders: ReminderSetting[];
  /** 2: water and getting up share one interval by default (older saves are moved over once) */
  remV?: number;
  /** a nudge to go and eat when the lunch break starts */
  lunchRemind: boolean;
  lunchPhrases: Voice;
  sysNotify: boolean;
  sound: boolean;
  offLeadMin: number;
  offNotice: boolean;
  offText: string;
  offTemplates: Voice;
  countries: string[];
  mainCountry: string;
  /** `${country}:${name}` → how to treat it. Unmarked festivals of other countries are not shown. */
  marked: Record<string, MarkMode>;
  festivals: Record<FestivalId, { on: boolean; leadDays: number }>;
  fxScope: FxScope;
  hideKey: string;
  /** ways to hide, picked in settings: the shortcut, and double-clicking the pet (off by default,
   * so clicking the pet several times in a row shows its reactions instead of hiding it) */
  hideKeyOn: boolean;
  hideDblClick: boolean;
  meetingHide: boolean;
  autostart: boolean;
  checkUpdates: boolean;
  /** light paper or the "night blackboard"; follows the system by default */
  theme: ThemePref;
  /** interface language; follows the system by default */
  lang: LangPref;
  /** keep each day's numbers (reminders done, time worked side by side), whether or not you write the diary */
  recordStats: boolean;
  rememberVisits: boolean;
  /** a short brief on the first workday of each month / of each year */
  briefMonthly: boolean;
  briefYearly: boolean;
  /** how the pet closes a brief, by the mood of that stretch */
  briefLines: BriefLines;
}

export type Repeat = 'none' | 'workday' | 'weekly' | 'monthly' | 'yearly';
export type RemindAt = 'day' | '1d' | '1w';

export interface CalEvent {
  id: string;
  title: string;
  /** first (or only) day, YYYY-MM-DD */
  date: string;
  /** HH:MM, optional */
  time?: string;
  /** an emoji or a colour like '#e5533d' */
  tag?: string;
  repeat: Repeat;
  remind: RemindAt;
  note?: string;
}

export type Mood = 1 | 2 | 3 | 4 | 5;

/** One saved diary: a mood, some words, or both (2026-12-09: the mood is optional). */
export interface DiaryVersion {
  mood: Mood | null;
  note: string;
  savedAt: number;
}

/** A day's diary with every version kept: saving never overwrites, the last one is current. */
export interface DiaryDay {
  date: string;
  versions: DiaryVersion[];
}

/** What the pet noticed on a day, kept apart from the diary. Read-only for the user. */
export interface DayStats {
  date: string;
  /** reminders done, with the name they had that day */
  done: { id: string; label: string; n: number }[];
  fightMin: number;
}

/** The diary entry of the first prototypes: mood, words and the day's numbers in one record. */
interface DiaryEntryV1 {
  date: string;
  mood: Mood;
  note: string;
  done: { label: string; n: number }[];
  fightMin: number;
  savedAt: number;
}

export interface AppData {
  v: 2;
  recentVisit?: { at: number; mood: 'vent' | 'rest'; pet: PetId };
  checkedInOn?: string;
  setupDone: boolean;
  settings: Settings;
  /** today's after-work plans, typed in by hand, per day */
  todos: Record<string, string[]>;
  events: CalEvent[];
  diary: Record<string, DiaryDay>;
  stats: Record<string, DayStats>;
  /** briefs already handed over: `m:2026-11`, `y:2026` */
  briefsSeen: string[];
}

export const MAX_NOTE = 2000;
export const CARD_NOTE = 120;

export const latest = (d: DiaryDay | undefined): DiaryVersion | null => (d?.versions.length ? d.versions[d.versions.length - 1] : null);

const isMood = (m: unknown): m is Mood => m === 1 || m === 2 || m === 3 || m === 4 || m === 5;

/**
 * Reads the diary and the day stats from any saved shape. Old entries (mood, words and numbers in
 * one record) become a diary with one version plus that day's stats.
 */
function normaliseDays(rawDiary: unknown, rawStats: unknown): { diary: Record<string, DiaryDay>; stats: Record<string, DayStats> } {
  const diary: Record<string, DiaryDay> = {};
  const stats: Record<string, DayStats> = {};
  if (rawStats && typeof rawStats === 'object') {
    for (const [k, v] of Object.entries(rawStats as Record<string, DayStats>)) {
      if (v && Array.isArray(v.done)) stats[k] = { date: k, done: v.done.filter((x) => x && typeof x.label === 'string'), fightMin: Number(v.fightMin) || 0 };
    }
  }
  if (rawDiary && typeof rawDiary === 'object') {
    for (const [k, v] of Object.entries(rawDiary as Record<string, DiaryDay | DiaryEntryV1>)) {
      if (!v || typeof v !== 'object') continue;
      if ('versions' in v && Array.isArray(v.versions)) {
        const versions = v.versions
          .filter((x) => x && (isMood(x.mood) || String(x.note ?? '').trim()))
          .map((x) => ({ mood: isMood(x.mood) ? x.mood : null, note: String(x.note ?? '').slice(0, MAX_NOTE), savedAt: Number(x.savedAt) || 0 }));
        if (versions.length) diary[k] = { date: k, versions };
      } else if ('mood' in v && isMood(v.mood)) {
        diary[k] = { date: k, versions: [{ mood: v.mood, note: String(v.note ?? ''), savedAt: Number(v.savedAt) || 0 }] };
        if (!stats[k] && Array.isArray(v.done)) stats[k] = { date: k, done: v.done.map((x) => ({ id: x.label, label: x.label, n: x.n })), fightMin: Number(v.fightMin) || 0 };
      }
    }
  }
  return { diary, stats };
}

export const DEFAULT_SETTINGS: Settings = {
  petId: DEFAULT_PET,
  ink: '#2E6BD1',
  workStart: DEFAULT_CONFIG.workStart,
  workEnd: DEFAULT_CONFIG.workEnd,
  lunch: [...DEFAULT_CONFIG.lunch],
  workdays: [...DEFAULT_CONFIG.workdays],
  reminders: DEFAULT_CONFIG.reminders.map((r) => ({ ...r, on: true, phrases: { cat: [...r.phrases.cat], dog: [...r.phrases.dog] } })),
  remV: 2,
  lunchRemind: true,
  lunchPhrases: { cat: [...LUNCH_ZH.cat], dog: [...LUNCH_ZH.dog] },
  sysNotify: false,
  sound: false,
  offLeadMin: DEFAULT_CONFIG.offLeadMin,
  offNotice: true,
  offText: '',
  offTemplates: { cat: [...DEFAULT_CONFIG.offTemplates.cat], dog: [...DEFAULT_CONFIG.offTemplates.dog] },
  countries: ['CN'],
  mainCountry: 'CN',
  marked: {},
  festivals: {
    christmas: { on: true, leadDays: 30 },
    newyear: { on: true, leadDays: 7 },
    cny: { on: true, leadDays: 30 },
  },
  fxScope: 'full',
  hideKey: 'Ctrl+Alt+H',
  hideKeyOn: true,
  hideDblClick: false,
  meetingHide: false,
  autostart: true,
  checkUpdates: true,
  theme: 'system',
  lang: 'system',
  recordStats: true,
  rememberVisits: true,
  briefMonthly: true,
  briefYearly: true,
  briefLines: copyLines(BRIEF_ZH),
};

function copyLines(l: BriefLines): BriefLines {
  const v = (x: Voice) => ({ cat: [...x.cat], dog: [...x.dog] });
  return { good: v(l.good), mixed: v(l.mixed), low: v(l.low), quiet: v(l.quiet) };
}

const KEY = 'hf-data-v1';

function legacy(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Fills in anything missing (older saves, hand-edited or imported files) from the defaults. */
export function normaliseSettings(s: Partial<Settings> | undefined): Settings {
  const d = DEFAULT_SETTINGS;
  const out: Settings = { ...d, ...(s ?? {}) };
  if (!(out.petId in PETS)) out.petId = d.petId;
  if (!['system', 'light', 'dark'].includes(out.theme)) out.theme = d.theme;
  if (!['system', 'zh', 'en'].includes(out.lang)) out.lang = d.lang;
  if (!Array.isArray(out.lunch) || out.lunch.length !== 2) out.lunch = [...d.lunch];
  if (!Array.isArray(out.workdays)) out.workdays = [...d.workdays];
  // an empty list is allowed: every reminder, built-in ones included, can be deleted
  if (!Array.isArray(out.reminders)) out.reminders = d.reminders;
  if ((s?.remV ?? 1) < 2) {
    // the old defaults were water every 45 and getting up every 60; untouched, they now share 45
    const drink = out.reminders.find((r) => r.id === 'drink');
    const walk = out.reminders.find((r) => r.id === 'walk');
    if (drink?.everyMin === 45 && walk?.everyMin === 60) out.reminders = out.reminders.map((r) => (r === walk ? { ...r, everyMin: 45 } : r));
    out.remV = 2;
  }
  if (!Array.isArray(out.countries) || !out.countries.length) out.countries = [...d.countries];
  if (!out.countries.includes(out.mainCountry)) out.mainCountry = out.countries[0];
  out.festivals = { ...d.festivals, ...(s?.festivals ?? {}) };
  if (!out.marked || typeof out.marked !== 'object') out.marked = {};
  out.lunchPhrases = { ...d.lunchPhrases, ...(s?.lunchPhrases ?? {}) };
  out.offTemplates = { ...d.offTemplates, ...(s?.offTemplates ?? {}) };
  const bl = (s?.briefLines ?? {}) as Partial<BriefLines>;
  out.briefLines = { good: { ...d.briefLines.good, ...bl.good }, mixed: { ...d.briefLines.mixed, ...bl.mixed }, low: { ...d.briefLines.low, ...bl.low }, quiet: { ...d.briefLines.quiet, ...bl.quiet } };
  return out;
}

/**
 * When the interface language changes, words still at the other language's defaults (reminder
 * names and phrases, lunch and off-work lines) switch to this language's defaults. Anything you
 * have changed yourself stays as you wrote it. Returns the same object when nothing changes.
 */
export function localizeSettings(s: Settings, lang: Lang): Settings {
  const zhRem = new Map(DEFAULT_CONFIG.reminders.map((r) => [r.id, r]));
  const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
  const swapVoice = (v: Voice, zh: Voice, en: Voice): Voice => {
    const [from, to] = lang === 'en' ? [zh, en] : [en, zh];
    const cat = sameList(v.cat, from.cat) ? [...to.cat] : v.cat;
    const dog = sameList(v.dog, from.dog) ? [...to.dog] : v.dog;
    return cat === v.cat && dog === v.dog ? v : { cat, dog };
  };
  let changed = false;
  const reminders = s.reminders.map((r) => {
    const zh = zhRem.get(r.id);
    const en = DEFAULT_EN.reminders[r.id];
    if (!zh || !en) return r;
    const [from, to] = lang === 'en' ? [zh, en] : [en, zh];
    const label = r.label === from.label ? to.label : r.label;
    const phrases = swapVoice(r.phrases, zh.phrases, en.phrases);
    if (label === r.label && phrases === r.phrases) return r;
    changed = true;
    return { ...r, label, phrases };
  });
  const lunchPhrases = swapVoice(s.lunchPhrases, LUNCH_ZH, DEFAULT_EN.lunchPhrases);
  const offTemplates = swapVoice(s.offTemplates, DEFAULT_CONFIG.offTemplates, DEFAULT_EN.offTemplates);
  if (lunchPhrases !== s.lunchPhrases || offTemplates !== s.offTemplates) changed = true;
  let briefLines = s.briefLines;
  for (const tone of ['good', 'mixed', 'low', 'quiet'] as BriefTone[]) {
    const v = swapVoice(briefLines[tone], BRIEF_ZH[tone], BRIEF_EN[tone]);
    if (v !== briefLines[tone]) {
      briefLines = { ...briefLines, [tone]: v };
      changed = true;
    }
  }
  return changed ? { ...s, reminders, lunchPhrases, offTemplates, briefLines } : s;
}

function fresh(): AppData {
  // carry over the pet and line colour picked in the batch-1 prototype
  const pet = legacy('hf-pet');
  const ink = legacy('hf-ink');
  return {
    v: 2,
    setupDone: false,
    settings: normaliseSettings({ ...(pet && pet in PETS ? { petId: pet as PetId } : {}), ...(ink ? { ink } : {}) }),
    todos: {},
    events: [],
    diary: {},
    stats: {},
    briefsSeen: [],
  };
}

function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const d = JSON.parse(raw) as AppData;
    return { ...fresh(), ...d, v: 2, settings: normaliseSettings(d.settings), ...normaliseDays(d.diary, d.stats), briefsSeen: Array.isArray(d.briefsSeen) ? d.briefsSeen : [] };
  } catch {
    return fresh();
  }
}

export class Store {
  private data: AppData = load();
  private listeners = new Set<() => void>();

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  getSnapshot = () => this.data;

  private commit(next: AppData) {
    if (!next.settings.rememberVisits) next = { ...next, recentVisit: undefined, checkedInOn: undefined };
    this.data = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable: keep it in memory */
    }
    this.listeners.forEach((f) => f());
  }

  get settings() {
    return this.data.settings;
  }

  /** Swaps untouched default words to the interface language (see localizeSettings). */
  localizeDefaults(lang: Lang) {
    const next = localizeSettings(this.data.settings, lang);
    if (next !== this.data.settings) this.commit({ ...this.data, settings: next });
  }

  remember(mood: 'rest' | 'vent', at: number) {
    if (!this.settings.rememberVisits || this.data.checkedInOn === dayKey(at)) return;
    this.commit({ ...this.data, recentVisit: { mood, at, pet: this.settings.petId } });
  }

  checkIn(now: number, ask = false) {
    const m = this.data.recentVisit;
    const today = dayKey(now);
    if (m && (now < m.at || now - m.at >= 6 * 3600000 || dayKey(m.at) !== today || !this.settings.rememberVisits)) {
      this.commit({ ...this.data, recentVisit: undefined, checkedInOn: undefined });
    } else if (m && ask && m.pet === this.settings.petId && now - m.at >= 30 * 60000 && this.data.checkedInOn !== today) {
      this.commit({ ...this.data, recentVisit: undefined, checkedInOn: today });
      return m.mood;
    } else if (this.data.checkedInOn && this.data.checkedInOn !== today) {
      this.commit({ ...this.data, checkedInOn: undefined });
    }
  }

  setSettings(patch: Partial<Settings>) {
    this.commit({ ...this.data, settings: { ...this.data.settings, ...patch } });
  }

  finishSetup(settings: Settings, todayKey: string, todos: string[]) {
    this.commit({ ...this.data, setupDone: true, settings, todos: { ...this.data.todos, [todayKey]: todos } });
  }

  setTodos(key: string, list: string[]) {
    const todos = { ...this.data.todos, [key]: list };
    if (!list.length) delete todos[key];
    this.commit({ ...this.data, todos });
  }

  saveEvent(ev: CalEvent) {
    const events = this.data.events.some((e) => e.id === ev.id) ? this.data.events.map((e) => (e.id === ev.id ? ev : e)) : [...this.data.events, ev];
    this.commit({ ...this.data, events });
  }

  deleteEvent(id: string) {
    this.commit({ ...this.data, events: this.data.events.filter((e) => e.id !== id) });
  }

  /** Saves a new version of a day's diary; earlier versions are kept. Unchanged words and mood add nothing, nor does an empty one. */
  saveDiary(date: string, mood: Mood | null, note: string, now: number) {
    const day = this.data.diary[date];
    const last = latest(day);
    const text = note.trim().slice(0, MAX_NOTE);
    if (!mood && !text) return;
    if (last && last.mood === mood && last.note === text) return;
    const versions = [...(day?.versions ?? []), { mood, note: text, savedAt: now }];
    this.commit({ ...this.data, diary: { ...this.data.diary, [date]: { date, versions } } });
  }

  /**
   * Adds a few words to the end of a day's diary, a blank line after what is there (the quick box
   * next to the pet). A mood picked replaces the day's mood; none keeps it. Saved as a new version.
   */
  appendDiary(date: string, mood: Mood | null, more: string, now: number) {
    const last = latest(this.data.diary[date]);
    const add = more.trim();
    const note = last?.note && add ? `${last.note}\n\n${add}` : last?.note || add;
    this.saveDiary(date, mood ?? last?.mood ?? null, note, now);
  }

  /** Brings an old version back, as a new version, so nothing is lost. */
  restoreDiary(date: string, index: number, now: number) {
    const v = this.data.diary[date]?.versions[index];
    if (v) this.saveDiary(date, v.mood, v.note, now);
  }

  /** The day's numbers, written as they change (only while recording is on). */
  saveStats(st: DayStats) {
    if (!this.data.settings.recordStats) return;
    const old = this.data.stats[st.date];
    if (old && old.fightMin === st.fightMin && JSON.stringify(old.done) === JSON.stringify(st.done)) return;
    this.commit({ ...this.data, stats: { ...this.data.stats, [st.date]: st } });
  }

  clearStats() {
    this.commit({ ...this.data, stats: {} });
  }

  markBriefSeen(key: string) {
    if (!this.data.briefsSeen.includes(key)) this.commit({ ...this.data, briefsSeen: [...this.data.briefsSeen, key] });
  }

  deleteDiary(date: string) {
    const diary = { ...this.data.diary };
    delete diary[date];
    this.commit({ ...this.data, diary });
  }

  /** Settings, calendar events and plans: one file to carry to a new computer. */
  exportConfig(now: number): string {
    const { settings, events, todos } = this.data;
    return JSON.stringify({ app: 'HappyFoo', kind: 'config', v: 1, exportedAt: new Date(now).toISOString(), settings, events, todos }, null, 2);
  }

  /** Everything including the diary. */
  exportAll(now: number): string {
    return JSON.stringify({ app: 'HappyFoo', kind: 'backup', exportedAt: new Date(now).toISOString(), ...this.data, recentVisit: undefined, checkedInOn: undefined }, null, 2);
  }

  /** Reads an exported file without applying it, so the user can see what it holds first. */
  static parseImport(text: string): { ok: true; data: Partial<AppData>; summary: string } | { ok: false; error: string } {
    let j: Record<string, unknown>;
    try {
      j = JSON.parse(text);
    } catch {
      return { ok: false, error: t('这不是一个 JSON 文件。') };
    }
    if (j?.app !== 'HappyFoo' || (j.kind !== 'config' && j.kind !== 'backup')) return { ok: false, error: t('这不是 HappyFoo 导出的文件。') };
    const settings = normaliseSettings(j.settings as Partial<Settings>);
    const events = Array.isArray(j.events) ? (j.events as CalEvent[]).filter((e) => e && typeof e.title === 'string' && typeof e.date === 'string') : [];
    const todos = j.todos && typeof j.todos === 'object' ? (j.todos as Record<string, string[]>) : {};
    const days = j.kind === 'backup' ? normaliseDays(j.diary, j.stats) : undefined;
    const to = isOvernight(settings.workStart, settings.workEnd) ? t('次日 {time}', { time: settings.workEnd }) : settings.workEnd;
    const parts = [t('设置（{pet}，{from}–{to}）', { pet: PETS[settings.petId].name, from: settings.workStart, to }), t('{n} 个日历事件', { n: events.length })];
    if (days) parts.push(t('{n} 篇心情日记', { n: Object.keys(days.diary).length }), t('{n} 天的统计', { n: Object.keys(days.stats).length }));
    return { ok: true, data: { settings, events, todos, ...(days ?? {}) }, summary: joinList(parts) };
  }

  applyImport(d: Partial<AppData>) {
    this.commit({ ...this.data, ...d, setupDone: true, settings: normaliseSettings(d.settings) });
  }

  clearAll() {
    try {
      localStorage.removeItem(KEY);
      localStorage.removeItem('hf-pet');
      localStorage.removeItem('hf-ink');
    } catch {
      /* ignore */
    }
    this.commit({ ...fresh(), settings: normaliseSettings({}) });
  }
}

// ---------- derived facts (pure, so the engine and the UI agree) ----------

export function statusOf(d: AppData, key: string) {
  return dayStatus(key, d.settings.mainCountry, d.settings.workdays);
}

export interface ShownHoliday {
  name: string;
  /** a day off for you (main country) */
  off: boolean;
  /** HappyFoo's own festival (Christmas, New Year, Chinese New Year) */
  fest?: boolean;
  /** pet reminder for a marked festival */
  mode?: MarkMode;
}

/**
 * What the calendar shows on a day: every holiday of your main country (days off), HappyFoo's
 * festivals you switched on, and festivals of other countries only if you marked them — those
 * are display-only (or reminded, if you asked), never a day off. Same name shows once.
 */
export function shownHolidays(d: AppData, key: string): ShownHoliday[] {
  const s = d.settings;
  const out: ShownHoliday[] = holidaysOn(key, [s.mainCountry]).map((h) => ({ name: h.name, off: h.off }));
  const f = festivalOn(key);
  if (f && s.festivals[f.id].on) {
    const same = out.find((h) => h.name === f.label || (f.id === 'cny' && h.name === '春节'));
    if (same) same.fest = true;
    else out.push({ name: f.label, off: false, fest: true });
  }
  const others = [...s.countries.filter((c) => c !== s.mainCountry), INTL];
  for (const h of holidaysOn(key, others)) {
    const mode = s.marked[markId(h.country, h.name)];
    if (!mode) continue;
    const same = out.find((x) => x.name === h.name);
    if (same) same.mode ??= mode;
    else out.push({ name: h.name, off: false, mode });
  }
  return out;
}

export function occursOn(ev: CalEvent, key: string, isWorkday: (k: string) => boolean): boolean {
  if (key < ev.date) return false;
  if (key === ev.date) return ev.repeat !== 'workday' || isWorkday(key);
  const a = keyToDate(ev.date);
  const b = keyToDate(key);
  switch (ev.repeat) {
    case 'none':
      return false;
    case 'workday':
      return isWorkday(key);
    case 'weekly':
      return weekday(key) === weekday(ev.date);
    case 'monthly':
      return a.getDate() === b.getDate();
    case 'yearly':
      return a.getDate() === b.getDate() && a.getMonth() === b.getMonth();
  }
}

export function eventsOn(d: AppData, key: string): CalEvent[] {
  const wd = (k: string) => statusOf(d, k).workday;
  return d.events.filter((e) => occursOn(e, key, wd)).sort((x, y) => (x.time ?? '99').localeCompare(y.time ?? '99'));
}

export type TodoSource = 'today' | 'workday-events' | 'none';

/**
 * Today's after-work plans (Q6, Q19): what you typed in for today; else calendar events that
 * repeat every workday; else nothing (the off-work notice then only mentions the time).
 * Never picked at random.
 */
export function todosFor(d: AppData, key: string): { list: string[]; source: TodoSource } {
  const typed = (d.todos[key] ?? []).filter(Boolean);
  if (typed.length) return { list: typed, source: 'today' };
  if (statusOf(d, key).workday) {
    const daily = d.events.filter((e) => e.repeat === 'workday' && key >= e.date).map((e) => e.title);
    if (daily.length) return { list: daily, source: 'workday-events' };
  }
  return { list: [], source: 'none' };
}

/** Engine settings, built from what the user chose. */
export function toConfig(s: Settings): Config {
  return {
    ...DEFAULT_CONFIG,
    workStart: s.workStart,
    workEnd: s.workEnd,
    lunch: s.lunch,
    workdays: s.workdays,
    offLeadMin: s.offLeadMin,
    reminders: s.reminders.filter((r) => r.on && r.everyMin > 0),
    offTemplates: s.offTemplates,
    offNotice: s.offNotice,
    offText: s.offText,
    todos: [],
  };
}

export function newId() {
  return Math.random().toString(36).slice(2, 10);
}
