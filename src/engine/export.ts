/**
 * Diary export (2026-12-08): Markdown (a file a day, or a file a month), PDF and Word. One
 * document model feeds every format, so they hold the same things in the same order:
 * yearly briefs first, then each month with its brief, then its days.
 */
import { isEn, t } from '../i18n';
import { addDays, fmtDay, fmtMonth, ymd } from './dates';
import { buildBrief, briefOn, type Brief, type BriefRef } from './brief';
import { briefSections, briefSpan, briefTitle, dayInfo, dayLines, moodName } from './report';
import { latest, type AppData, type DiaryVersion } from './store';
import { PETS } from '../pets/specs';

export type ExportFormat = 'md-day' | 'md-month';

export interface ExportOpts {
  from: string;
  to: string;
  format: ExportFormat;
  diary: boolean;
  stats: boolean;
  briefs: boolean;
}

export interface DayRec {
  date: string;
  /** null: no diary that day (or diaries not included) */
  diary: DiaryVersion | null;
  /** the day's numbers, plans, holidays and events; empty when stats aren't included */
  lines: string[];
}

export interface MonthRec {
  y: number;
  m: number;
  brief: Brief | null;
  days: DayRec[];
}

export interface ExportDoc {
  title: string;
  from: string;
  to: string;
  /** whether diaries were asked for, so a day without one can say so */
  withDiary: boolean;
  petName: string;
  years: Brief[];
  months: MonthRec[];
}

/** The first day anything was written or recorded. */
export function firstRecord(d: AppData): string | null {
  const keys = [...Object.keys(d.diary), ...Object.keys(d.stats)].sort();
  return keys[0] ?? null;
}

export function collect(d: AppData, o: ExportOpts, todayKey: string): ExportDoc {
  const to = o.to < todayKey ? o.to : todayKey;
  const months: MonthRec[] = [];
  const byMonth = new Map<string, MonthRec>();
  for (let k = o.from; k <= to; k = addDays(k, 1)) {
    const v = o.diary ? latest(d.diary[k]) : null;
    const st = o.stats ? d.stats[k] : undefined;
    if (!v && !st) continue;
    const y = +k.slice(0, 4);
    const m = +k.slice(5, 7);
    const mk = k.slice(0, 7);
    let rec = byMonth.get(mk);
    if (!rec) {
      rec = { y, m, brief: null, days: [] };
      byMonth.set(mk, rec);
      months.push(rec);
    }
    rec.days.push({ date: k, diary: v, lines: o.stats ? dayLines(dayInfo(d, k)) : [] });
  }
  // briefs: every month in the range that has one; yearly ones when the range is longer than a month
  const years: Brief[] = [];
  if (o.briefs) {
    for (let k = o.from.slice(0, 7) + '-01'; k <= to; k = addDays(k, 40).slice(0, 7) + '-01') {
      const r: BriefRef = { kind: 'month', y: +k.slice(0, 4), m: +k.slice(5, 7) };
      if (!briefOn(d, 'month')) break;
      const b = buildBrief(d, r, todayKey);
      if (b.empty) continue;
      let rec = byMonth.get(k.slice(0, 7));
      if (!rec) {
        rec = { y: r.y, m: r.m!, brief: null, days: [] };
        byMonth.set(k.slice(0, 7), rec);
        months.push(rec);
      }
      rec.brief = b;
    }
    if (briefOn(d, 'year') && o.from.slice(0, 7) !== to.slice(0, 7)) {
      for (let y = +o.from.slice(0, 4); y <= +to.slice(0, 4); y++) {
        const b = buildBrief(d, { kind: 'year', y }, todayKey);
        if (!b.empty) years.push(b);
      }
    }
  }
  months.sort((a, b) => a.y - b.y || a.m - b.m);
  return {
    title: t('HappyFoo 心情日记'),
    from: o.from,
    to,
    withDiary: o.diary,
    petName: PETS[d.settings.petId].name,
    years,
    months,
  };
}

export const isEmpty = (doc: ExportDoc) => !doc.years.length && !doc.months.length;

// ---------- Markdown ----------
const quote = (s: string) =>
  s
    .split('\n')
    .map((l) => `> ${l}`.trimEnd())
    .join('\n');

const said = (name: string, line: string) => (isEn() ? `**${name}**: ${line}` : `**${name}**：${line}`);

export function dayHeading(rec: DayRec, withDiary: boolean): string {
  const tail = rec.diary ? (rec.diary.mood ? ` · ${moodName(rec.diary.mood)}` : '') : withDiary ? ` · ${t('没写日记')}` : '';
  return `${fmtDay(rec.date)}${tail}`;
}

export function dayMd(rec: DayRec, withDiary: boolean, level = 2): string {
  const out = [`${'#'.repeat(level)} ${dayHeading(rec, withDiary)}`, ''];
  if (rec.diary?.note) out.push(quote(rec.diary.note), '');
  if (rec.lines.length) out.push(...rec.lines.map((l) => `- ${l}`), '');
  return out.join('\n');
}

export function briefMd(b: Brief, petName: string, level = 1): string {
  const h = '#'.repeat(level);
  const out = [`${h} ${briefTitle(b.ref)}`, '', briefSpan(b), ''];
  for (const s of briefSections(b)) out.push(`${h}# ${s.h}`, '', ...s.lines.map((l) => `- ${l}`), '');
  if (b.line) out.push(said(petName, b.line), '');
  return out.join('\n');
}

export function monthMd(doc: ExportDoc, m: MonthRec): string {
  const out = [`# ${fmtMonth(m.y, m.m)}`, ''];
  if (m.brief) out.push(briefMd(m.brief, doc.petName, 2));
  for (const d of m.days) out.push(dayMd(d, doc.withDiary, 2));
  return out.join('\n');
}

const pad = (n: number) => String(n).padStart(2, '0');
export const monthBriefName = (m: MonthRec) => (isEn() ? `${m.y}-${pad(m.m)} monthly brief.md` : `${m.y}-${pad(m.m)} 月度简报.md`);
export const yearBriefName = (b: Brief) => (isEn() ? `${b.ref.y} yearly brief.md` : `${b.ref.y} 年度简报.md`);

export interface OutFile {
  name: string;
  data: Uint8Array;
}
const utf8 = (s: string) => new TextEncoder().encode(s);

/** The files of a Markdown export: a file a day (with briefs as their own files) or a file a month. */
export function markdownFiles(doc: ExportDoc, perDay: boolean): OutFile[] {
  const files: OutFile[] = doc.years.map((b) => ({ name: yearBriefName(b), data: utf8(briefMd(b, doc.petName)) }));
  for (const m of doc.months) {
    if (perDay) {
      if (m.brief) files.push({ name: monthBriefName(m), data: utf8(briefMd(m.brief, doc.petName)) });
      for (const d of m.days) files.push({ name: `${d.date}.md`, data: utf8(dayMd(d, doc.withDiary, 1)) });
    } else files.push({ name: `${m.y}-${pad(m.m)}.md`, data: utf8(monthMd(doc, m)) });
  }
  return files;
}

export const exportBaseName = (doc: ExportDoc) => `happyfoo-${isEn() ? 'diary' : '心情日记'}-${doc.from}_${doc.to}`;

// ---------- zip (stored, no compression: the files are small text) ----------
const CRC = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tbl[n] = c >>> 0;
  }
  return tbl;
})();
function crc32(b: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function zip(files: OutFile[], when = new Date()): Uint8Array {
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = utf8(f.name);
    const crc = crc32(f.data);
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true);
    head.setUint16(4, 20, true);
    head.setUint16(6, 0x0800, true); // names are UTF-8
    head.setUint16(8, 0, true);
    head.setUint16(10, time, true);
    head.setUint16(12, date, true);
    head.setUint32(14, crc, true);
    head.setUint32(18, f.data.length, true);
    head.setUint32(22, f.data.length, true);
    head.setUint16(26, name.length, true);
    head.setUint16(28, 0, true);
    parts.push(new Uint8Array(head.buffer), name, f.data);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, 0, true);
    cd.setUint16(12, time, true);
    cd.setUint16(14, date, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, f.data.length, true);
    cd.setUint32(24, f.data.length, true);
    cd.setUint16(28, name.length, true);
    cd.setUint32(42, offset, true);
    central.push(new Uint8Array(cd.buffer), name);
    offset += 30 + name.length + f.data.length;
  }
  const cdSize = central.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true);
  end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** First and last day of a month (1-based) or of a year. */
export const keyRange = (y: number, m?: number): [string, string] => (m ? [ymd(y, m, 1), ymd(y, m + 1, 0)] : [ymd(y, 1, 1), ymd(y, 12, 31)]);
