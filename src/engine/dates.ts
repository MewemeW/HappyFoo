/** Calendar-day helpers. A day is keyed as 'YYYY-MM-DD' in local time. */

import { isEn } from '../i18n';

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(t: number | Date): string {
  const d = typeof t === 'number' ? new Date(t) : t;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function keyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function ymd(y: number, m: number, d: number): string {
  // m is 1-based; Date normalises overflow (e.g. day 0 = last day of previous month)
  return dayKey(new Date(y, m - 1, d));
}

export function addDays(key: string, n: number): string {
  const d = keyToDate(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((keyToDate(b).getTime() - keyToDate(a).getTime()) / 86_400_000);
}

const WEEK_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const WEEK_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEK_SHORT_ZH = ['日', '一', '二', '三', '四', '五', '六'];
const WEEK_SHORT_EN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LONG_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** 周四 / Thu (0 = Sunday) */
export const weekName = (wd: number) => (isEn() ? WEEK_EN : WEEK_ZH)[wd];
/** 四 / T — calendar column heads and the workday boxes */
export const weekShort = (wd: number) => (isEn() ? WEEK_SHORT_EN : WEEK_SHORT_ZH)[wd];
/** 2026 年 11 月 / November 2026 (m is 1-based) */
export const fmtMonth = (y: number, m: number) => (isEn() ? `${MONTH_LONG_EN[m - 1]} ${y}` : `${y} 年 ${m} 月`);
/** 11月26日 / Nov 26 */
export function fmtMD(key: string): string {
  const d = keyToDate(key);
  return isEn() ? `${MONTH_EN[d.getMonth()]} ${d.getDate()}` : `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function weekday(key: string): number {
  return keyToDate(key).getDay();
}

/** 11月26日 周四 / Thu, Nov 26 */
export function fmtDay(key: string): string {
  const d = keyToDate(key);
  return isEn() ? `${WEEK_EN[d.getDay()]}, ${fmtMD(key)}` : `${fmtMD(key)} ${WEEK_ZH[d.getDay()]}`;
}

/** The n-th given weekday of a month (n = -1 for the last one). m is 1-based. */
export function nthWeekday(y: number, m: number, wd: number, n: number): string {
  if (n > 0) {
    const first = new Date(y, m - 1, 1).getDay();
    return ymd(y, m, 1 + ((wd - first + 7) % 7) + (n - 1) * 7);
  }
  const lastDate = new Date(y, m, 0);
  const back = (lastDate.getDay() - wd + 7) % 7;
  return ymd(y, m, lastDate.getDate() - back);
}

/** Gregorian Easter Sunday (anonymous algorithm). */
export function easter(y: number): string {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymd(y, month, day);
}
