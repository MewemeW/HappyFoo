/**
 * Public holidays for the calendar and for "is today a workday".
 *
 *  - China: `chinese-days` — the State Council's schedule of days off and make-up workdays
 *    (调休上班), bundled offline (2026 and 2027 are in it).
 *  - US, UK (England & Wales), Japan: `date-holidays` (data CC-BY-SA 4.0, credited in the
 *    README). Its own Chinese names are patchy, so names come from the table below; a name it
 *    adds later shows in English until it's added here.
 *  - The lunar calendar and the date of Chinese New Year: `tyme4ts`.
 * Only official days off are taken from the libraries; the common festivals that are nobody's day
 * off (Valentine's Day, Halloween…) are listed below, shown only if you mark them.
 */
import { getDayDetail } from 'chinese-days';
import Holidays from 'date-holidays';
import { LunarDay, SolarDay } from 'tyme4ts';
import { isEn } from '../i18n';
import { addDays, easter, nthWeekday, weekday, ymd } from './dates';

export interface Country {
  id: string;
  label: string;
}
export const COUNTRIES: Country[] = [
  { id: 'CN', label: '中国' },
  { id: 'US', label: '美国' },
  { id: 'GB', label: '英国' },
  { id: 'JP', label: '日本' },
];
const COUNTRY_EN: Record<string, string> = { CN: 'China', US: 'United States', GB: 'United Kingdom', JP: 'Japan', INTL: 'Other' };
export const countryLabel = (id: string) => (isEn() ? COUNTRY_EN[id] : COUNTRIES.find((c) => c.id === id)?.label) ?? id;

export interface Holiday {
  country: string;
  name: string;
  /** a day off work */
  off: boolean;
  /** not yet confirmed by an official schedule */
  tentative?: boolean;
}

type Table = Map<string, Holiday[]>;

function put(t: Table, key: string, h: Holiday) {
  const list = t.get(key) ?? [];
  list.push(h);
  t.set(key, list);
}

// ---------- China (chinese-days) ----------
/** Make-up workdays (调休上班) on weekends, with the holiday they pay for. Filled per year. */
const CN_MAKEUP = new Map<string, string>();
const CN_NAMES: Record<string, string> = { 清明: '清明节', 端午: '端午节', 中秋: '中秋节' };

function china(y: number, t: Table) {
  for (let k = ymd(y, 1, 1); k.startsWith(String(y)); k = addDays(k, 1)) {
    const d = getDayDetail(k);
    // "Spring Festival,春节,4" on holidays and on make-up days; "Saturday" etc. otherwise
    const parts = d.name.split(',');
    if (parts.length < 2) continue;
    const name = CN_NAMES[parts[1]] ?? parts[1];
    if (!d.work) put(t, k, { country: 'CN', name, off: true });
    else if (weekday(k) === 0 || weekday(k) === 6) CN_MAKEUP.set(k, name);
  }
}

// ---------- US, UK, Japan (date-holidays) ----------
const ZH: Record<string, Record<string, string>> = {
  US: {
    'New Year’s Day': '新年',
    'Martin Luther King Jr. Day': '马丁·路德·金纪念日',
    'Washington’s Birthday': '总统日',
    'Memorial Day': '阵亡将士纪念日',
    Juneteenth: '六月节',
    'Independence Day': '独立日',
    'Labour Day': '劳动节',
    'Labor Day': '劳动节',
    'Columbus Day': '哥伦布日',
    'Veterans Day': '退伍军人节',
    'Thanksgiving Day': '感恩节',
    'Christmas Day': '圣诞节',
  },
  GB: {
    'New Year’s Day': '新年',
    'Good Friday': '耶稣受难日',
    'Easter Monday': '复活节星期一',
    'Early May bank holiday': '五月银行假日',
    'Spring bank holiday': '春季银行假日',
    'Summer bank holiday': '夏季银行假日',
    'Christmas Day': '圣诞节',
    'Boxing Day': '节礼日',
  },
  JP: {
    'New Year’s Day': '元日',
    'Coming of Age Day': '成人之日',
    'Foundation Day': '建国纪念日',
    'Emperor’s Birthday': '天皇诞生日',
    'Spring Equinox Day': '春分之日',
    'Showa Day': '昭和之日',
    'Constitution Day': '宪法纪念日',
    'Greenery Day': '绿之日',
    'Children’s Day': '儿童之日',
    'Marine Day': '海之日',
    'Mountain Day': '山之日',
    'Respect-for-the-Aged Day': '敬老之日',
    'Citizens’ Holiday': '国民休息日',
    'Autumnal Equinox Day': '秋分之日',
    'Sports Day': '体育之日',
    'Culture Day': '文化之日',
    'Labor Thanksgiving Day': '勤劳感谢日',
  },
};
const SUBSTITUTE = ' (substitute day)';

/**
 * Holiday names are kept in Chinese inside the app (they are the keys of marked festivals), and
 * shown in English through this table when the interface is English.
 */
const NAME_EN: Record<string, string> = {
  // China
  元旦: 'New Year’s Day',
  春节: 'Chinese New Year',
  清明节: 'Qingming Festival',
  劳动节: 'Labour Day',
  端午节: 'Dragon Boat Festival',
  中秋节: 'Mid-Autumn Festival',
  国庆节: 'National Day',
  '国庆节、中秋节': 'National Day & Mid-Autumn Festival',
  // common festivals
  情人节: 'Valentine’s Day',
  复活节: 'Easter',
  母亲节: 'Mother’s Day',
  父亲节: 'Father’s Day',
  万圣节: 'Halloween',
  平安夜: 'Christmas Eve',
  圣诞节: 'Christmas',
  振替休日: 'Substitute holiday',
  新年: 'New Year’s Day',
};
for (const table of Object.values(ZH)) for (const [en, zh] of Object.entries(table)) NAME_EN[zh] ??= en;

/** A holiday's name for display: Chinese as stored, or English when the interface is English. */
export function holidayName(name: string): string {
  if (!isEn()) return name;
  if (name.endsWith('（补休）')) return `${holidayName(name.slice(0, -4))} (substitute day)`;
  return NAME_EN[name] ?? name;
}
/** England & Wales for the UK: Scotland and Northern Ireland have a few days of their own. */
const REGION: Record<string, [string, string?]> = { US: ['US'], GB: ['GB', 'ENG'], JP: ['JP'] };
const libs = new Map<string, Holidays>();

function abroad(country: string, y: number, t: Table) {
  const [c, region] = REGION[country];
  let hd = libs.get(country);
  if (!hd) {
    hd = region ? new Holidays(c, region) : new Holidays(c);
    libs.set(country, hd);
  }
  for (const h of hd.getHolidays(y, 'en')) {
    // only days off: not bank-only days, observances or school holidays
    if (h.type !== 'public') continue;
    const sub = h.name.endsWith(SUBSTITUTE);
    const en = sub ? h.name.slice(0, -SUBSTITUTE.length) : h.name;
    const zh = ZH[country][en] ?? en;
    // Japan calls every substitute day 振替休日; elsewhere it's the holiday's own day off
    const name = sub ? (country === 'JP' ? '振替休日' : `${zh}（补休）`) : zh;
    put(t, h.date.slice(0, 10), { country, name, off: true });
  }
}

// ---------- common festivals that are nobody's day off (shown only if you mark them) ----------
export const INTL = 'INTL';
function intl(y: number, t: Table) {
  const add = (k: string, name: string) => put(t, k, { country: INTL, name, off: false });
  add(ymd(y, 2, 14), '情人节');
  add(easter(y), '复活节');
  add(nthWeekday(y, 5, 0, 2), '母亲节');
  add(nthWeekday(y, 6, 0, 3), '父亲节');
  add(ymd(y, 10, 31), '万圣节');
  add(ymd(y, 12, 24), '平安夜');
  add(ymd(y, 12, 25), '圣诞节');
}

const BUILDERS: Record<string, (y: number, t: Table) => void> = {
  CN: china,
  US: (y, t) => abroad('US', y, t),
  GB: (y, t) => abroad('GB', y, t),
  JP: (y, t) => abroad('JP', y, t),
  INTL: intl,
};
const cache = new Map<string, Table>();

function table(country: string, y: number): Table {
  const id = `${country}${y}`;
  let t = cache.get(id);
  if (!t) {
    t = new Map();
    BUILDERS[country]?.(y, t);
    cache.set(id, t);
  }
  return t;
}

export function holidaysOn(key: string, countries: string[]): Holiday[] {
  const y = Number(key.slice(0, 4));
  return countries.flatMap((c) => table(c, y).get(key) ?? []);
}

/** Substitute days are not festivals of their own, so they can't be marked. */
const notMarkable = (name: string) => name === '振替休日' || name.endsWith('（补休）');

/** Each festival of a country (or INTL) once, at its next date within a year from `from`. */
export function markable(country: string, from: string): { name: string; key: string }[] {
  const y = Number(from.slice(0, 4));
  const seen = new Map<string, string>();
  for (const yy of [y, y + 1]) {
    for (const [k, list] of [...table(country, yy).entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      if (k < from || k > addDays(from, 365)) continue;
      for (const h of list) if (!seen.has(h.name) && !notMarkable(h.name)) seen.set(h.name, k);
    }
  }
  return [...seen].map(([name, key]) => ({ name, key })).sort((a, b) => a.key.localeCompare(b.key));
}

export const markId = (country: string, name: string) => `${country}:${name}`;

export type DayKind = 'work' | 'rest' | 'holiday' | 'makeup';

export interface DayStatus {
  workday: boolean;
  kind: DayKind;
  /** holiday name, or the holiday a make-up workday pays for */
  label?: string;
  tentative?: boolean;
}

/**
 * Whether a day is a workday for you: the main country decides days off and (for China)
 * make-up workdays; otherwise your chosen workdays apply.
 */
export function dayStatus(key: string, mainCountry: string, workdays: number[]): DayStatus {
  if (mainCountry === 'CN') {
    table('CN', Number(key.slice(0, 4)));
    const m = CN_MAKEUP.get(key);
    if (m) return { workday: true, kind: 'makeup', label: m };
  }
  const off = holidaysOn(key, [mainCountry]).find((h) => h.off);
  if (off) return { workday: false, kind: 'holiday', label: off.name, tentative: off.tentative };
  return workdays.includes(weekday(key)) ? { workday: true, kind: 'work' } : { workday: false, kind: 'rest' };
}

// ---------- HappyFoo's own festivals (effects come in batch 3) ----------
export type FestivalId = 'christmas' | 'newyear' | 'cny';
export const FESTIVALS: { id: FestivalId; label: string; date: (y: number) => string }[] = [
  { id: 'christmas', label: '圣诞节', date: (y) => ymd(y, 12, 25) },
  { id: 'newyear', label: '元旦', date: (y) => ymd(y, 1, 1) },
  // Chinese New Year: the first day of the first lunar month that falls in year y
  { id: 'cny', label: 'Chinese New Year', date: (y) => lunarNewYear(y) },
];

function lunarNewYear(y: number): string {
  const d = LunarDay.fromYmd(y, 1, 1).getSolarDay();
  return ymd(d.getYear(), d.getMonth(), d.getDay());
}

/**
 * The lunar date to write small under a day in the calendar: the month's name on its first day
 * (正月, 腊月…), otherwise the day (初二, 十五…); a lunar festival (元宵节, 七夕…) or a solar term
 * (冬至, 清明…) wins when the day has one.
 */
export function lunarLabel(key: string): { text: string; special: boolean } {
  const [y, m, d] = key.split('-').map(Number);
  const s = SolarDay.fromYmd(y, m, d);
  const l = s.getLunarDay();
  const en = isEn();
  const fest = l.getFestival();
  if (fest) return { text: en ? LUNAR_EN[fest.getName()] ?? '' : fest.getName(), special: true };
  const term = s.getTermDay();
  if (term.getDayIndex() === 0) return { text: en ? LUNAR_EN[term.getName()] ?? '' : term.getName(), special: true };
  // plain lunar days (初二, 十五…) mean little in English, so they're left out there
  if (en) return { text: '', special: false };
  return { text: l.getDay() === 1 ? l.getLunarMonth().getName() : l.getName(), special: false };
}

/** Lunar festivals and the 24 solar terms in English. */
const LUNAR_EN: Record<string, string> = {
  春节: 'Chinese New Year',
  元宵节: 'Lantern Festival',
  龙头节: 'Dragon Head-raising',
  上巳节: 'Shangsi Festival',
  清明节: 'Qingming',
  端午节: 'Dragon Boat Festival',
  七夕节: 'Qixi Festival',
  中元节: 'Ghost Festival',
  中秋节: 'Mid-Autumn Festival',
  重阳节: 'Double Ninth',
  冬至节: 'Winter Solstice',
  腊八节: 'Laba Festival',
  除夕: 'Chinese New Year’s Eve',
  立春: 'Start of Spring',
  雨水: 'Rain Water',
  惊蛰: 'Awakening of Insects',
  春分: 'Spring Equinox',
  清明: 'Qingming',
  谷雨: 'Grain Rain',
  立夏: 'Start of Summer',
  小满: 'Grain Buds',
  芒种: 'Grain in Ear',
  夏至: 'Summer Solstice',
  小暑: 'Minor Heat',
  大暑: 'Major Heat',
  立秋: 'Start of Autumn',
  处暑: 'End of Heat',
  白露: 'White Dew',
  秋分: 'Autumn Equinox',
  寒露: 'Cold Dew',
  霜降: 'Frost’s Descent',
  立冬: 'Start of Winter',
  小雪: 'Minor Snow',
  大雪: 'Major Snow',
  冬至: 'Winter Solstice',
  小寒: 'Minor Cold',
  大寒: 'Major Cold',
};

export function festivalOn(key: string): { id: FestivalId; label: string } | undefined {
  const y = Number(key.slice(0, 4));
  return FESTIVALS.find((f) => f.date(y) === key);
}

/** The next date of a festival on or after `from`. */
export function nextFestival(id: FestivalId, from: string): string {
  const f = FESTIVALS.find((x) => x.id === id)!;
  const y = Number(from.slice(0, 4));
  for (const yy of [y, y + 1]) {
    const k = f.date(yy);
    if (k && k >= from) return k;
  }
  return '';
}
