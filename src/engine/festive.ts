/**
 * HappyFoo's own festivals (batch 3): Christmas, New Year's Day and Chinese New Year.
 * Three layers (Q10, Q21): a countdown during the lead time (at most once a day), an outfit for
 * the last 7 days before (and on) the day, and a ~10 s effect the first time the pet shows up on
 * the day itself.
 */
import type { Species } from '../pets/types';
import { daysBetween } from './dates';
import { isEn } from '../i18n';
import { FESTIVALS, festivalOn, holidayName, nextFestival, type FestivalId } from './holidays';
import type { Settings } from './store';

/** The outfit goes on this many days before the festival. */
export const DRESS_DAYS = 7;

export interface Countdown {
  id: FestivalId;
  label: string;
  days: number;
}

export interface Festive {
  /** festivals still ahead and inside their lead time (tomorrow included, the day itself not) */
  countdowns: Countdown[];
  /** what the pet wears today: the nearest festival in its last 7 days, or on the day */
  dress: FestivalId | null;
  /** a festival is today */
  today: FestivalId | null;
}

export function festiveOn(s: Settings, key: string): Festive {
  const countdowns: Countdown[] = [];
  let dress: { id: FestivalId; days: number } | null = null;
  for (const f of FESTIVALS) {
    const set = s.festivals[f.id];
    if (!set?.on) continue;
    const k = nextFestival(f.id, key);
    if (!k) continue;
    const days = daysBetween(key, k);
    if (days >= 1 && days <= set.leadDays) countdowns.push({ id: f.id, label: f.label, days });
    if (days >= 0 && days <= DRESS_DAYS && (!dress || days < dress.days)) dress = { id: f.id, days };
  }
  countdowns.sort((a, b) => a.days - b.days);
  const t = festivalOn(key);
  return { countdowns, dress: dress?.id ?? null, today: t && s.festivals[t.id]?.on ? t.id : null };
}

/** "离圣诞节还有 24 天。" — Mitten states it, Bingo can't wait. */
export function countdownLine(sp: Species, c: Countdown): string {
  if (isEn()) {
    const name = holidayName(c.label);
    if (c.days === 1) return sp === 'cat' ? `${name} is tomorrow.` : `${name} is tomorrow!`;
    return sp === 'cat' ? `${c.days} days till ${name}.` : `Only ${c.days} more days till ${name}!`;
  }
  const name = c.id === 'cny' ? ` ${c.label} ` : c.label;
  if (c.days === 1) return sp === 'cat' ? `明天就是${name}了。` : `明天就是${name}了！`;
  return sp === 'cat' ? `离${name}还有 ${c.days} 天。` : `离${name}还有 ${c.days} 天！`;
}

/** What the pet says the first time it shows up on the day. */
const FEST_GREET: Record<FestivalId, Record<Species, string[]>> = {
  christmas: { cat: ['圣诞快乐。'], dog: ['圣诞快乐！', '圣诞快乐！今天有礼物吗！'] },
  newyear: { cat: ['新年快乐。'], dog: ['新年快乐！', '新的一年！新年快乐！'] },
  cny: { cat: ['过年好。'], dog: ['过年好！', '过年好！恭喜发财！'] },
};
const FEST_GREET_EN: Record<FestivalId, Record<Species, string[]>> = {
  christmas: { cat: ['Merry Christmas.'], dog: ['Merry Christmas!', 'Merry Christmas! Are there presents?!'] },
  newyear: { cat: ['Happy New Year.'], dog: ['Happy New Year!', 'A brand-new year! Happy New Year!'] },
  cny: { cat: ['Happy Chinese New Year.'], dog: ['Happy Chinese New Year!', 'Happy Chinese New Year! Lots of luck to you!'] },
};
export const festGreet = (id: FestivalId, sp: Species) => (isEn() ? FEST_GREET_EN : FEST_GREET)[id][sp];

export const festOk = (sp: Species) => (isEn() ? { cat: 'You too', dog: 'Yay!' } : { cat: '你也是', dog: '快乐！' })[sp];
