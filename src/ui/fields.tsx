/**
 * Setting groups shared by the first-run wizard and the settings panel. Each takes the current
 * settings and a `set` that patches them, so the wizard can edit a draft and the panel the real thing.
 */
import { useEffect, useRef, useState } from 'react';
import { isDesktop } from '../desktop/native';
import { PETS, PET_ORDER } from '../pets/specs';
import { weekShort } from '../engine/dates';
import { COUNTRIES, FESTIVALS, INTL, countryLabel, holidayName, markId, markable, type FestivalId } from '../engine/holidays';
import { fmtDay } from '../engine/dates';
import { isEn, joinList, t } from '../i18n';
import { DEFAULT_SETTINGS, newId, type MarkMode, type ReminderSetting, type Settings } from '../engine/store';
import { DEFAULT_EN } from '../engine/defaults';
import { isLunchAfterMidnight, isLunchOvernight, isLunchValid, isOvernight, isWorkHoursValid, moveLunch } from '../engine/schedule';
export { moveLunch };
import { PetArt } from '../petsv3/PetArt';
import { Circled, Toggle } from './hand';

export const INKS = [
  { id: 'blue', label: '蓝', color: '#2E6BD1' },
  { id: 'orange', label: '橘', color: '#E0691F' },
  { id: 'pink', label: '粉', color: '#D6558A' },
  { id: 'grey', label: '灰', color: '#5C5F66' },
];

export interface FieldProps {
  s: Settings;
  set: (patch: Partial<Settings>) => void;
}

const speciesOf = (s: Settings) => PETS[s.petId].species;

// ---------- 1. pet and line colour ----------
export function PetPicker({ s, set }: FieldProps) {
  return (
    <div className="f-pets">
      <div className="pet-cards">
        {PET_ORDER.map((id) => (
          <button key={id} type="button" className={`box pet-card ${s.petId === id ? 'on' : ''}`} aria-pressed={s.petId === id} onClick={() => set({ petId: id })}>
            <span className="pet-prev">
              <PetArt spec={PETS[id]} pose="idle" toward zoom={1.5} />
            </span>
            <span className="box-title">{PETS[id].name}</span>
            <span className="box-sub">{t(PETS[id].species === 'cat' ? '线条猫，话少、有点傲娇' : '西高地小狗，精神、热情')}</span>
          </button>
        ))}
      </div>
      <div className="tm-group">
        <span className="tm-label">{t('线条')}</span>
        <div className="tm-chips">
          {INKS.map((c) => (
            <button key={c.id} type="button" className="swatch-btn" aria-label={t(c.label)} aria-pressed={s.ink === c.color} onClick={() => set({ ink: c.color })}>
              <Circled on={s.ink === c.color}>
                <i className="swatch" style={{ background: c.color }} />
              </Circled>
            </button>
          ))}
        </div>
        <span className="tm-note inline">{t('整个界面的强调色也跟着变')}</span>
      </div>
    </div>
  );
}

// ---------- 2. work hours ----------
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINS = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

/** 24-hour time as two small pickers (the browser's own time box shows 12-hour AM/PM in some locales). */
export function TimeIn({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [h, m] = (value || '09:00').split(':');
  const mins = MINS.includes(m) ? MINS : [...MINS, m].sort();
  return (
    <span className="time-in" role="group" aria-label={label}>
      <select className="tm-input sel" value={h} aria-label={t('{label}（时）', { label })} onChange={(e) => onChange(`${e.target.value}:${m}`)}>
        {HOURS.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <b>:</b>
      <select className="tm-input sel" value={m} aria-label={t('{label}（分）', { label })} onChange={(e) => onChange(`${h}:${e.target.value}`)}>
        {mins.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </span>
  );
}

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function WorkHours({ s, set }: FieldProps) {
  const overnight = isOvernight(s.workStart, s.workEnd);
  const bad = !isWorkHoursValid(s.workStart, s.workEnd);
  const badLunch = !isLunchValid(s.workStart, s.workEnd, s.lunch);
  const lunchNextDay = !badLunch && (isLunchOvernight(s.workStart, s.workEnd, s.lunch) || isLunchAfterMidnight(s.workStart, s.workEnd, s.lunch));
  return (
    <div className="f-rows">
      <div className="f-row">
        <span className="f-label">{t('上班')}</span>
        <TimeIn value={s.workStart} label={t('上班时间')} onChange={(v) => set({ workStart: v })} />
        <span className="f-dash">{t('到')}</span>
        <TimeIn value={s.workEnd} label={t('下班时间')} onChange={(v) => set({ workEnd: v })} />
        {overnight ? <span className="f-badge">{t('次日')}</span> : null}
      </div>
      {bad ? <p className="f-warn">{t('下班时间不能和上班时间相同。')}</p> : null}
      {overnight ? <p className="tm-note inline">{t('工作日 {start} 上班，次日 {end} 下班。', { start: s.workStart, end: s.workEnd })}</p> : null}
      <div className="f-row">
        <span className="f-label">{t('午休')}</span>
        <TimeIn value={s.lunch[0]} label={t('午休开始')} onChange={(v) => set({ lunch: [v, s.lunch[1]] })} />
        <span className="f-dash">{t('到')}</span>
        <TimeIn value={s.lunch[1]} label={t('午休结束')} onChange={(v) => set({ lunch: [s.lunch[0], v] })} />
        {lunchNextDay ? <span className="f-badge">{t('次日')}</span> : null}
      </div>
      {badLunch ? <p className="f-warn">{t('午休结束要晚于开始。')}</p> : null}
      <div className="f-row">
        <span className="f-label">{t('工作日@@days')}</span>
        <div className="tm-chips">
          {WEEK_ORDER.map((d) => {
            const on = s.workdays.includes(d);
            return (
              <button
                key={d}
                type="button"
                className={`chip day ${on ? 'on' : ''}`}
                aria-pressed={on}
                onClick={() => set({ workdays: on ? s.workdays.filter((x) => x !== d) : [...s.workdays, d].sort() })}
              >
                {weekShort(d)}
              </button>
            );
          })}
        </div>
      </div>
      <p className="tm-note">{t('法定节假日自动休息，调休补班的那天自动算工作日（按"节假日"里的主国家）。')}</p>
    </div>
  );
}

// ---------- 3. reminders ----------
export function Reminders({ s, set, simple }: FieldProps & { simple?: boolean }) {
  const sp = speciesOf(s);
  const [open, setOpen] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const patch = (id: string, p: Partial<ReminderSetting>) => set({ reminders: s.reminders.map((r) => (r.id === id ? { ...r, ...p } : r)) });
  const add = () => {
    const v = label.trim();
    if (!v) return;
    const r: ReminderSetting = { id: `c-${newId()}`, label: v, everyMin: 60, on: true, pose: 'idle', phrases: { cat: [t('{v}了。', { v })], dog: [t('{v}时间到！', { v })] }, custom: true };
    set({ reminders: [...s.reminders, r] });
    setLabel('');
    setOpen(r.id);
  };
  const remove = (id: string) => set({ reminders: s.reminders.filter((x) => x.id !== id) });
  // built-in reminders you deleted, ready to bring back (in the interface language)
  const missing = DEFAULT_SETTINGS.reminders
    .filter((d) => !s.reminders.some((r) => r.id === d.id))
    .map((d) => {
      const en = isEn() ? DEFAULT_EN.reminders[d.id] : undefined;
      const phrases = en?.phrases ?? d.phrases;
      return { ...d, label: en?.label ?? d.label, phrases: { cat: [...phrases.cat], dog: [...phrases.dog] } };
    });
  // reminders on the same interval are given together, in one bubble
  const byEvery = new Map<number, string[]>();
  for (const r of s.reminders) if (r.on) byEvery.set(r.everyMin, [...(byEvery.get(r.everyMin) ?? []), r.label]);
  const merged = [...byEvery].filter(([, ls]) => ls.length > 1);
  return (
    <div className="f-rems">
      <div className={`rem ${s.lunchRemind ? '' : 'is-off'}`}>
        <div className="f-row">
          <Toggle on={s.lunchRemind} onChange={(lunchRemind) => set({ lunchRemind })}>
            <b className="rem-name">{t('吃饭')}</b>
          </Toggle>
          <span className="f-grow" />
          <span className="f-dash">{t('在@@lunch')}</span>
          <TimeIn value={s.lunch[0]} label={t('吃饭提醒的时间')} onChange={(v) => set({ lunch: moveLunch(s.lunch, v, s.workStart, s.workEnd) })} />
          {t('提醒@@lunch') ? <span className="f-dash">{t('提醒@@lunch')}</span> : null}
          {simple ? null : (
            <button type="button" className="link" aria-expanded={open === 'lunch'} onClick={() => setOpen(open === 'lunch' ? null : 'lunch')}>
              {open === 'lunch' ? t('收起') : t('说法')}
            </button>
          )}
        </div>
        {!simple && open === 'lunch' ? (
          <div className="rem-more">
            <span className="tm-label">{t('提醒的话，一行一句，每次随机选一句', { name: PETS[s.petId].name })}</span>
            <textarea
              className="tm-input area"
              rows={3}
              value={s.lunchPhrases[sp].join('\n')}
              aria-label={t('吃饭提醒的说法')}
              onChange={(e) => set({ lunchPhrases: { ...s.lunchPhrases, [sp]: e.target.value.split('\n') } })}
            />
          </div>
        ) : null}
      </div>
      {s.reminders.map((r) => (
        <div key={r.id} className={`rem ${r.on ? '' : 'is-off'}`}>
          <div className="f-row">
            <Toggle on={r.on} onChange={(on) => patch(r.id, { on })}>
              <b className="rem-name">{r.label}</b>
            </Toggle>
            <span className="f-grow" />
            <span className="f-dash">{t('每')}</span>
            <input
              type="number"
              className="tm-input num"
              min={5}
              max={480}
              step={5}
              value={r.everyMin}
              disabled={!r.on}
              aria-label={t('{label}间隔（分钟）', { label: r.label })}
              onChange={(e) => patch(r.id, { everyMin: Math.max(5, Math.min(480, Number(e.target.value) || 5)) })}
            />
            <span className="f-dash">{t('分钟')}</span>
            {simple ? (
              <button type="button" className="todo-x" aria-label={t('删除这项提醒')} onClick={() => remove(r.id)}>
                {t('删除')}
              </button>
            ) : (
              <button type="button" className="link" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>
                {open === r.id ? t('收起') : t('说法')}
              </button>
            )}
          </div>
          {!simple && open === r.id ? (
            <div className="rem-more">
              <div className="f-row">
                <span className="f-label">{t('名称')}</span>
                <input className="tm-input" value={r.label} aria-label={t('提醒名称')} onChange={(e) => patch(r.id, { label: e.target.value })} />
              </div>
              <span className="tm-label">{t('提醒的话，一行一句，每次随机选一句', { name: PETS[s.petId].name })}</span>
              <textarea
                className="tm-input area"
                rows={3}
                value={r.phrases[sp].join('\n')}
                aria-label={t('{label}的说法', { label: r.label })}
                onChange={(e) => patch(r.id, { phrases: { ...r.phrases, [sp]: e.target.value.split('\n') } })}
              />
              <button type="button" className="todo-x" onClick={() => remove(r.id)}>
                {t('删除这项提醒')}
              </button>
            </div>
          ) : null}
        </div>
      ))}
      <div className="todo-add">
        <input
          className="tm-input"
          value={label}
          placeholder={t('再加一项，比如：查邮件、吃药、看看远处')}
          aria-label={t('新增提醒')}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) add();
          }}
        />
        <button type="button" className="btn" disabled={!label.trim()} onClick={add}>
          {t('添加')}
        </button>
      </div>
      {missing.length ? (
        <button type="button" className="link" onClick={() => set({ reminders: [...s.reminders, ...missing] })}>
          {t('找回删掉的默认提醒：{list}', { list: joinList(missing.map((m) => m.label)) })}
        </button>
      ) : null}
      {merged.map(([n, ls]) => (
        <p key={n} className="tm-note">
          {t('每 {n} 分钟的{list}会合成一次提醒。', { n, list: joinList(ls), name: PETS[s.petId].name })}
        </p>
      ))}
      <p className="tm-note">{t('间隔一样的提醒会合在一起说，想分开就把间隔改得不一样。')}</p>
      <p className="tm-note">{t('吃饭提醒的时间就是午休开始的时间，改这里，午休也跟着挪，长度不变。')}</p>
      <p className="tm-note">{t('只在工作日的工作时段提醒，午休和锁屏时暂停。')}</p>
    </div>
  );
}

export function NotifyOptions({ s, set }: FieldProps) {
  return (
    <div className="f-rows">
      <Toggle on={s.sysNotify} onChange={(sysNotify) => set({ sysNotify })}>
        {t('同时发系统通知')}
      </Toggle>
      <Toggle on={s.sound} onChange={(sound) => set({ sound })}>
        {t('提醒时有提示音')}
      </Toggle>
      {isDesktop ? null : <p className="tm-note">{t('网页原型里这两项只是开关，打包成桌面版后才会生效。')}</p>}
    </div>
  );
}

// ---------- 4. off work ----------
export function OffWork({ s, set }: FieldProps) {
  return (
    <div className="f-rows">
      <div className="f-row">
        <span className="f-label">{t('提前')}</span>
        <select className="tm-input sel" value={s.offLeadMin} aria-label={t('下班前多久提醒')} onChange={(e) => set({ offLeadMin: Number(e.target.value) })}>
          {[5, 10, 15, 30].map((m) => (
            <option key={m} value={m}>
              {t('{m} 分钟', { m })}
            </option>
          ))}
        </select>
        <span className="f-dash">{t('提醒一次"预备～"，正点再提醒一次')}</span>
      </div>
      <Toggle on={s.offNotice} onChange={(offNotice) => set({ offNotice })}>
        {t('下班时弹出提示')}
      </Toggle>
      <div className="f-row">
        <span className="f-label">{t('自定义')}</span>
        <input
          className="tm-input"
          value={s.offText}
          disabled={!s.offNotice}
          placeholder={t('不填就用默认的话')}
          aria-label={t('自定义下班提示')}
          onChange={(e) => set({ offText: e.target.value })}
        />
      </div>
    </div>
  );
}

// ---------- after-work plans: add, remove, then save ----------
export function TodoEditor({ saved, onSave, autosave }: { saved: string[]; onSave: (list: string[]) => void; autosave?: boolean }) {
  const [draft, setDraft] = useState<string[]>(saved);
  const [text, setText] = useState('');
  const [flash, setFlash] = useState<string | null>(null);
  const flashTimer = useRef<number>();
  const savedKey = saved.join('\n');
  const dirty = draft.join('\n') !== savedKey;
  useEffect(() => () => window.clearTimeout(flashTimer.current), []);
  // the saved list changed elsewhere (another panel, a new day): start from it again
  useEffect(() => setDraft(saved), [savedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (list: string[]) => {
    onSave(list);
    if (autosave) return;
    setFlash(list.length ? t('已保存。下班提醒会列出这 {n} 件事。', { n: list.length }) : t('已保存。今天没有要做的事，下班时只提醒时间。'));
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 4000);
  };
  const change = (list: string[]) => {
    setDraft(list);
    if (autosave) onSave(list);
  };
  const add = () => {
    const v = text.trim();
    if (!v) return;
    if (!draft.includes(v)) change([...draft, v]);
    setText('');
  };

  return (
    <div className="todo">
      {draft.length ? (
        <ul className="todo-list">
          {draft.map((x, i) => (
            <li key={x}>
              <span>{x}</span>
              <button type="button" className="todo-x" aria-label={t('删除「{x}」', { x })} onClick={() => change(draft.filter((_, k) => k !== i))}>
                {t('删除')}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="todo-add">
        <input
          className="tm-input"
          value={text}
          placeholder={t('比如：跑步')}
          aria-label={t('新增一件下班想做的事')}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn" onClick={add} disabled={!text.trim()}>
          {t('添加')}
        </button>
      </div>
      {autosave ? null : (
        <div className="todo-save">
          <button type="button" className="btn primary" onClick={() => commit(draft.map((s) => s.trim()).filter(Boolean))} disabled={!dirty}>
            {t('保存')}
          </button>
          <span className={`todo-status ${dirty ? 'warn' : ''}`} role="status">
            {dirty ? t('有改动，还没保存') : flash ?? ''}
          </span>
        </div>
      )}
    </div>
  );
}

// ---------- 5. holidays ----------
export function Countries({ s, set }: FieldProps) {
  const toggle = (id: string) => {
    const has = s.countries.includes(id);
    if (has && s.countries.length === 1) return;
    const countries = has ? s.countries.filter((c) => c !== id) : [...s.countries, id];
    set({ countries, mainCountry: countries.includes(s.mainCountry) ? s.mainCountry : countries[0] });
  };
  return (
    <div className="f-rows">
      <div className="f-row">
        <span className="f-label">{t('显示')}</span>
        <div className="tm-chips">
          {COUNTRIES.map((c) => (
            <button key={c.id} type="button" className={`chip ${s.countries.includes(c.id) ? 'on' : ''}`} aria-pressed={s.countries.includes(c.id)} onClick={() => toggle(c.id)}>
              {countryLabel(c.id)}
            </button>
          ))}
        </div>
      </div>
      <div className="f-row">
        <span className="f-label">{t('主国家')}</span>
        <div className="tm-chips">
          {s.countries.map((id) => (
            <button key={id} type="button" className={`link ${s.mainCountry === id ? 'on' : ''}`} aria-pressed={s.mainCountry === id} onClick={() => set({ mainCountry: id })}>
              <Circled on={s.mainCountry === id}>{countryLabel(id)}</Circled>
            </button>
          ))}
        </div>
      </div>
      <p className="tm-note">{t('主国家的节日都放假、按它调休补班；其他国家的节日在设置 → 节假日与节日里标记了才显示，不放假。')}</p>
    </div>
  );
}

const MARK_MODES: [MarkMode | '', string][] = [
  ['', '不显示'],
  ['show', '只显示'],
  ['day', '当天提醒'],
  ['1d', '提前 1 天提醒'],
  ['1w', '提前 1 周提醒'],
];

/**
 * Festivals that are not your main country's: common ones (Halloween, Valentine's Day…) and the
 * other countries you picked. Only the ones you mark show on the calendar; they are never a day off.
 */
export function MarkedFestivals({ s, set, from }: FieldProps & { from: string }) {
  const groups = [
    { id: INTL, label: t('常见节日') },
    ...s.countries.filter((c) => c !== s.mainCountry).map((c) => ({ id: c, label: t('{country}的节日', { country: countryLabel(c) }) })),
  ];
  // leave out what the main country already has (same name, or a holiday on the same day, like
  // New Year = 元旦), and list a name only once across groups
  const seen = new Set(markable(s.mainCountry, from).map((h) => h.name));
  const mainDays = new Set(markable(s.mainCountry, from).map((h) => h.key));
  const setMode = (id: string, mode: MarkMode | '') => {
    const marked = { ...s.marked };
    if (mode) marked[id] = mode;
    else delete marked[id];
    set({ marked });
  };
  return (
    <div className="f-rows">
      <p className="tm-note">{t('不是{country}的节日，标记了才会显示在日历上，只显示或者按你选的提醒，都不算放假。', { country: countryLabel(s.mainCountry) })}</p>
      {groups.map((g) => {
        const list = markable(g.id, from).filter((h) => !seen.has(h.name) && !mainDays.has(h.key));
        list.forEach((h) => seen.add(h.name));
        if (!list.length) return null;
        return (
          <div key={g.id} className="mark-group">
            <span className="tm-label">{g.label}</span>
            {list.map((h) => {
              const id = markId(g.id, h.name);
              const mode = s.marked[id] ?? '';
              return (
                <div key={id} className={`f-row mark-row ${mode ? 'on' : ''}`}>
                  <span className="mark-name">{holidayName(h.name)}</span>
                  <span className="f-dash">{fmtDay(h.key)}</span>
                  <span className="f-grow" />
                  <select className="tm-input sel" value={mode} aria-label={t('{name}：显示和提醒', { name: holidayName(h.name) })} onChange={(e) => setMode(id, e.target.value as MarkMode | '')}>
                    {MARK_MODES.map(([k, l]) => (
                      <option key={k} value={k}>
                        {t(l)}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

const LEADS: [number, string][] = [
  [3, '3 天'],
  [7, '1 周'],
  [14, '2 周'],
  [30, '1 个月'],
  [90, '3 个月'],
];

export function Festivals({ s, set }: FieldProps) {
  const patch = (id: FestivalId, p: Partial<Settings['festivals'][FestivalId]>) => set({ festivals: { ...s.festivals, [id]: { ...s.festivals[id], ...p } } });
  return (
    <div className="f-rows">
      {FESTIVALS.map((f) => {
        const v = s.festivals[f.id];
        const preset = LEADS.some(([d]) => d === v.leadDays);
        return (
          <div key={f.id} className="f-row">
            <Toggle on={v.on} onChange={(on) => patch(f.id, { on })}>
              <b className="rem-name">{holidayName(f.label)}</b>
            </Toggle>
            <span className="f-grow" />
            <span className="f-dash">{t('提前')}</span>
            <select
              className="tm-input sel"
              disabled={!v.on}
              value={preset ? v.leadDays : 'custom'}
              aria-label={t('{name}提前多久开始倒计时', { name: holidayName(f.label) })}
              onChange={(e) => patch(f.id, { leadDays: e.target.value === 'custom' ? v.leadDays + 1 : Number(e.target.value) })}
            >
              {LEADS.map(([d, l]) => (
                <option key={d} value={d}>
                  {t(l)}
                </option>
              ))}
              <option value="custom">{t('自定义')}</option>
            </select>
            {preset ? null : (
              <>
                <input
                  type="number"
                  className="tm-input num"
                  min={1}
                  max={180}
                  value={v.leadDays}
                  aria-label={t('{name}提前天数', { name: holidayName(f.label) })}
                  onChange={(e) => patch(f.id, { leadDays: Math.max(1, Math.min(180, Number(e.target.value) || 1)) })}
                />
                <span className="f-dash">{t('天')}</span>
              </>
            )}
          </div>
        );
      })}
      <div className="f-row">
        <span className="f-label">{t('节日特效')}</span>
        <div className="tm-chips">
          {(
            [
              ['full', '全屏'],
              ['pet', '只在 {name} 周围'],
              ['off', '关闭@@fx'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" className={`link ${s.fxScope === k ? 'on' : ''}`} aria-pressed={s.fxScope === k} onClick={() => set({ fxScope: k })}>
              <Circled on={s.fxScope === k}>{t(l, { name: PETS[s.petId].name })}</Circled>
            </button>
          ))}
        </div>
      </div>
      <p className="tm-note">{t('倒计时期每天最多提一次；节前最后 7 天戴上装扮；当天第一次出现时播放约 10 秒特效（圣诞飘雪、元旦烟花、春节烟花和红包），鼠标可以穿透。')}</p>
    </div>
  );
}

// ---------- one-key hide ----------
/** "Ctrl+Alt+H" ↔ a keydown event. */
export function matchesKey(combo: string, e: KeyboardEvent) {
  const parts = combo.split('+');
  const key = parts[parts.length - 1];
  const want = (m: string) => parts.includes(m);
  const code = e.code.startsWith('Key') ? e.code.slice(3) : e.code.startsWith('Digit') ? e.code.slice(5) : e.key.toUpperCase();
  return code === key && e.ctrlKey === want('Ctrl') && e.altKey === want('Alt') && e.shiftKey === want('Shift') && e.metaKey === want('Cmd');
}

export function fmtKey(combo: string, mac = /Mac/.test(navigator.platform)) {
  if (!mac) return combo;
  const sym: Record<string, string> = { Ctrl: '⌃', Alt: '⌥', Shift: '⇧', Cmd: '⌘' };
  return combo
    .split('+')
    .map((p) => sym[p] ?? p)
    .join('');
}

export function HideKey({ s, set, shortcutError }: FieldProps & { shortcutError?: string | null }) {
  const [rec, setRec] = useState(false);
  const [warn, setWarn] = useState('');
  useEffect(() => {
    if (!rec) return;
    const k = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') return setRec(false);
      if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;
      const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Cmd'].filter(Boolean) as string[];
      if (mods.length < 2) return setWarn(t('至少按住两个修饰键（比如 Ctrl 和 Alt），免得和打字冲突。'));
      const key = e.code.startsWith('Key') ? e.code.slice(3) : e.code.startsWith('Digit') ? e.code.slice(5) : e.key.toUpperCase();
      const combo = [...mods, key].join('+');
      if (combo === 'Alt+Cmd+H') return setWarn(t('⌥⌘H 是 macOS 的"隐藏其他应用"，换一个吧。'));
      setWarn('');
      set({ hideKey: combo });
      setRec(false);
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [rec, set]);
  const name = PETS[s.petId].name;
  return (
    <div className="f-rows">
      <p className="tm-note inline">{t('可以选一种或几种。隐身后 {name}、气泡和特效全部消失，点菜单栏的爪子恢复。右键菜单里的"隐身"一直可用。', { name })}</p>
      <Toggle on={s.hideKeyOn} onChange={(hideKeyOn) => set({ hideKeyOn })}>
        {t('按快捷键隐身（再按一次恢复）')}
      </Toggle>
      {s.hideKeyOn ? (
        <div className="f-row">
          <span className="f-label">{t('快捷键')}</span>
          <kbd className="kbd">{rec ? t('请按下新的组合键…') : fmtKey(s.hideKey)}</kbd>
          <button type="button" className="btn" onClick={() => (setWarn(''), setRec(!rec))}>
            {rec ? t('取消') : t('修改')}
          </button>
          {s.hideKey !== 'Ctrl+Alt+H' ? (
            <button type="button" className="link" onClick={() => (setWarn(''), set({ hideKey: 'Ctrl+Alt+H' }))}>
              {t('恢复默认')}
            </button>
          ) : null}
        </div>
      ) : null}
      {warn && s.hideKeyOn ? <p className="f-warn">{warn}</p> : null}
      {!warn && shortcutError && s.hideKeyOn ? (
        <p className="f-warn" role="alert">
          {t('快捷键 {key} 无法生效，可能已被其他软件占用，请换一个组合键。', { key: fmtKey(s.hideKey) })}
        </p>
      ) : null}
      <Toggle on={s.hideDblClick} onChange={(hideDblClick) => set({ hideDblClick })}>
        {t('双击 {name} 隐身', { name })}
      </Toggle>
      {s.hideDblClick ? <p className="tm-note inline">{t('打开后，连着快点两下会被当成双击。', { name })}</p> : null}
      <Toggle on={s.meetingHide} onChange={(meetingHide) => set({ meetingHide })}>
        {t('开会或共享屏幕时自动隐身（腾讯会议、Zoom、Teams）')}
      </Toggle>
    </div>
  );
}
