/** The export window in the calendar: what range, which format, what to include, and how to import it elsewhere. */
import { useState } from 'react';
import { t } from '../i18n';
import { fmtDay } from '../engine/dates';
import { collect, exportBaseName, firstRecord, isEmpty, keyRange, markdownFiles, zip, type ExportFormat, type ExportOpts } from '../engine/export';
import type { AppData } from '../engine/store';
import { Toggle } from './hand';

type Range = 'month' | 'year' | 'all' | 'custom';

const FORMATS: [ExportFormat, string, string][] = [
  ['md-day', '日记文件包', '一天一篇，打成一个压缩包。文件是 Markdown（.md），Obsidian、Notion 都能直接导入。'],
  ['md-month', '月度合集', '一个月一篇，从头读到尾。也是 Markdown（.md）；跨几个月时打成一个压缩包。'],
];

function saveBytes(name: string, data: Uint8Array | string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function ExportView({ data, todayKey, onBack }: { data: AppData; todayKey: string; onBack: () => void }) {
  const s = data.settings;
  const [range, setRange] = useState<Range>('month');
  const [from, setFrom] = useState(keyRange(+todayKey.slice(0, 4), +todayKey.slice(5, 7))[0]);
  const [to, setTo] = useState(todayKey);
  const [format, setFormat] = useState<ExportFormat>('md-day');
  const [diary, setDiary] = useState(true);
  const [stats, setStats] = useState(true);
  const [briefs, setBriefs] = useState(s.briefMonthly || s.briefYearly);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [help, setHelp] = useState(false);

  const y = +todayKey.slice(0, 4);
  const span: [string, string] =
    range === 'month' ? keyRange(y, +todayKey.slice(5, 7)) : range === 'year' ? keyRange(y) : range === 'all' ? [firstRecord(data) ?? todayKey, todayKey] : from <= to ? [from, to] : [to, from];
  const opts: ExportOpts = { from: span[0], to: span[1], format, diary, stats, briefs };
  const doc = collect(data, opts, todayKey);
  const days = doc.months.reduce((n, m) => n + m.days.length, 0);
  const nBriefs = doc.years.length + doc.months.filter((m) => m.brief).length;
  const empty = isEmpty(doc) || (!diary && !stats && !briefs);

  const run = async () => {
    setBusy(true);
    setMsg('');
    try {
      const files = markdownFiles(doc, format === 'md-day');
      if (files.length === 1 && format === 'md-month') saveBytes(files[0].name, files[0].data, 'text/markdown;charset=utf-8');
      else saveBytes(`${exportBaseName(doc)}.zip`, zip(files), 'application/zip');
      setMsg(t('导出好了，在下载文件夹里。'));
    } catch {
      setMsg(t('导出没成功，再试一次？'));
    }
    setBusy(false);
  };

  return (
    <div className="export">
      <div className="f-row">
        <button type="button" className="link" onClick={onBack}>
          {t('← 回到日历')}
        </button>
      </div>
      <h3 className="brief-h">{t('导出日记和统计')}</h3>

      <span className="tm-label">{t('1. 范围')}</span>
      <div className="tm-chips" role="radiogroup">
        {(
          [
            ['month', t('这个月')],
            ['year', t('今年')],
            ['all', t('全部')],
            ['custom', t('自己选')],
          ] as [Range, string][]
        ).map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={range === k} className={`chip ${range === k ? 'on' : ''}`} onClick={() => setRange(k)}>
            {l}
          </button>
        ))}
      </div>
      {range === 'custom' ? (
        <div className="f-row">
          <input type="date" className="tm-input date" value={from} max={todayKey} aria-label={t('从哪天')} onChange={(e) => e.target.value && setFrom(e.target.value)} />
          <span className="f-dash">–</span>
          <input type="date" className="tm-input date" value={to} max={todayKey} aria-label={t('到哪天')} onChange={(e) => e.target.value && setTo(e.target.value)} />
        </div>
      ) : (
        <p className="tm-note">{`${fmtDay(span[0])} – ${fmtDay(span[1] < todayKey ? span[1] : todayKey)}`}</p>
      )}

      <span className="tm-label">{t('2. 格式')}</span>
      <div className="exp-formats" role="radiogroup">
        {FORMATS.map(([k, l, note]) => (
          <button key={k} type="button" role="radio" aria-checked={format === k} className={`exp-format ${format === k ? 'on' : ''}`} onClick={() => setFormat(k)}>
            <b>{t(l)}</b>
            <small>{t(note)}</small>
          </button>
        ))}
      </div>

      <span className="tm-label">{t('3. 包含')}</span>
      <div className="f-rows">
        <Toggle on={diary} onChange={setDiary}>
          {t('日记（心情和写的话，只导最新的版本）')}
        </Toggle>
        <Toggle on={stats} onChange={setStats}>
          {t('每天的统计（提醒做了几次、共同奋战、下班后想做的事、节日和事件）')}
        </Toggle>
        {s.briefMonthly || s.briefYearly ? (
          <Toggle on={briefs} onChange={setBriefs}>
            {t('月度和年度简报')}
          </Toggle>
        ) : null}
      </div>

      <div className="f-row exp-go">
        <button type="button" className="btn primary" disabled={empty || busy} onClick={() => void run()}>
          {t('导出')}
        </button>
        <span className="f-dash">{empty ? t('这段时间没有可以导出的内容。') : t('{days} 天，{briefs} 份简报', { days, briefs: nBriefs })}</span>
      </div>
      {msg ? <p className="todo-status">{msg}</p> : null}

      <button type="button" className="link exp-help-btn" aria-expanded={help} onClick={() => setHelp(!help)}>
        {help ? t('收起') : t('怎么导入到其他软件？')}
      </button>
      {help ? (
        <dl className="exp-help">
          <dt>Obsidian</dt>
          <dd>{t('选"日记文件包"。解压后把文件夹拖进你的库里。文件名是日期（比如 2026-12-08.md），正好当每日笔记用。')}</dd>
          <dt>Notion</dt>
          <dd>{t('在 Notion 左侧点"设置"→"导入"，选 Markdown，上传导出的压缩包，每篇变成一个页面。')}</dd>
          <dt>{t('其他软件')}</dt>
          <dd>{t('.md 是纯文本，记事本、Typora 等都能打开。')}</dd>
        </dl>
      ) : null}
    </div>
  );
}
