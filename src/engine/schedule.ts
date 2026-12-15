/**
 * Work-hour and shift-window math shared by the engine and the UI.
 *
 * When `workEnd` is earlier than `workStart` (e.g. 17:00–02:30), the shift crosses midnight and ends
 * on the following calendar day. That shift still belongs to the workday it started on (e.g. a
 * Friday 17:00 shift keeps running into Saturday 02:30 even if Saturday is a day off).
 */
import { addDays, dayKey, keyToDate } from './dates';
import { hm } from './defaults';

const MIN = 60_000;

/** Local wall-clock timestamp for `key` (YYYY-MM-DD) at `min` minutes after 00:00 (DST-safe). */
function atMin(key: string, min: number): number {
  const d = keyToDate(key);
  d.setHours(Math.floor(min / 60), min % 60, 0, 0);
  return d.getTime();
}

/** Valid when start and end differ (equal means a 0-length / ambiguous shift). */
export function isWorkHoursValid(workStart: string, workEnd: string): boolean {
  return hm(workStart) !== hm(workEnd);
}

/** True when work ends on the next calendar day (e.g. 17:00 → 02:30, or 18:00 → 00:00). */
export function isOvernight(workStart: string, workEnd: string): boolean {
  return hm(workEnd) < hm(workStart);
}

/**
 * Valid break range:
 * - Normally `end > start` (e.g. 12:00–13:30, 21:00–22:00, 00:30–01:30).
 * - On an overnight shift, a break may also cross midnight within the shift (e.g. 23:30–00:30 or
 *   23:00–00:00 when `start >= workStart` and `end <= workEnd`).
 */
export function isLunchValid(workStart: string, workEnd: string, lunch: readonly [string, string]): boolean {
  const l0 = hm(lunch[0]);
  const l1 = hm(lunch[1]);
  if (l1 > l0) return true;
  if (l1 < l0 && isOvernight(workStart, workEnd)) {
    return l0 >= hm(workStart) && l1 <= hm(workEnd);
  }
  return false;
}

/** True when a valid break itself crosses midnight (e.g. 23:30 → 00:30 during an overnight shift). */
export function isLunchOvernight(workStart: string, workEnd: string, lunch: readonly [string, string]): boolean {
  return isLunchValid(workStart, workEnd, lunch) && hm(lunch[1]) < hm(lunch[0]);
}

/** True when a valid break on an overnight shift falls in the post-midnight portion (e.g. 00:30–01:30). */
export function isLunchAfterMidnight(workStart: string, workEnd: string, lunch: readonly [string, string]): boolean {
  return isOvernight(workStart, workEnd) && isLunchValid(workStart, workEnd, lunch) && hm(lunch[0]) < hm(workEnd) && hm(lunch[1]) > hm(lunch[0]);
}

/** Post-shift grace period (minutes) before the shift-day rolls over and off-work catch-up expires. */
export function shiftGraceMin(workStart: string, workEnd: string): number {
  if (!isOvernight(workStart, workEnd)) return 180;
  const gap = hm(workStart) - hm(workEnd);
  return Math.min(180, Math.floor(gap / 2));
}

export function shiftGraceMs(workStart: string, workEnd: string): number {
  return shiftGraceMin(workStart, workEnd) * MIN;
}

/** Minute-of-day (0..1439) when an overnight shift's day rolls over to the next shift-day (0 for day shifts). */
export function shiftCutoffMin(workStart: string, workEnd: string): number {
  if (!isOvernight(workStart, workEnd)) return 0;
  return hm(workEnd) + shiftGraceMin(workStart, workEnd);
}

/**
 * The date key (YYYY-MM-DD) of the shift-day that `now` belongs to.
 * For day shifts this is always `dayKey(now)`. For overnight shifts, times before the post-shift
 * rollover (`workEnd + grace`) still belong to the previous calendar day's shift so stats, plans,
 * off-work notices and mood diary stay together across midnight.
 */
export function shiftKey(now: number, workStart: string, workEnd: string): string {
  const key = dayKey(now);
  const cutoff = shiftCutoffMin(workStart, workEnd);
  if (cutoff <= 0) return key;
  const d = new Date(now);
  const m = d.getHours() * 60 + d.getMinutes();
  return m < cutoff ? addDays(key, -1) : key;
}

/** Start and end timestamps of the shift belonging to `sKey` (YYYY-MM-DD), or null if hours are invalid. */
export function shiftWindow(sKey: string, workStart: string, workEnd: string): { start: number; end: number } | null {
  if (!isWorkHoursValid(workStart, workEnd)) return null;
  const start = atMin(sKey, hm(workStart));
  const end = atMin(isOvernight(workStart, workEnd) ? addDays(sKey, 1) : sKey, hm(workEnd));
  return { start, end };
}

/**
 * Start and end timestamps of the break belonging to shift-day `sKey`, or null if the break range
 * is invalid.
 */
export function lunchWindow(
  sKey: string,
  workStart: string,
  workEnd: string,
  lunch: readonly [string, string],
): { start: number; end: number } | null {
  if (!isLunchValid(workStart, workEnd, lunch)) return null;
  const l0 = hm(lunch[0]);
  const l1 = hm(lunch[1]);
  if (!isOvernight(workStart, workEnd)) {
    return { start: atMin(sKey, l0), end: atMin(sKey, l1) };
  }
  if (l1 < l0) {
    // crosses midnight inside the overnight shift (e.g. 23:30 → 00:30)
    return { start: atMin(sKey, l0), end: atMin(addDays(sKey, 1), l1) };
  }
  if (l0 < hm(workEnd)) {
    // post-midnight break inside the overnight shift (e.g. 00:30 → 01:30)
    const next = addDays(sKey, 1);
    return { start: atMin(next, l0), end: atMin(next, l1) };
  }
  // evening break before midnight (e.g. 21:00–22:00) or daytime break outside the shift (e.g. 12:00–14:00)
  return { start: atMin(sKey, l0), end: atMin(sKey, l1) };
}

/** If `now` falls inside an active workday shift, returns that shift's start date key; otherwise null. */
export function activeShiftKey(now: number, workStart: string, workEnd: string, isWorkdayKey: (key: string) => boolean): string | null {
  const sKey = shiftKey(now, workStart, workEnd);
  if (!isWorkdayKey(sKey)) return null;
  const w = shiftWindow(sKey, workStart, workEnd);
  return w && now >= w.start && now < w.end ? sKey : null;
}

/** Moves the lunch break to start at `start`, keeping its length (wraps past midnight during an overnight shift). */
export function moveLunch([from, to]: readonly [string, string], start: string, workStart = '09:00', workEnd = '18:00'): [string, string] {
  const valid = isLunchValid(workStart, workEnd, [from, to]);
  const len = valid ? Math.max(5, (hm(to) - hm(from) + 1440) % 1440) : 5;
  const startMin = hm(start);
  const end =
    isOvernight(workStart, workEnd) && startMin >= hm(workStart)
      ? Math.min(startMin + len, 1440 + hm(workEnd)) % 1440
      : Math.min(startMin + len, 23 * 60 + 55);
  const hhmm = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
  return [start, hhmm(end)];
}
