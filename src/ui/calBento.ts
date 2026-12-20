/**
 * Bento calendar layout engine, festival hero resolver, live countdown calculator,
 * and monthly diary progress summary.
 */
import { SolarDay } from 'tyme4ts';
import { addDays, daysBetween, keyToDate, ymd } from '../engine/dates';
import { festivalOn, holidayName, holidaysOn, nextFestival } from '../engine/holidays';
import { activeShiftKey, shiftWindow } from '../engine/schedule';
import { latest, shownHolidays, statusOf, type AppData } from '../engine/store';
import { isEn } from '../i18n';

export type HeroTheme =
  | 'christmas-eve'
  | 'christmas'
  | 'newyear'
  | 'cny-eve'
  | 'cny'
  | 'lantern'
  | 'valentine'
  | 'qingming'
  | 'labour'
  | 'dragonboat'
  | 'qixi'
  | 'midautumn'
  | 'national'
  | 'halloween'
  | 'holiday';

export interface HeroInfo {
  theme: HeroTheme;
  /** Short festival title shown beneath the big date number. */
  label: string;
  /** Optional curved festive banner text above the number (e.g. HAPPY NEW YEAR). */
  banner?: string;
  /** Priority when capping heroes per month (higher wins). */
  priority: number;
}

export type BentoTile =
  | { kind: 'countdown'; col: number; row: number; colSpan: number; rowSpan: number }
  | {
      kind: 'day';
      key: string;
      day: number;
      out: boolean;
      hero: HeroInfo | null;
      col: number;
      row: number;
      colSpan: number;
      rowSpan: number;
    };

export interface PackedBento {
  rows: number;
  tiles: BentoTile[];
}

export type CountdownKind = 'offwork' | 'festival';

export interface CountdownState {
  kind: CountdownKind;
  /** Whether switching between off-work and festival countdown is currently meaningful. */
  canToggle: boolean;
  /** Caption above the timer, e.g. '距离下班' / '距离圣诞节' / '节日快乐'. */
  caption: string;
  /** Optional celebratory message when the target is happening today (replaces timer). */
  celebrate?: string;
  /** Structured numeric segments for tabular display (e.g. 00h 14m 45s or 07d 14h 45m). */
  parts: { value: string; unit: string }[];
  /** Art theme for the right-side illustration on the countdown card. */
  art: 'gift' | 'lantern' | 'moon' | 'offwork';
  /** Target date key if jumping to that date makes sense. */
  targetKey?: string;
}

/** Language-independent lunar festival and solar-term lookup via tyme4ts. */
function lunarRaw(key: string): { fest: string; term: string } {
  const [y, m, d] = key.split('-').map(Number);
  const s = SolarDay.fromYmd(y, m, d);
  const fest = s.getLunarDay().getFestival()?.getName() ?? '';
  const termDay = s.getTermDay();
  const term = termDay.getDayIndex() === 0 ? termDay.getName() : '';
  return { fest, term };
}

/**
 * Resolves whether `key` should be showcased as a luminous festival hero card.
 * Multi-day public holidays only promote their single iconic day (e.g. Oct 1 for National Day),
 * keeping the calendar clean and focused.
 */
export function heroFestivalOf(data: AppData, key: string): HeroInfo | null {
  const s = data.settings;
  const mmdd = key.slice(5);
  const shown = shownHolidays(data, key);
  const en = isEn();
  const { fest: lunarFest, term: solarTerm } = lunarRaw(key);

  // Christmas Eve & Christmas (paired when HappyFoo's Christmas festival is enabled or marked)
  if (mmdd === '12-24' && (s.festivals.christmas?.on || shown.some((h) => h.name === '平安夜'))) {
    return { theme: 'christmas-eve', label: holidayName('平安夜'), priority: 95 };
  }
  if (mmdd === '12-25' && (s.festivals.christmas?.on || shown.some((h) => h.name === '圣诞节'))) {
    return { theme: 'christmas', label: holidayName('圣诞节'), priority: 100 };
  }

  // New Year's Day
  if (mmdd === '01-01' && (s.festivals.newyear?.on || shown.some((h) => h.name === '元旦' || h.name === '新年' || h.name === '元日'))) {
    const raw = shown.find((h) => h.name === '元旦' || h.name === '新年' || h.name === '元日')?.name ?? '元旦';
    return { theme: 'newyear', label: holidayName(raw), banner: 'HAPPY NEW YEAR', priority: 100 };
  }

  // Chinese New Year Eve & Day 1
  if (lunarFest === '除夕' && (s.festivals.cny?.on || s.mainCountry === 'CN')) {
    return { theme: 'cny-eve', label: en ? 'CNY Eve' : '除夕', priority: 96 };
  }
  if (festivalOn(key)?.id === 'cny' && (s.festivals.cny?.on || s.mainCountry === 'CN')) {
    return { theme: 'cny', label: en ? 'Chinese New Year' : '春节', priority: 100 };
  }

  // Major Chinese traditional & national holidays
  if (mmdd === '10-01' && shown.some((h) => h.name.includes('国庆节'))) {
    return { theme: 'national', label: holidayName('国庆节'), priority: 92 };
  }
  if (lunarFest === '中秋节' && s.mainCountry === 'CN') {
    return { theme: 'midautumn', label: holidayName('中秋节'), priority: 90 };
  }
  if (lunarFest === '端午节' && s.mainCountry === 'CN') {
    return { theme: 'dragonboat', label: holidayName('端午节'), priority: 86 };
  }
  if ((solarTerm === '清明' || lunarFest === '清明节') && s.mainCountry === 'CN') {
    return { theme: 'qingming', label: holidayName('清明节'), priority: 84 };
  }
  if (mmdd === '05-01' && shown.some((h) => h.name === '劳动节')) {
    return { theme: 'labour', label: holidayName('劳动节'), priority: 85 };
  }
  if (lunarFest === '元宵节' && s.mainCountry === 'CN') {
    return { theme: 'lantern', label: en ? 'Lantern Festival' : '元宵节', priority: 72 };
  }
  if (lunarFest === '七夕节' && s.mainCountry === 'CN') {
    return { theme: 'qixi', label: en ? 'Qixi Festival' : '七夕节', priority: 70 };
  }

  // Common marked international festivals
  if (mmdd === '02-14' && shown.some((h) => h.name === '情人节')) {
    return { theme: 'valentine', label: holidayName('情人节'), priority: 78 };
  }
  if (mmdd === '10-31' && shown.some((h) => h.name === '万圣节')) {
    return { theme: 'halloween', label: holidayName('万圣节'), priority: 78 };
  }

  // Non-CN official main-country holidays (promote first day of each real holiday, skipping substitute days)
  if (s.mainCountry !== 'CN') {
    const mainOff = holidaysOn(key, [s.mainCountry]).find((h) => h.off && h.name !== '振替休日' && !h.name.endsWith('（补休）'));
    if (mainOff) {
      const prevOff = holidaysOn(addDays(key, -1), [s.mainCountry]).some((h) => h.off && h.name === mainOff.name);
      if (!prevOff) {
        return { theme: 'holiday', label: holidayName(mainOff.name), priority: 75 };
      }
    }
  }

  return null;
}

/**
 * Picks up to `maxHeroes` (default 3) hero days for a month, prioritizing signature holidays
 * and keeping eve+day pairs intact.
 */
export function monthHeroMap(data: AppData, y: number, m: number, maxHeroes = 3): Map<string, HeroInfo> {
  const days = new Date(y, m, 0).getDate();
  const candidates: { key: string; info: HeroInfo }[] = [];
  for (let d = 1; d <= days; d++) {
    const key = ymd(y, m, d);
    const info = heroFestivalOf(data, key);
    if (info) candidates.push({ key, info });
  }
  candidates.sort((a, b) => b.info.priority - a.info.priority || a.key.localeCompare(b.key));
  const picked = candidates.slice(0, maxHeroes);
  return new Map(picked.map((x) => [x.key, x.info]));
}

const COLS = 7;

/**
 * Deterministically packs a month into a gap-free 7-column Bento grid:
 * - Top-left 3×1 countdown banner
 * - Major festivals promoted to 2×2 luminous hero tiles (eve+day pairs kept side-by-side)
 * - Trailing gaps cleanly absorbed via 2×1 tiles (like days 30 & 31 in the reference) or muted next-month days
 * Every cell in [0..rows-1] × [0..6] is covered by exactly one tile.
 */
export function packBentoMonth(y: number, m: number, heroes: Map<string, HeroInfo>): PackedBento {
  const daysInMonth = new Date(y, m, 0).getDate();
  const occ: boolean[][] = [];
  const tiles: BentoTile[] = [];

  const ensureRow = (r: number) => {
    while (occ.length <= r) occ.push(Array<boolean>(COLS).fill(false));
  };
  const mark = (r: number, c: number, w: number, h: number) => {
    for (let dr = 0; dr < h; dr++) {
      ensureRow(r + dr);
      for (let dc = 0; dc < w; dc++) occ[r + dr][c + dc] = true;
    }
  };
  const canFit = (r: number, c: number, w: number, h: number) => {
    if (c + w > COLS) return false;
    for (let dr = 0; dr < h; dr++) {
      ensureRow(r + dr);
      for (let dc = 0; dc < w; dc++) {
        if (occ[r + dr][c + dc]) return false;
      }
    }
    return true;
  };
  const nextFree = (): [number, number] => {
    for (let r = 0; ; r++) {
      ensureRow(r);
      for (let c = 0; c < COLS; c++) {
        if (!occ[r][c]) return [r, c];
      }
    }
  };

  /**
   * Absorbs trailing free cells `[fromCol .. COLS-1]` on row `r` by widening the rightmost
   * contiguous 1×1 day tiles on row `r` from width 1 to width 2. Returns true if closed.
   */
  const closeTrailingGap = (r: number, fromCol: number): boolean => {
    ensureRow(r);
    const gap = COLS - fromCol;
    if (gap <= 0 || gap > 3) return false;
    for (let c = fromCol; c < COLS; c++) {
      if (occ[r][c]) return false;
    }
    // Find contiguous 1×1 day tiles ending right at fromCol - 1
    const expandable: Extract<BentoTile, { kind: 'day' }>[] = [];
    let cursor = fromCol - 1;
    while (cursor >= 0 && expandable.length < gap) {
      const tile = tiles.find(
        (t): t is Extract<BentoTile, { kind: 'day' }> =>
          t.kind === 'day' && t.row === r && t.rowSpan === 1 && t.colSpan === 1 && t.col === cursor,
      );
      if (!tile) break;
      expandable.unshift(tile);
      cursor -= 1;
    }
    if (expandable.length < gap) return false;
    for (let j = 0; j < gap; j++) {
      expandable[j].col += j;
      expandable[j].colSpan = 2;
    }
    for (let c = fromCol; c < COLS; c++) occ[r][c] = true;
    return true;
  };

  /** Absorbs a single trapped cell `(r, c)` before a 2×2 overhang by widening the 1×1 tile at `(r, c-1)`. */
  const absorbSinglePocket = (r: number, c: number): boolean => {
    if (c <= 0) return false;
    const prev = tiles.find(
      (t): t is Extract<BentoTile, { kind: 'day' }> =>
        t.kind === 'day' && t.row === r && t.rowSpan === 1 && t.colSpan === 1 && t.col === c - 1,
    );
    if (!prev) return false;
    prev.colSpan = 2;
    occ[r][c] = true;
    return true;
  };

  // 1. Countdown widget at top-left (3×1)
  tiles.push({ kind: 'countdown', col: 0, row: 0, colSpan: 3, rowSpan: 1 });
  mark(0, 0, 3, 1);

  // 2. Place all days of the month in strict chronological order
  for (let d = 1; d <= daysInMonth; d++) {
    const key = ymd(y, m, d);
    const hero = heroes.get(key) ?? null;

    if (!hero) {
      const [r, c] = nextFree();
      tiles.push({ kind: 'day', key, day: d, out: false, hero: null, col: c, row: r, colSpan: 1, rowSpan: 1 });
      mark(r, c, 1, 1);
      continue;
    }

    const nextIsHero = d < daysInMonth && heroes.has(ymd(y, m, d + 1));
    let [r, c] = nextFree();

    // Keep consecutive hero pairs (e.g. Christmas Eve + Christmas, CNY Eve + CNY) side-by-side
    if (nextIsHero && !canFit(r, c, 4, 2)) {
      if (closeTrailingGap(r, c)) {
        [r, c] = nextFree();
      }
    }

    // Ensure a 2×2 hero fits cleanly without stranding a 1-cell hole
    for (let guard = 0; guard < 2 && !canFit(r, c, 2, 2); guard++) {
      if (c === COLS - 1 && closeTrailingGap(r, c)) {
        [r, c] = nextFree();
      } else if (absorbSinglePocket(r, c)) {
        [r, c] = nextFree();
      } else {
        break;
      }
    }

    // Avoid spawning two extra rows of next-month filler if a hero lands at the very end of the month
    const remainingAfter = daysInMonth - d;
    const wouldLeaveTooManyOut = remainingAfter < 2 && (c === 0 || c === COLS - 1);
    if (!wouldLeaveTooManyOut && canFit(r, c, 2, 2)) {
      tiles.push({ kind: 'day', key, day: d, out: false, hero, col: c, row: r, colSpan: 2, rowSpan: 2 });
      mark(r, c, 2, 2);
    } else {
      // Graceful fallback: compact 1×1 festive card
      tiles.push({ kind: 'day', key, day: d, out: false, hero, col: c, row: r, colSpan: 1, rowSpan: 1 });
      mark(r, c, 1, 1);
    }
  }

  // Trim completely empty trailing rows (shouldn't occur, kept defensive)
  while (occ.length > 0 && occ[occ.length - 1].every((x) => !x)) occ.pop();

  // 3. Complete the bounding rectangle cleanly
  const totalRows = occ.length;
  if (totalRows > 0) {
    const lastR = totalRows - 1;
    let earlierEmpty = false;
    for (let r = 0; r < lastR; r++) {
      if (occ[r].some((x) => !x)) {
        earlierEmpty = true;
        break;
      }
    }
    if (!earlierEmpty) {
      const firstEmpty = occ[lastR].findIndex((x) => !x);
      if (firstEmpty !== -1 && occ[lastR].slice(firstEmpty).every((x) => !x)) {
        closeTrailingGap(lastR, firstEmpty);
      }
    }

    // Fill any remaining empty slots with muted leading days of next month
    const lastKey = ymd(y, m, daysInMonth);
    let outOffset = 0;
    for (let r = 0; r < totalRows; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!occ[r][c]) {
          outOffset += 1;
          const outKey = addDays(lastKey, outOffset);
          tiles.push({
            kind: 'day',
            key: outKey,
            day: keyToDate(outKey).getDate(),
            out: true,
            hero: null,
            col: c,
            row: r,
            colSpan: 1,
            rowSpan: 1,
          });
          occ[r][c] = true;
        }
      }
    }
  }

  return { rows: totalRows, tiles };
}

const pad2 = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0');

function formatDurationParts(ms: number): { value: string; unit: string }[] {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) {
    return [
      { value: String(days), unit: isEn() ? 'd' : '天' },
      { value: pad2(hours), unit: 'h' },
      { value: pad2(mins), unit: 'm' },
    ];
  }
  return [
    { value: pad2(hours), unit: 'h' },
    { value: pad2(mins), unit: 'm' },
    { value: pad2(secs), unit: 's' },
  ];
}

interface NextTarget {
  key: string;
  label: string;
  art: 'gift' | 'lantern' | 'moon';
}

function findNextCelebration(data: AppData, todayKey: string): NextTarget | null {
  const s = data.settings;
  const candidates: NextTarget[] = [];

  // 1. HappyFoo's own enabled festivals (plus Christmas Eve when Christmas is enabled)
  if (s.festivals.christmas?.on) {
    const y = Number(todayKey.slice(0, 4));
    const eve = ymd(y, 12, 24) >= todayKey ? ymd(y, 12, 24) : ymd(y + 1, 12, 24);
    candidates.push({ key: eve, label: holidayName('平安夜'), art: 'gift' });
    const xmas = nextFestival('christmas', todayKey);
    if (xmas) candidates.push({ key: xmas, label: holidayName('圣诞节'), art: 'gift' });
  }
  if (s.festivals.newyear?.on) {
    const ny = nextFestival('newyear', todayKey);
    if (ny) candidates.push({ key: ny, label: holidayName('元旦'), art: 'gift' });
  }
  if (s.festivals.cny?.on) {
    const cny = nextFestival('cny', todayKey);
    if (cny) candidates.push({ key: cny, label: isEn() ? 'Chinese New Year' : '春节', art: 'lantern' });
  }

  // 2. Nearest main-country public holiday day off within the next 120 days
  for (let i = 0; i <= 120; i++) {
    const k = addDays(todayKey, i);
    const st = statusOf(data, k);
    if (st.kind === 'holiday' && st.label) {
      const prevSt = i > 0 ? statusOf(data, addDays(k, -1)) : null;
      if (!prevSt || prevSt.kind !== 'holiday' || prevSt.label !== st.label) {
        const art: NextTarget['art'] = st.label.includes('春节')
          ? 'lantern'
          : st.label.includes('中秋')
            ? 'moon'
            : 'gift';
        candidates.push({ key: k, label: holidayName(st.label), art });
        break;
      }
    }
  }

  if (!candidates.length) return null;
  candidates.sort((a, b) => a.key.localeCompare(b.key));
  return candidates[0];
}

/**
 * Computes the live countdown banner content.
 * - During an active workday shift, defaults to off-work countdown (`距离下班`).
 * - Outside work hours (or when user clicks to toggle), shows countdown to the next holiday/festival.
 */
export function computeCountdown(data: AppData, todayKey: string, now: number, prefer: 'auto' | CountdownKind = 'auto'): CountdownState {
  const s = data.settings;
  const en = isEn();
  const activeKey = activeShiftKey(now, s.workStart, s.workEnd, (k) => statusOf(data, k).workday);
  const win = activeKey ? shiftWindow(activeKey, s.workStart, s.workEnd) : null;
  const hasOffwork = !!(win && now < win.end);
  const nextFest = findNextCelebration(data, todayKey);
  const canToggle = hasOffwork && !!nextFest;

  const chosen: CountdownKind =
    prefer === 'offwork' && hasOffwork
      ? 'offwork'
      : prefer === 'festival' && nextFest
        ? 'festival'
        : hasOffwork
          ? 'offwork'
          : 'festival';

  if (chosen === 'offwork' && win) {
    return {
      kind: 'offwork',
      canToggle,
      caption: en ? 'Until off work' : '距离下班',
      parts: formatDurationParts(win.end - now),
      art: 'offwork',
      targetKey: todayKey,
    };
  }

  if (nextFest) {
    const diffDays = daysBetween(todayKey, nextFest.key);
    if (diffDays <= 0) {
      return {
        kind: 'festival',
        canToggle,
        caption: en ? 'Today is special' : '今天是节日',
        celebrate: en ? `Happy ${nextFest.label}!` : `${nextFest.label}快乐`,
        parts: [],
        art: nextFest.art,
        targetKey: nextFest.key,
      };
    }
    const targetMs = keyToDate(nextFest.key).getTime();
    return {
      kind: 'festival',
      canToggle,
      caption: en ? `Until ${nextFest.label}` : `距离${nextFest.label}`,
      parts: formatDurationParts(targetMs - now),
      art: nextFest.art,
      targetKey: nextFest.key,
    };
  }

  // Fallback: countdown to tomorrow
  const nextDay = addDays(todayKey, 1);
  return {
    kind: 'festival',
    canToggle: false,
    caption: en ? 'Until tomorrow' : '距离明天',
    parts: formatDurationParts(keyToDate(nextDay).getTime() - now),
    art: 'gift',
    targetKey: nextDay,
  };
}

/** Counts how many days in month `(y, m)` have a mood diary entry vs eligible days so far. */
export function monthDiaryProgress(data: AppData, y: number, m: number, todayKey: string): { done: number; total: number; future: boolean } {
  const days = new Date(y, m, 0).getDate();
  const firstKey = ymd(y, m, 1);
  const lastKey = ymd(y, m, days);
  if (firstKey > todayKey) return { done: 0, total: days, future: true };
  const cap = lastKey < todayKey ? days : Number(todayKey.slice(8, 10));
  let done = 0;
  for (let d = 1; d <= cap; d++) {
    if (latest(data.diary[ymd(y, m, d)])) done += 1;
  }
  return { done, total: cap, future: false };
}
