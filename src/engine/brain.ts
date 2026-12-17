import type { Touch } from './touch';
import { invitations, pastime, visit, type Visit } from './companionship';
import type { Pose, Species } from '../pets/types';
import type { Clock, SimClock } from './clock';
import { addDays, dayKey, fmtDay, keyToDate } from './dates';
import { fillPlans, hm, lines as L, pick, talk, type Config, type TalkTime } from './defaults';
import { isEn, joinList } from '../i18n';
import { eventsOn, shownHolidays, statusOf, toConfig, todosFor, type Settings, type Store } from './store';
import { countdownLine, festGreet, festOk, festiveOn } from './festive';
import { holidayName } from './holidays';
import type { FestivalId } from './holidays';
import { briefKey, dueBriefs, type BriefRef } from './brief';
import { lunchWindow, shiftGraceMs, shiftKey, shiftWindow } from './schedule';

export interface BubbleBtn {
  id: string;
  label: string;
}

export interface Action {
  visit?: Visit;
  touch?: Touch;
  kind: 'reminder' | 'offwork-pre' | 'offwork' | 'fish' | 'react' | 'together' | 'sleep' | 'event' | 'lunch' | 'festival' | 'chat' | 'update';
  pose: Pose;
  lines?: string[];
  buttons?: BubbleBtn[];
  sign?: string;
  endsAtReal?: number;
  /** clock time (ms) after which this bubble is stale: it is taken down, or dropped from the queue, unanswered */
  expiresAt?: number;
  /** the health reminders this bubble covers: all those sharing one interval */
  reminderIds?: string[];
  /** their shared interval (minutes), which is also the key of their schedule */
  reminderEvery?: number;
  /** update release info for kind === 'update' */
  update?: {
    version: string;
    url: string;
    canInstall?: boolean;
    phase?: 'prompt' | 'downloading' | 'installing' | 'error';
    progress?: number | null;
  };
  /** shift start date (YYYY-MM-DD) for off-work notices, so late dismissal still opens that shift's diary */
  shiftDay?: string;
  /** a click on the pet: how worked up it is (1 = first poke … 4 = had enough), and which poke
   * this is, so a new poke at the same level plays the reaction again from the start */
  poke?: { level: PokeLevel; n: number };
}

export type PokeLevel = 1 | 2 | 3 | 4;

/** Pokes counted together until the pet is left alone this long (ms). */
const POKE_RESET_MS = 8000;
/** How long each poke reaction lasts (ms): a look, a hop, a longer mood, then a long sulk or flop. */
const POKE_MS = { cat: [2400, 1500, 3400, 6000], dog: [2400, 1500, 4800, 6000] } as const;


export type Phase = 'work' | 'lunch' | 'before' | 'off' | 'night' | 'weekend';

export interface LogItem {
  t: number;
  text: string;
}

export interface Snapshot {
  simNow: number;
  phase: Phase;
  pose: Pose;
  action: Action | null;
  hidden: boolean;
  streakMin: number;
  fightMin: number;
  counts: Record<string, number>;
  /** per reminder id; reminders sharing an interval share a time */
  nextDue: Record<string, number>;
  log: LogItem[];
  bootToken: number;
  simWorking: boolean;
  queued: number;
  /** the day whose mood-diary card should show (after the off-work notice), or null */
  diaryDue: string | null;
  /** briefs the pet is holding out (last month's, and in January last year's) */
  briefsDue: BriefRef[];
  /** what the pet wears: a festival in its last 7 days (or the time machine's choice) */
  dress: FestivalId | null;
  /** the festival effect to play; a new token plays it again */
  fx: { id: FestivalId; token: number } | null;
}

const later = () => (isEn() ? 'In 10 min' : '10 分钟后');
const reminderBtns = (): BubbleBtn[] => [
  { id: 'done', label: isEn() ? 'Done' : '做了' },
  { id: 'later', label: later() },
  { id: 'skip', label: isEn() ? 'Skip' : '跳过' },
];

const MIN = 60_000;
/** The "off work soon" notice waits this long for 知道了; after that the moment has passed and it goes away. */
const PRE_ACK_MS = 5 * MIN;
/** Without input for longer than this during work, reminder timers pause and restart on return (§4). */
const LONG_IDLE_MS = 15 * MIN;

/** Action kinds that represent user-facing reminders/notices eligible for system notification & chime. */
export const ALERT_KINDS: ReadonlySet<Action['kind']> = new Set([
  'reminder',
  'lunch',
  'offwork-pre',
  'offwork',
  'event',
  'festival',
  'together',
]);

/** Health reminders that share an interval are given together, so they are scheduled by it. */
const groupKey = (everyMin: number) => `every-${everyMin}`;

export function fmtDuration(ms: number) {
  const m = Math.floor(ms / MIN);
  const h = Math.floor(m / 60);
  if (isEn()) return h > 0 ? `${h} h ${m % 60} min` : `${m} min`;
  return h > 0 ? `${h} 小时 ${m % 60} 分` : `${m} 分钟`;
}

export function fmtClock(t: number) {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * Decides what the pet is doing. Pure TypeScript with no DOM rendering, so the same engine can
 * run inside the Tauri app later; only the clock differs.
 */
export class Brain {
  private action: Action | null = null;
  private queue: Action[] = [];
  private manualHidden = false;
  private meetingHidden = false;
  private locked = false;
  private fullscreen = false;
  private longIdle = false;
  private busy = false;
  private nextMoment = performance.now() + 45000 + Math.random() * 30000;
  private secondMoment = false;
  private pokeN = 0;
  private pokeAt = -Infinity;
  private lastPokeLine = '';
  private due: Record<string, number> = {};
  private counts: Record<string, number> = {};
  private preDone = false;
  private offDone = false;
  /** today's lunch nudge has been given (or its time had passed when the day was planned) */
  private lunchDone = false;
  /** "10 minutes later" / another bubble is up: not before this time */
  private lunchSnooze = 0;
  private fishAt = 0;
  /** when the pet next says something on its own during work */
  private chatAt = 0;
  private tiredPrompted = false;
  private streak = 0;
  private fight = 0;
  private lastSim: number;
  private lastInputReal = -1e9;
  /** last time the user was active (or work/unlock started), for detecting >15 min idle */
  private lastActiveReal: number;
  private simWorking = false;
  /** YYYY-MM-DD of the current shift-day (stays on the shift's start date across midnight for overnight shifts) */
  private shiftDay = '';
  /** YYYY-MM-DD of the last wake/startup walk-in, so onWake() fires at most once per shift-day */
  private wakeDay = '';
  /** the phase at the last tick: reminder timers restart when work (re)starts, after the morning or lunch */
  private lastPhase: Phase | null = null;
  private log: LogItem[] = [];
  private bootToken = 1;
  private species: Species = 'cat';
  private listeners = new Set<() => void>();
  private alertListeners = new Set<(action: Action) => void>();
  private openUrlListeners = new Set<(url: string) => void>();
  private installUpdateListeners = new Set<() => void>();
  private updateNotified = false;
  private dismissedUpdates = new Set<string>();
  private snap!: Snapshot;
  private timer?: number;
  private cfgCache?: { s: Settings; c: Config };
  /** calendar reminders fire when their time falls in (eventCheckedTo, now] */
  private eventCheckedTo: number;
  private eventsFired = new Set<string>();
  private diaryDue: string | null = null;
  private briefs: BriefRef[] = [];
  /** the day whose briefs have been looked for */
  private briefChecked = '';
  /** the whole minutes of side-by-side work last written to the store */
  private fightSaved = 0;
  /** the day whose festival countdown / greeting has been given */
  private festDone = '';
  private fx: { id: FestivalId; token: number } | null = null;
  /** time machine: try an outfit on (undefined = follow the calendar) */
  private dressOverride: FestivalId | null | undefined = undefined;

  constructor(private clock: Clock, private store: Store) {
    const now = clock.now();
    this.eventCheckedTo = now;
    this.lastSim = now;
    this.lastActiveReal = performance.now();
    this.shiftDay = this.shiftKey(now);
    this.wakeDay = this.shiftDay;
    try {
      const dismissed = typeof localStorage !== 'undefined' ? localStorage.getItem('hf-dismissed-update') : null;
      if (dismissed) this.dismissedUpdates.add(dismissed);
    } catch {
      /* storage unavailable */
    }
    this.resetDay();
    this.reschedule(now);
    this.addLog(now, '开机，HappyFoo 启动');
    this.build();
  }

  // ---------- subscription ----------
  start() {
    if (!this.timer) this.timer = window.setInterval(() => this.tick(), 200);
  }
  stop() {
    window.clearInterval(this.timer);
    this.timer = undefined;
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  onAlert = (fn: (action: Action) => void) => {
    this.alertListeners.add(fn);
    return () => {
      this.alertListeners.delete(fn);
    };
  };
  onOpenUrl = (fn: (url: string) => void) => {
    this.openUrlListeners.add(fn);
    return () => {
      this.openUrlListeners.delete(fn);
    };
  };
  onInstallUpdate = (fn: () => void) => {
    this.installUpdateListeners.add(fn);
    return () => {
      this.installUpdateListeners.delete(fn);
    };
  };
  getSnapshot = () => this.snap;
  private emit() {
    this.build();
    this.listeners.forEach((f) => f());
  }
  private notifyIfAlert(a: Action | null) {
    if (!a || !ALERT_KINDS.has(a.kind) || !a.lines?.length) return;
    if (this.isHidden() || this.fullscreen || this.locked) return;
    this.alertListeners.forEach((f) => f(a));
  }
  private resetHealthTimers(now: number) {
    for (const every of this.groups().keys()) this.due[groupKey(every)] = now + every * MIN;
  }
  private deferAmbientTimers(now: number, real = performance.now()) {
    if (now >= this.fishAt) this.fishAt = now + this.randFish();
    if (now >= this.chatAt) this.chatAt = now + this.randChat();
    if (real >= this.nextMoment) this.nextMoment = real + 60000 + Math.random() * 60000;
  }
  private isQuiet() {
    return this.isHidden() || this.fullscreen || this.locked;
  }
  /** Takes down (or drops from the queue) bubbles whose moment has passed without an answer. */
  private dropStale(now: number) {
    const stale = (a: Action) => a.expiresAt !== undefined && now >= a.expiresAt;
    if (this.action && stale(this.action)) {
      if (this.action.kind === 'offwork-pre') this.addLog(now, '下班倒计时没点「知道了」，已过时');
      this.action = null;
    }
    const before = this.queue.length;
    this.queue = this.queue.filter((a) => !stale(a));
    if (this.queue.length !== before) this.addLog(now, '过时的提醒不再补发');
  }
  private flushQueue() {
    this.dropStale(this.clock.now());
    if (this.busy || this.isQuiet() || this.action || !this.queue.length) return;
    const next = this.queue.shift()!;
    this.action = next;
    this.notifyIfAlert(next);
  }

  /**
   * Engine settings follow the store. Reminders are scheduled per interval: one moved onto an
   * interval another already uses joins that one's schedule; a new interval starts counting now.
   */
  get cfg(): Config {
    const s = this.store.getSnapshot().settings;
    if (this.cfgCache?.s !== s) {
      const prev = this.cfgCache?.c;
      const c = toConfig(s);
      this.cfgCache = { s, c };
      const now = this.clock.now();
      const keep: Record<string, number> = {};
      for (const every of this.groups(c).keys()) keep[groupKey(every)] = this.due[groupKey(every)] ?? now + every * MIN;
      this.due = keep;
      if (prev) this.syncSchedule(now, prev, c);
    }
    return this.cfgCache.c;
  }

  /** Re-syncs off-work and lunch flags when the user edits work or break hours while running. */
  private syncSchedule(now: number, prev: Config, next: Config) {
    const prevKey = shiftKey(now, prev.workStart, prev.workEnd);
    const nextKey = shiftKey(now, next.workStart, next.workEnd);
    const prevShift = shiftWindow(prevKey, prev.workStart, prev.workEnd);
    const nextShift = shiftWindow(nextKey, next.workStart, next.workEnd);
    if (prevShift?.end !== nextShift?.end) {
      this.preDone = nextShift ? now >= nextShift.end : true;
      this.offDone = nextShift ? now >= nextShift.end + MIN : true;
    }
    const prevLunch = lunchWindow(prevKey, prev.workStart, prev.workEnd, prev.lunch);
    const nextLunch = lunchWindow(nextKey, next.workStart, next.workEnd, next.lunch);
    if (prevLunch?.start !== nextLunch?.start) {
      this.lunchDone = nextLunch ? now >= nextLunch.start : true;
      this.lunchSnooze = 0;
    }
  }

  /** The reminders that are on, by interval, in the order they are listed in the settings. */
  private groups(c: Config = this.cfg) {
    const out = new Map<number, string[]>();
    for (const r of c.reminders) out.set(r.everyMin, [...(out.get(r.everyMin) ?? []), r.id]);
    return out;
  }

  // ---------- time helpers ----------
  private shiftKey(now: number, c: Config = this.cfg) {
    return shiftKey(now, c.workStart, c.workEnd);
  }
  /** Holidays and China's make-up workdays count, not just the weekday (Q4). */
  private isWorkdayKey(key: string) {
    return statusOf(this.store.getSnapshot(), key).workday;
  }
  phase(now: number): Phase {
    const cfg = this.cfg;
    const sKey = this.shiftKey(now, cfg);
    const shift = shiftWindow(sKey, cfg.workStart, cfg.workEnd);
    const shiftWorkday = this.isWorkdayKey(sKey);
    if (shift && shiftWorkday && now >= shift.start && now < shift.end) {
      const lunch = lunchWindow(sKey, cfg.workStart, cfg.workEnd, cfg.lunch);
      if (lunch && now >= lunch.start && now < lunch.end) return 'lunch';
      return 'work';
    }
    const d = new Date(now);
    const m = d.getHours() * 60 + d.getMinutes();
    if (m >= 22 * 60 || m < 7 * 60) return 'night';
    const today = dayKey(now);
    if (sKey !== today) {
      if (shift && shiftWorkday && now >= shift.end) return 'off';
      return this.isWorkdayKey(today) ? 'before' : 'weekend';
    }
    if (!shiftWorkday) return 'weekend';
    if (!shift) return 'before';
    if (now < shift.start) return 'before';
    return 'off';
  }

  private resetDay(key = this.shiftKey(this.clock.now())) {
    // the day's numbers come back from the store, so restarting (or the time machine) keeps them
    const saved = this.store.getSnapshot().stats[key];
    this.counts = Object.fromEntries(this.cfg.reminders.map((r) => [r.id, 0]));
    for (const x of saved?.done ?? []) this.counts[x.id] = x.n;
    this.fight = (saved?.fightMin ?? 0) * MIN;
    this.fightSaved = saved?.fightMin ?? 0;
    this.streak = 0;
    this.diaryDue = null;
  }

  /** Writes today's numbers to the store, which keeps them apart from the diary (and not at all while recording is off). */
  private saveStats(now: number) {
    const all = this.store.getSnapshot().settings.reminders;
    const fightMin = Math.floor(this.fight / MIN);
    const done = Object.entries(this.counts)
      .filter(([id, n]) => n > 0 || all.some((r) => r.id === id && r.on))
      .map(([id, n]) => ({ id, label: all.find((r) => r.id === id)?.label ?? (id === 'walk' ? (isEn() ? 'Get up and walk' : '起身走走') : id), n }));
    if (!fightMin && !done.some((x) => x.n > 0)) return;
    this.fightSaved = fightMin;
    this.store.saveStats({ date: this.shiftKey(now), done, fightMin });
  }
  private reschedule(now: number) {
    const cfg = this.cfg;
    this.due = {};
    for (const every of this.groups(cfg).keys()) this.due[groupKey(every)] = now + every * MIN;
    const sKey = this.shiftKey(now, cfg);
    const shift = shiftWindow(sKey, cfg.workStart, cfg.workEnd);
    this.preDone = shift ? now >= shift.end : true;
    this.offDone = shift ? now >= shift.end + MIN : true;
    const lunch = lunchWindow(sKey, cfg.workStart, cfg.workEnd, cfg.lunch);
    this.lunchDone = lunch ? now >= lunch.start : true;
    this.lunchSnooze = 0;
    this.fishAt = now + this.randFish();
    this.chatAt = now + this.randChat();
    this.tiredPrompted = false;
  }
  /** 50–100 minutes: often enough to feel alive, rare enough not to nag */
  private randChat() {
    return (50 + Math.random() * 50) * MIN;
  }
  private talkTime(now: number): TalkTime {
    const ph = this.phase(now);
    return ph === 'before' ? 'morning' : ph === 'weekend' ? 'rest' : ph;
  }
  private randFish() {
    const [a, b] = this.cfg.fishEveryMin;
    return (a + Math.random() * (b - a)) * MIN;
  }
  private addLog(t: number, text: string) {
    this.log = [{ t, text }, ...this.log].slice(0, 40);
  }

  // ---------- actions ----------
  private lunchAction(): Action {
    const sp = this.species;
    const said = this.store.getSnapshot().settings.lunchPhrases[sp].filter((p) => p.trim());
    return {
      kind: 'lunch',
      // bent over the bowl, eating
      pose: 'drink',
      lines: [said.length ? pick(said) : L().lunchOk[sp]],
      buttons: [
        { id: 'done', label: L().lunchOk[sp] },
        { id: 'later', label: later() },
      ],
    };
  }
  /** One bubble for every reminder in a group: a line from each, and the first one's pose. */
  private reminderAction(ids: string[], every: number): Action | null {
    const all = this.store.getSnapshot().settings.reminders;
    const rs = ids.map((id) => all.find((x) => x.id === id)).filter((r) => r !== undefined);
    if (!rs.length) return null;
    const lines = rs.map((r) => {
      const said = r.phrases[this.species].filter((p) => p.trim());
      return said.length ? pick(said) : isEn() ? `${r.label}.` : `${r.label}。`;
    });
    return { kind: 'reminder', reminderIds: rs.map((r) => r.id), reminderEvery: every, pose: rs[0].pose, lines, buttons: reminderBtns() };
  }
  private labelsOf(ids: string[]) {
    const all = this.store.getSnapshot().settings.reminders;
    return ids.map((id) => all.find((r) => r.id === id)?.label ?? id).join(isEn() ? ' + ' : '、');
  }
  private todoLine(key = this.shiftKey(this.clock.now())) {
    const todos = todosFor(this.store.getSnapshot(), key).list;
    if (!todos.length) return null;
    return fillPlans(pick(this.cfg.offTemplates[this.species]), joinList(todos));
  }
  /** When the pre-off notice stops waiting: {@link PRE_ACK_MS} after it is due, and never past the off-work time. */
  private preExpiry(key: string) {
    const cfg = this.cfg;
    const shift = shiftWindow(key, cfg.workStart, cfg.workEnd);
    if (!shift) return undefined;
    return Math.min(shift.end, shift.end - cfg.offLeadMin * MIN + PRE_ACK_MS);
  }
  private preAction(key = this.shiftKey(this.clock.now()), expiresAt = this.preExpiry(key)): Action {
    const lead = this.cfg.offLeadMin;
    const sp = this.species;
    const lines = [L().pre[sp](lead)];
    const t = this.todoLine(key);
    if (t) lines.push(t);
    return { kind: 'offwork-pre', pose: 'sign', sign: L().signPre, lines, buttons: [{ id: 'ok', label: L().preOk[sp] }], expiresAt };
  }
  private offAction(key = this.shiftKey(this.clock.now())): Action {
    const sp = this.species;
    // off-work bubble switched off: no words, it just plants its flag for a few seconds
    if (!this.cfg.offNotice) return { kind: 'offwork', pose: 'sign', sign: L().signOff, shiftDay: key, endsAtReal: performance.now() + 6000 };
    const lines: string[] = [this.cfg.offText.trim() || L().off[sp]];
    const t = this.todoLine(key);
    if (t) lines.push(t);
    if (this.fight >= MIN) lines.push(L().fought[sp](fmtDuration(this.fight)));
    return { kind: 'offwork', pose: 'sign', sign: L().signOff, shiftDay: key, lines, buttons: [{ id: 'ok', label: L().offOk[sp] }] };
  }
  private updateAction(info: NonNullable<Action['update']>): Action {
    const { version, url, canInstall, phase = 'prompt', progress = null } = info;
    const sp = this.species;
    if (phase === 'downloading') {
      const pct = progress !== null ? ` (${progress}%)` : '';
      const pctZh = progress !== null ? `（${progress}%）` : '';
      const line = isEn() ? `Downloading v${version}${pct}…` : `正在下载 v${version}${pctZh}…`;
      return {
        kind: 'update',
        pose: 'sign',
        sign: isEn() ? 'UPDATE' : '更新中',
        update: { version, url, canInstall: true, phase, progress },
        lines: [line],
      };
    }
    if (phase === 'installing') {
      const line = isEn() ? 'Installing update and restarting…' : '正在安装并重启…';
      return {
        kind: 'update',
        pose: 'sign',
        sign: isEn() ? 'UPDATE' : '更新中',
        update: { version, url, canInstall: true, phase },
        lines: [line],
      };
    }
    if (phase === 'error') {
      const line = isEn()
        ? 'Update failed. Try again or download it from GitHub Releases.'
        : '更新没成功，可以重试或去发布页下载。';
      return {
        kind: 'update',
        pose: 'sign',
        sign: isEn() ? 'NEW' : '新版本',
        update: { version, url, canInstall: true, phase },
        lines: [line],
        buttons: [
          { id: 'install', label: isEn() ? 'Retry' : '重试' },
          { id: 'open', label: isEn() ? 'Download' : '去下载' },
          { id: 'later', label: isEn() ? 'Later' : '先不了' },
        ],
      };
    }
    const line = isEn()
      ? sp === 'cat'
        ? `v${version} is out. Up to you.`
        : `v${version} is out! Want to take a look?`
      : sp === 'cat'
        ? `有新版本 v${version}。装不装看你。`
        : `有新版本 v${version}！要不要去看看！`;
    return {
      kind: 'update',
      pose: 'sign',
      sign: isEn() ? 'NEW' : '新版本',
      update: { version, url, canInstall, phase: 'prompt' },
      lines: [line],
      buttons: canInstall
        ? [
            { id: 'install', label: isEn() ? 'Update now' : '立即更新' },
            { id: 'later', label: isEn() ? 'Later' : '先不了' },
          ]
        : [
            { id: 'open', label: isEn() ? 'View release' : '查看新版本' },
            { id: 'later', label: isEn() ? 'Later' : '先不了' },
          ],
    };
  }
  /** Offers an update sign+bubble at most once per session and never for a dismissed version (Q40). */
  notifyUpdate(info: { version: string; url: string; canInstall?: boolean }) {
    const version = info.version.trim().replace(/^[vV]/, '');
    const url = info.url.trim();
    if (!version || !url.startsWith('https://')) return false;
    if (this.updateNotified || this.dismissedUpdates.has(version)) return false;
    this.updateNotified = true;
    this.offer(this.updateAction({ version, url, canInstall: info.canInstall }), this.clock.now(), `发现新版本 v${version}`);
    this.emit();
    return true;
  }
  /** Updates an active in-app update bubble with live download/install progress or error state. */
  setUpdateProgress(info: { version: string; url: string; phase: 'downloading' | 'installing' | 'error'; progress?: number | null }) {
    const version = info.version.trim().replace(/^[vV]/, '');
    const url = info.url.trim();
    if (!version || !url.startsWith('https://')) return;
    if (this.action?.kind !== 'update') return;
    this.action = this.updateAction({
      version,
      url,
      canInstall: true,
      phase: info.phase,
      progress: info.progress ?? null,
    });
    this.emit();
  }
  /** Bubbles that must not be overwritten by incoming reminders (interactive prompts or an active update). */
  private hasStickyAction() {
    return Boolean(this.action?.buttons || this.action?.kind === 'update');
  }
  /** Off-work and calendar notices are never dropped: they wait while hidden/fullscreen/locked or behind another bubble. */
  private offer(a: Action, now: number, label: string) {
    if (this.isQuiet()) {
      this.queue.push(a);
      const why = this.isHidden() ? '隐身中' : this.locked ? '锁屏中' : '全屏中';
      this.addLog(now, `${why}，「${label}」先存着，恢复后再出现`);
    } else if (this.busy || this.hasStickyAction()) {
      this.queue.push(a);
    } else {
      this.action = a;
      this.addLog(now, label);
      this.notifyIfAlert(a);
    }
  }

  // ---------- main loop ----------
  tick() {
    const now = this.clock.now();
    const real = performance.now();
    if (this.store.getSnapshot().recentVisit || this.store.getSnapshot().checkedInOn) this.store.checkIn(now);
    const cfg = this.cfg;
    const sKey = this.shiftKey(now, cfg);
    if (sKey !== this.shiftDay) {
      this.shiftDay = sKey;
      this.resetDay(sKey);
      this.reschedule(now);
      this.addLog(now, '新的一天');
    }
    const simDt = Math.max(0, now - this.lastSim);
    this.lastSim = now;
    const ph = this.phase(now);
    if (ph === 'work' && this.lastPhase !== null && this.lastPhase !== 'work') {
      // a reminder 45 minutes after work starts (or lunch ends), not the moment it starts
      this.resetHealthTimers(now);
      this.lastActiveReal = real;
      this.longIdle = false;
    }
    this.lastPhase = ph;

    // Long idle (> 15 min without input while in work phase) pauses health reminder timers until return.
    if (this.locked || ph !== 'work') {
      this.longIdle = false;
    } else if (this.simWorking) {
      this.lastActiveReal = real;
      if (this.longIdle) {
        this.longIdle = false;
        this.resetHealthTimers(now);
      }
    } else if (!this.longIdle && real - this.lastActiveReal > LONG_IDLE_MS) {
      this.longIdle = true;
      this.addLog(now, '长时间未操作，暂停提醒计时');
    }

    // Working streak, judged only by "time since last input" (no keystrokes recorded).
    const active = !this.locked && (this.simWorking || real - this.lastInputReal < 5000);
    if (ph === 'work' && active) {
      this.streak += simDt;
      if (this.streak >= cfg.fightAfterMin * MIN) this.fight += simDt;
      if (Math.floor(this.fight / MIN) !== this.fightSaved) this.saveStats(now);
    } else if (this.locked || ph !== 'work' || (!this.simWorking && real - this.lastInputReal > 20000)) {
      this.streak = 0;
      this.tiredPrompted = false;
    }

    this.dropStale(now);
    if (this.action?.endsAtReal && real > this.action.endsAtReal) {
      if (this.action.kind === 'offwork') this.askDiary(now, this.action.shiftDay);
      this.action = this.action.visit?.next ?? null;
      if (!this.action && !this.busy) this.flushQueue();
    }

    // briefs: looked for once a workday, when work starts (last month's, and in January last year's)
    if (ph === 'work' && this.briefChecked !== sKey) {
      this.briefChecked = sKey;
      const due = dueBriefs(this.store.getSnapshot(), sKey);
      if (due.length) {
        this.briefs = due;
        this.addLog(now, `递上简报：${due.map(briefKey).join('、')}`);
      }
    }

    if (!this.busy) {
      if (!this.action) this.flushQueue();
      const hidden = this.isHidden();
      const quiet = this.isQuiet();
      if (ph === 'work' && !this.locked && !this.longIdle) {
        for (const [every, ids] of this.groups(cfg)) {
          const k = groupKey(every);
          this.due[k] ??= now + every * MIN;
          if (now < this.due[k]) continue;
          if (hidden || this.fullscreen) {
            this.due[k] = now + every * MIN;
            this.addLog(now, `${hidden ? '隐身中' : '全屏中'}，静默跳过「${this.labelsOf(ids)}」`);
          } else if (this.hasStickyAction()) {
            this.due[k] = now + MIN; // try again in a minute
          } else {
            this.due[k] = now + every * MIN;
            const act = this.reminderAction(ids, every);
            if (act) {
              this.action = act;
              this.addLog(now, `${this.labelsOf(ids)}提醒`);
              this.notifyIfAlert(act);
            }
          }
        }
      }
      // lunch: once, when the lunch break starts on a workday (skipped while hidden or fullscreen, like other reminders)
      // (read from the settings each time, so changing the lunch break today still works)
      const lunch = lunchWindow(sKey, cfg.workStart, cfg.workEnd, cfg.lunch);
      if (!this.locked && !this.lunchDone && lunch && now >= lunch.start && now >= this.lunchSnooze) {
        if (!this.store.getSnapshot().settings.lunchRemind || !this.isWorkdayKey(sKey) || now >= lunch.end) {
          this.lunchDone = true;
        } else if (hidden || this.fullscreen) {
          this.lunchDone = true;
          this.addLog(now, `${hidden ? '隐身中' : '全屏中'}，静默跳过「吃饭」`);
        } else if (this.hasStickyAction()) {
          this.lunchSnooze = now + MIN;
        } else {
          this.lunchDone = true;
          const act = this.lunchAction();
          this.action = act;
          this.addLog(now, '午饭提醒');
          this.notifyIfAlert(act);
        }
      }
      const shift = shiftWindow(sKey, cfg.workStart, cfg.workEnd);
      if (shift && this.isWorkdayKey(sKey)) {
        const off = shift.end;
        const grace = shiftGraceMs(cfg.workStart, cfg.workEnd);
        // the pre-off notice has a short window: past it (e.g. the app starts late) it is not given at all
        const preAt = off - cfg.offLeadMin * MIN;
        if (!this.preDone && now >= preAt && now < Math.min(off, preAt + PRE_ACK_MS)) {
          this.preDone = true;
          this.offer(this.preAction(sKey), now, '下班倒计时');
        }
        if (!this.offDone && now >= off && now < off + grace) {
          this.offDone = true;
          this.preDone = true;
          this.offer(this.offAction(sKey), now, '下班啦');
        }
      }
      this.checkEvents(now);
      this.checkFestive(now, ph);
      if (!this.action && !quiet && ph === 'work' && now >= this.fishAt) {
        this.fishAt = now + this.randFish();
        this.action = { kind: 'fish', pose: 'fish', endsAtReal: real + cfg.fishDurationSec * 1000 };
        this.addLog(now, '偷偷摸鱼中…');
      }
      if (!this.action && !quiet && !this.longIdle && ph === 'work' && now >= this.chatAt) {
        this.chatAt = now + this.randChat();
        const line = pick(talk().chat[this.species]);
        this.action = { kind: 'chat', pose: 'idle', lines: [line], endsAtReal: real + 5000 };
        this.addLog(now, `随口说一句：${line}`);
      }
      if (!this.action && !quiet && ph === 'work' && this.streak >= cfg.tiredAfterMin * MIN && !this.tiredPrompted) {
        this.tiredPrompted = true;
        const act: Action = {
          kind: 'together',
          pose: 'tired',
          lines: [L().together[this.species]],
          buttons: [
            { id: 'done', label: isEn() ? 'Stretch together' : '一起伸懒腰' },
            { id: 'later', label: later() },
          ],
        };
        this.action = act;
        this.addLog(now, '奋战太久，邀请你一起伸懒腰');
        this.notifyIfAlert(act);
      }
      if (!this.action && !quiet && !this.diaryDue && !this.briefs.length && this.basePose(ph) === 'idle'
          && real >= this.nextMoment && this.store.getSnapshot().setupDone) {
        this.secondMoment = !this.secondMoment;
        this.idleMoment(this.secondMoment);
        return;
      }
    }
    this.emit();
  }

  private basePose(ph: Phase): Pose {
    if (ph === 'night' || ph === 'lunch') return 'sleep';
    if (ph === 'work') {
      if (this.streak >= this.cfg.tiredAfterMin * MIN) return 'tired';
      if (this.streak >= this.cfg.fightAfterMin * MIN) return 'fight';
    }
    return 'idle';
  }

  private build() {
    const now = this.clock.now();
    const ph = this.phase(now);
    const hidden = this.isHidden();
    const quiet = this.isQuiet();
    this.snap = {
      simNow: now,
      phase: ph,
      pose: this.action?.pose ?? this.basePose(ph),
      action: this.action,
      hidden,
      streakMin: Math.floor(this.streak / MIN),
      fightMin: Math.floor(this.fight / MIN),
      counts: { ...this.counts },
      nextDue: Object.fromEntries(this.cfg.reminders.map((r) => [r.id, this.due[groupKey(r.everyMin)]])),
      log: this.log,
      bootToken: this.bootToken,
      simWorking: this.simWorking,
      queued: this.queue.length,
      diaryDue: quiet ? null : this.diaryDue,
      briefsDue: quiet ? [] : this.briefs,
      dress: this.dressOverride !== undefined ? this.dressOverride : festiveOn(this.store.getSnapshot().settings, dayKey(now)).dress,
      fx: this.fx,
    };
  }

  // ---------- inputs ----------
  input() {
    if (this.locked) return;
    const real = performance.now();
    const now = this.clock.now();
    const wasLongIdle = this.longIdle || (this.phase(now) === 'work' && !this.simWorking && real - this.lastActiveReal > LONG_IDLE_MS);
    this.lastInputReal = real;
    this.lastActiveReal = real;
    if (wasLongIdle) {
      this.longIdle = false;
      this.resetHealthTimers(now);
      this.deferAmbientTimers(now);
      this.addLog(now, '离开后回来，重新计时');
      this.emit();
    }
  }

  private canVisit() {
    return (
      !this.isHidden() &&
      !this.busy &&
      !this.locked &&
      !this.action?.buttons &&
      this.action?.kind !== 'offwork' &&
      this.action?.kind !== 'update'
    );
  }

  invite() {
    if (!this.canVisit()) return;
    const cat = this.species === 'cat';
    this.pokeN = 0;
    this.action = {
      kind: 'react', pose: 'idle', visit: invitations(), endsAtReal: performance.now() + 20000,
      lines: [isEn() ? (cat ? 'I saved you a spot.' : 'Want to hang out?') : (cat ? '挪了个位置给你。' : '来啦！想干点什么？')],
    };
    this.emit();
  }

  stroke(part: Touch) {
    if (!this.canVisit() || this.snap.pose !== 'idle') return;
    if (this.action && !this.action.touch && !this.action.visit?.effect) return;
    const now = performance.now();
    if (this.action?.touch === 'enough') return;
    if (this.action?.touch === part) {
      this.action.endsAtReal = now + 1700;
      return;
    }
    const cat = this.species === 'cat';
    const lines = {
      head: isEn() ? (cat ? 'Prrrr…' : 'Behind the ears!') : (cat ? '呼噜……' : '耳朵后面也要！'),
      chin: isEn() ? (cat ? 'Right there.' : 'Ooh, there!') : (cat ? '就这儿。' : '对对，就是那儿！'),
      tail: isEn() ? (cat ? 'That’s mine.' : 'Who’s back there?') : (cat ? '这截是我的。' : '嗯？谁在后面？'),
      enough: isEn() ? (cat ? 'Paw break.' : 'Time for a flop.') : (cat ? '先歇爪。' : '呼，趴一会儿。'),
    };
    this.action = {
      kind: 'react', touch: part, pose: part === 'enough' && !cat ? 'tired' : 'idle',
      lines: part === 'enough' || Math.random() < .28 ? [lines[part]] : undefined,
      endsAtReal: now + (part === 'enough' ? 3600 : 1700),
    };
    this.emit();
  }

  idleMoment(second: boolean) {
    if (this.fullscreen || !this.canVisit()) return;
    this.action = pastime(this.species === 'cat', second, performance.now());
    this.nextMoment = performance.now() + 60000 + Math.random() * 60000;
    this.emit();
  }

  interact(source: Action, id: string) {
    if (source !== this.action || !source.visit?.choices?.some(b => b.id === id)) return;
    if (id === 'vent' || id === 'rest') this.store.remember(id, this.clock.now());
    this.action = visit(this.species, id, source.visit, performance.now());
    this.pokeN = 0;
    if (!this.action) this.flushQueue();
    this.emit();
  }

  respond(id: string) {
    const a = this.action;
    if (!a) return;
    const now = this.clock.now();
    if (a.kind === 'reminder' && a.reminderIds && a.reminderEvery) {
      // the buttons answer the whole bubble: every reminder in it
      const k = groupKey(a.reminderEvery);
      const names = this.labelsOf(a.reminderIds);
      if (id === 'done') {
        for (const r of a.reminderIds) this.counts[r] = (this.counts[r] ?? 0) + 1;
        if (k in this.due) this.due[k] = now + a.reminderEvery * MIN;
        this.saveStats(now);
        this.addLog(now, `「${names}」做了`);
      } else if (id === 'later') {
        if (k in this.due) this.due[k] = now + 10 * MIN;
        this.addLog(now, `「${names}」10 分钟后再提醒`);
      } else {
        this.addLog(now, `「${names}」跳过`);
      }
    } else if (a.kind === 'lunch') {
      if (id === 'later') {
        this.lunchDone = false;
        this.lunchSnooze = now + 10 * MIN;
        this.addLog(now, '「吃饭」10 分钟后再提醒');
      } else this.addLog(now, '去吃午饭了');
    } else if (a.kind === 'together') {
      if (id === 'done') {
        this.streak = 0;
        this.counts.walk = (this.counts.walk ?? 0) + 1;
        this.saveStats(now);
        this.addLog(now, '一起伸了懒腰，奋战计时清零');
      } else {
        this.tiredPrompted = false;
        this.streak = Math.max(0, (this.cfg.tiredAfterMin - 10) * MIN);
      }
    } else if (a.kind === 'update' && a.update) {
      if (id === 'install') {
        this.addLog(now, `开始更新 v${a.update.version}`);
        this.action = this.updateAction({ ...a.update, canInstall: true, phase: 'downloading', progress: null });
        this.emit();
        this.installUpdateListeners.forEach((f) => f());
        return;
      }
      this.dismissedUpdates.add(a.update.version);
      if (id === 'open') {
        const url = a.update.url;
        this.addLog(now, `查看新版本 v${a.update.version}`);
        this.openUrlListeners.forEach((f) => f(url));
      } else {
        try {
          if (typeof localStorage !== 'undefined') localStorage.setItem('hf-dismissed-update', a.update.version);
        } catch {
          /* storage unavailable */
        }
        this.addLog(now, `暂不更新 v${a.update.version}`);
      }
    }
    if (a.kind === 'offwork') this.askDiary(now, a.shiftDay);
    this.dropStale(now);
    const next = this.isQuiet() ? null : (this.queue.shift() ?? null);
    // Done → a short happy reaction in body language (tail up / wag), no words.
    this.action = next ?? (id === 'done' && !this.isQuiet() ? { kind: 'react', pose: 'react', endsAtReal: performance.now() + 1800 } : null);
    if (next) this.notifyIfAlert(next);
    this.emit();
  }

  /**
   * A click on the pet. Clicks a few seconds apart add up, and the pet reacts differently as they
   * do: 1st a curious look, 2nd–3rd happy, 4th–6th the cat turns her chin up at you while the dog
   * gets more and more excited, from the 7th the cat dozes off to ignore you and the dog is worn
   * out. Left alone for 8 s, it starts again from the first.
   */
  poke() {
    if (!this.canVisit()) return;
    const real = performance.now();
    this.pokeN = real - this.pokeAt > POKE_RESET_MS ? 1 : this.pokeN + 1;
    this.pokeAt = real;
    const n = this.pokeN;
    const level: PokeLevel = n >= 7 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : 1;
    const cur = this.action?.kind === 'react' ? this.action.poke : undefined;
    // at the last level more clicks keep it sulking (or flopped) without starting over
    const keep = level === 4 && cur?.level === 4;
    // and says something: the first click depends on the time of day, later ones on how many
    const mood = level === 1 ? this.store.checkIn(this.clock.now(), true) : undefined;
    const cat = this.species === 'cat';
    const recall = mood === 'vent'
      ? (isEn() ? (cat ? 'Still stuck on that thing?' : 'Is it a little better now?') : (cat ? '刚才那件烦心事，过去了没？' : '刚才那件事，现在好点了吗？'))
      : (isEn() ? (cat ? 'Did you get a nap in?' : 'Did you get some rest?') : (cat ? '刚才眯了一会儿没？' : '刚才歇过来一点了吗？'));
    const T = talk();
    const pool = level === 1
      ? T.poke1[this.talkTime(this.clock.now())][this.species]
      : (level === 2 ? T.poke2 : level === 3 ? T.poke3 : T.poke4)[this.species];
    const fresh = pool.filter(line => line !== this.lastPokeLine);
    if (!keep) this.lastPokeLine = pick(fresh.length ? fresh : pool);
    this.action = {
      kind: 'react',
      pose: 'react',
      poke: keep ? cur : { level, n },
      lines: mood ? [recall] : keep ? this.action?.lines : level === 4 || Math.random() < .55 ? [this.lastPokeLine] : undefined,
      visit: mood ? { choices: [{ id: 'done', label: isEn() ? 'Better' : '好点了' }, { id: 'quiet', label: isEn() ? 'Sit with me' : '陪我坐会儿' }] } : undefined,
      endsAtReal: real + (mood ? 12000 : Math.max(POKE_MS[this.species][level - 1], 3000)),
    };
    this.emit();
  }

  setHidden(h: boolean) {
    const was = this.isHidden();
    this.manualHidden = h;
    if (!h) this.meetingHidden = false;
    const nowHidden = this.isHidden();
    if (was === nowHidden) return;
    const now = this.clock.now();
    this.addLog(now, nowHidden ? '一键隐身' : '恢复显示');
    if (nowHidden && this.action && !this.action.buttons && this.action.kind !== 'update') this.action = null;
    if (!nowHidden) this.flushQueue();
    this.emit();
  }
  setMeetingHidden(active: boolean) {
    if (this.meetingHidden === active) return;
    const was = this.isHidden();
    this.meetingHidden = active;
    const nowHidden = this.isHidden();
    if (was === nowHidden) return;
    const now = this.clock.now();
    this.addLog(now, nowHidden ? '开会中，自动隐身' : '会议结束，恢复显示');
    if (nowHidden && this.action && !this.action.buttons && this.action.kind !== 'update') this.action = null;
    if (!nowHidden) this.flushQueue();
    this.emit();
  }
  isHidden() {
    return this.manualHidden || this.meetingHidden;
  }

  setLocked(locked: boolean) {
    if (this.locked === locked) return;
    this.locked = locked;
    const now = this.clock.now();
    const real = performance.now();
    if (locked) {
      this.streak = 0;
      this.tiredPrompted = false;
      this.longIdle = false;
      this.lastInputReal = -1e9;
      if (this.action && !this.action.buttons && this.action.kind !== 'update') this.action = null;
      this.addLog(now, '锁屏，暂停计时');
    } else {
      this.lastSim = now;
      this.lastActiveReal = real;
      this.longIdle = false;
      this.resetHealthTimers(now);
      this.fishAt = now + this.randFish();
      this.chatAt = now + this.randChat();
      this.nextMoment = real + 60000 + Math.random() * 60000;
      this.addLog(now, '解锁，重新计时');
      this.flushQueue();
    }
    this.emit();
  }
  isLocked() {
    return this.locked;
  }

  setFullscreen(fullscreen: boolean) {
    if (this.fullscreen === fullscreen) return;
    this.fullscreen = fullscreen;
    const now = this.clock.now();
    if (fullscreen) {
      if (this.action && !this.action.buttons && this.action.kind !== 'update') this.action = null;
      this.addLog(now, '全屏中，自动静默');
    } else {
      this.deferAmbientTimers(now);
      this.addLog(now, '退出全屏，恢复提醒');
      this.flushQueue();
    }
    this.emit();
  }
  isFullscreen() {
    return this.fullscreen;
  }

  /**
   * Called on system unlock or sleep/wake (`hf-wake`).
   * - On `sleep`, unconditionally resets active streak, `lastSim`, and reminder/ambient timers so
   *   time spent asleep never inflates `streak`/`fight` or triggers stale reminders (even if
   *   `locked: true` was never observed before sleep, and even on the same calendar day).
   * - Once per calendar day, plays the walk-in greeting if visible and free (§3).
   */
  onWake(reason?: 'unlock' | 'sleep') {
    const now = this.clock.now();
    const real = performance.now();
    let changed = false;
    if (reason === 'sleep') {
      this.streak = 0;
      this.tiredPrompted = false;
      this.longIdle = false;
      this.lastSim = now;
      this.lastActiveReal = real;
      this.lastInputReal = -1e9;
      this.resetHealthTimers(now);
      this.deferAmbientTimers(now, real);
      this.addLog(now, '系统休眠唤醒，重新计时');
      changed = true;
    }
    const today = this.shiftKey(now);
    if (this.wakeDay === today || this.isHidden() || this.busy || this.fullscreen || this.locked) {
      if (changed) this.emit();
      return false;
    }
    this.wakeDay = today;
    this.bootToken++;
    this.addLog(now, '唤醒：走向你');
    this.emit();
    return true;
  }

  setSpecies(s: Species) {
    if (this.species === s) return;
    this.species = s;
    this.pokeN = 0;
    if (this.action?.kind === 'react' || this.action?.kind === 'chat') this.action = null;
    // Re-voice a bubble that is already showing so it matches the new pet.
    const a = this.action;
    if (a?.kind === 'reminder' && a.reminderIds && a.reminderEvery) this.action = this.reminderAction(a.reminderIds, a.reminderEvery) ?? a;
    else if (a?.kind === 'lunch') this.action = this.lunchAction();
    else if (a?.kind === 'offwork-pre') this.action = this.preAction(undefined, a.expiresAt);
    else if (a?.kind === 'offwork') this.action = this.offAction(a.shiftDay);
    else if (a?.kind === 'update' && a.update) this.action = this.updateAction(a.update);
    this.emit();
  }

  setBusy(b: boolean) {
    this.busy = b;
    if (!b) this.flushQueue();
    this.emit();
  }

  /** The mood card comes after the off-work notice, once a day, unless that shift's entry exists. */
  private askDiary(now: number, key = this.shiftKey(now)) {
    if (this.store.getSnapshot().diary[key]) return;
    this.diaryDue = key;
    this.addLog(now, '弹出心情日记卡片');
  }
  openDiary() {
    this.diaryDue = this.shiftKey(this.clock.now());
    this.emit();
  }
  closeDiary() {
    this.diaryDue = null;
    this.emit();
  }

  /** The brief card was opened or put away: it isn't handed over again. */
  closeBriefs() {
    for (const r of this.briefs) this.store.markBriefSeen(briefKey(r));
    this.briefs = [];
    this.emit();
  }
  /** Time machine: hand over last month's brief (and last year's in January) again. */
  showBriefs() {
    const d = this.store.getSnapshot();
    this.briefs = dueBriefs({ ...d, briefsSeen: [] }, dayKey(this.clock.now()));
    this.addLog(this.clock.now(), this.briefs.length ? '递上简报（手动触发）' : '上个月没有记录，没有简报');
    this.emit();
  }

  // ---------- calendar events ----------
  /**
   * Personal events remind you on the day (at their time, or when work starts if they have none),
   * and optionally a day or a week before. Events that repeat every workday are not announced:
   * they are the after-work plans in the off-work notice.
   */
  private checkEvents(now: number) {
    const from = this.eventCheckedTo;
    if (now - from < 20_000) return;
    this.eventCheckedTo = now;
    if (now <= from) return;
    const data = this.store.getSnapshot();
    const startMin = hm(this.cfg.workStart);
    const fireAt = (key: string, time?: string) => keyToDate(key).getTime() + (time ? hm(time) : startMin) * MIN;
    for (let k = dayKey(from); k <= dayKey(now); k = addDays(k, 1)) {
      for (const [lead, label] of [
        [0, 'day'],
        [1, '1d'],
        [7, '1w'],
      ] as const) {
        const target = addDays(k, lead);
        for (const ev of eventsOn(data, target)) {
          if (ev.repeat === 'workday') continue;
          if (lead > 0 && ev.remind !== label) continue;
          // the reminder before the day goes out when work starts; on the day, at its time
          const t = lead === 0 ? fireAt(k, ev.time) : fireAt(k);
          const id = `${ev.id}|${target}|${lead}`;
          if (t <= from || t > now || this.eventsFired.has(id)) continue;
          this.eventsFired.add(id);
          this.offer(this.eventAction(ev.title, ev.time, lead, target), now, `日历提醒：${ev.title}`);
        }
        // festivals you marked with a reminder (display-only ones and days off stay quiet)
        for (const h of shownHolidays(data, target)) {
          if (h.mode !== label) continue;
          const t = fireAt(k);
          const id = `fest|${h.name}|${target}|${lead}`;
          if (t <= from || t > now || this.eventsFired.has(id)) continue;
          this.eventsFired.add(id);
          this.offer(this.festAction(h.name, lead, target), now, `节日提醒：${h.name}`);
        }
      }
    }
  }
  /** 今天 / 明天 / 下周四（12月3日）; Today / Tomorrow / On Thu, Dec 3 */
  private whenLine(lead: number, target: string) {
    if (isEn()) return lead === 0 ? 'Today' : lead === 1 ? 'Tomorrow' : `On ${fmtDay(target)}`;
    return lead === 0 ? '今天' : lead === 1 ? '明天' : `下${fmtDay(target).slice(-2)}（${fmtDay(target).split(' ')[0]}）`;
  }
  private festAction(name: string, lead: number, target: string): Action {
    const sp = this.species;
    const when = this.whenLine(lead, target);
    const n = holidayName(name);
    const line = isEn()
      ? sp === 'cat'
        ? `${when}: ${n}.`
        : `${when} is ${n}!`
      : sp === 'cat'
        ? `${when}是${n}。`
        : `${when}是${n}！`;
    return { kind: 'event', pose: 'idle', lines: [line], buttons: [{ id: 'ok', label: L().preOk[sp] }] };
  }
  private eventAction(title: string, time: string | undefined, lead: number, target: string): Action {
    const sp = this.species;
    const when = this.whenLine(lead, target);
    const at = time ? (isEn() ? ` at ${time}` : ` ${time}`) : '';
    const line = isEn()
      ? sp === 'cat'
        ? `${when}${at}: ${title}.`
        : `${when}${at}: ${title}! Don’t forget!`
      : sp === 'cat'
        ? `${when}${at}，${title}。`
        : `${when}${at}，${title}！别忘了！`;
    return { kind: 'event', pose: 'idle', lines: [line], buttons: [{ id: 'ok', label: L().preOk[sp] }] };
  }

  // ---------- festivals ----------
  /**
   * Once a day, the first time the pet is out and free (not at night, not while it naps at lunch):
   * on the festival itself it plays the effect and wishes you a happy one; in the lead time it
   * says how many days are left. Nothing while hidden — it waits until you bring the pet back.
   */
  private checkFestive(now: number, ph: Phase) {
    const key = dayKey(now);
    if (this.festDone === key || this.isQuiet() || this.action || ph === 'night' || ph === 'lunch') return;
    // not while the first-run wizard is still up: the pet hasn't arrived yet
    if (!this.store.getSnapshot().setupDone) return;
    this.festDone = key;
    const f = festiveOn(this.store.getSnapshot().settings, key);
    if (f.today) {
      this.playFx(f.today);
      this.action = this.festGreet(f.today);
      this.addLog(now, `节日当天：${this.action.lines![0]}`);
      this.notifyIfAlert(this.action);
    } else if (f.countdowns.length) {
      this.action = this.countdownAction(key);
      this.addLog(now, `节日倒计时：${this.action.lines!.join(' ')}`);
      this.notifyIfAlert(this.action);
    }
  }
  private festGreet(id: FestivalId): Action {
    const sp = this.species;
    return { kind: 'festival', pose: 'react', lines: [pick(festGreet(id, sp))], buttons: [{ id: 'ok', label: festOk(sp) }] };
  }
  private countdownAction(key: string): Action {
    const sp = this.species;
    const cs = festiveOn(this.store.getSnapshot().settings, key).countdowns;
    const lines = cs.length ? cs.map((c) => countdownLine(sp, c)) : [L().noFestival[sp]];
    return { kind: 'festival', pose: 'idle', lines, buttons: [{ id: 'ok', label: L().preOk[sp] }] };
  }
  private playFx(id: FestivalId) {
    if (this.store.getSnapshot().settings.fxScope === 'off') return;
    this.fx = { id, token: (this.fx?.token ?? 0) + 1 };
  }
  /** time machine: try an outfit on; `undefined` goes back to following the calendar */
  setDress(d: FestivalId | null | undefined) {
    this.dressOverride = d;
    this.emit();
  }
  getDressOverride() {
    return this.dressOverride;
  }

  setSimWorking(b: boolean) {
    this.simWorking = b;
    if (b) {
      this.lastActiveReal = performance.now();
      if (this.longIdle) {
        this.longIdle = false;
        this.resetHealthTimers(this.clock.now());
      }
    }
    this.emit();
  }

  /** Time-machine jump: reschedule relative to the new time so nothing fires all at once. */
  jumpTo(t: number) {
    (this.clock as SimClock).set(t);
    this.lastSim = t;
    this.lastActiveReal = performance.now();
    this.longIdle = false;
    const key = this.shiftKey(t);
    if (key !== this.shiftDay) {
      this.shiftDay = key;
      this.resetDay(key);
    }
    this.streak = 0;
    this.reschedule(t);
    this.eventCheckedTo = t;
    this.action = null;
    this.queue = [];
    this.addLog(t, `⏩ 跳到 ${fmtClock(t)}`);
    this.emit();
  }

  trigger(kind: string) {
    const now = this.clock.now();
    const real = performance.now();
    const cfg = this.cfg;
    if (kind.startsWith('rem:')) {
      // a health reminder by hand: it comes with the others that share its interval, as it would on time
      const id = kind.slice(4);
      const r = this.store.getSnapshot().settings.reminders.find((x) => x.id === id);
      if (!r) return;
      const ids = this.groups(cfg).get(r.everyMin);
      const act = this.reminderAction(ids?.includes(id) ? ids : [id], r.everyMin);
      if (!act) return;
      this.action = act;
      this.addLog(now, `${this.labelsOf(act.reminderIds!)}提醒（手动触发）`);
      this.notifyIfAlert(act);
      this.emit();
      return;
    }
    switch (kind) {
      case 'boot':
        this.bootToken++;
        this.addLog(now, '开机：走向你');
        break;
      case 'lunch':
        this.action = this.lunchAction();
        this.addLog(now, '午饭提醒（手动触发）');
        this.notifyIfAlert(this.action);
        break;
      case 'chat': {
        const line = pick(talk().chat[this.species]);
        this.action = { kind: 'chat', pose: 'idle', lines: [line], endsAtReal: real + 5000 };
        this.addLog(now, `随口说一句：${line}（手动触发）`);
        break;
      }
      case 'fish':
        this.action = { kind: 'fish', pose: 'fish', endsAtReal: real + cfg.fishDurationSec * 1000 };
        this.addLog(now, '偷偷摸鱼中…（手动触发）');
        break;
      case 'fight':
        this.action = null;
        this.simWorking = true;
        this.streak = cfg.fightAfterMin * MIN;
        this.addLog(now, '进入奋战（模拟你在持续工作）');
        break;
      case 'tired':
        this.action = null;
        this.simWorking = true;
        this.streak = cfg.tiredAfterMin * MIN;
        this.tiredPrompted = false;
        break;
      case 'pre':
        this.action = this.preAction();
        this.addLog(now, '下班倒计时（手动触发）');
        this.notifyIfAlert(this.action);
        break;
      case 'off':
        this.action = this.offAction();
        this.addLog(now, '下班啦（手动触发）');
        this.notifyIfAlert(this.action);
        break;
      case 'sleep':
        this.action = { kind: 'sleep', pose: 'sleep', endsAtReal: real + 12000 };
        break;
      case 'countdown':
        this.action = this.countdownAction(dayKey(now));
        this.addLog(now, '节日倒计时（手动触发）');
        this.notifyIfAlert(this.action);
        break;
      case 'fx-christmas':
      case 'fx-newyear':
      case 'fx-cny': {
        const id = kind.slice(3) as FestivalId;
        this.fx = { id, token: (this.fx?.token ?? 0) + 1 };
        this.action = this.festGreet(id);
        this.addLog(now, `节日特效：${id}（手动触发）`);
        this.notifyIfAlert(this.action);
        break;
      }
    }
    this.emit();
  }
}
