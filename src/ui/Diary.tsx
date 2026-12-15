/**
 * Mood diary (Q11, reworked 2026-12-08): the small card at off-work time, and the editor that lives
 * in the calendar for any day up to today. Every save is a new version; nothing is overwritten.
 * The day's numbers are kept apart (stats) and only shown here.
 */
import { useState, useSyncExternalStore } from 'react';
import { PETS } from '../pets/specs';
import { dayKey, fmtDay, fmtMD } from '../engine/dates';
import { t } from '../i18n';
import { CARD_NOTE, MAX_NOTE, latest, type AppData, type Mood, type Store } from '../engine/store';
import { dayInfo, dayLines, moodName, type DayInfo } from '../engine/report';
import { MOODS, MoodFace } from './hand';

export const moodLabel = moodName;

/** The day's numbers and plans, one short line each. */
export function DayLines({ info, today }: { info: DayInfo; today?: boolean }) {
  const lines = dayLines(info, today);
  if (!lines.length) return null;
  return (
    <ul className="diary-data">
      {lines.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ul>
  );
}

/** Five faces; the mood is optional, and clicking the picked one again clears it. */
function MoodPicker({ mood, onPick }: { mood: Mood | null; onPick: (m: Mood | null) => void }) {
  return (
    <div className="moods" role="radiogroup" aria-label={t('心情')}>
      {MOODS.map((m) => (
        <button key={m.id} type="button" role="radio" aria-checked={mood === m.id} className={`mood ${mood === m.id ? 'on' : ''}`} onClick={() => onPick(mood === m.id ? null : m.id)}>
          <MoodFace mood={m.id} />
          <span>{t(m.label)}</span>
        </button>
      ))}
    </div>
  );
}

// ---------- the card that pops up after the off-work notice ----------
export function DiaryCard({ store, dayKeyStr, now, onClose }: { store: Store; dayKeyStr: string; now: number; onClose: () => void }) {
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const old = latest(data.diary[dayKeyStr]);
  // like the quick box: what you write here goes after what the day already has
  const [mood, setMood] = useState<Mood | null>(old?.mood ?? null);
  const [note, setNote] = useState('');
  const cat = PETS[data.settings.petId].species === 'cat';
  const info = dayInfo(data, dayKeyStr);
  const save = () => {
    if (!mood && !note.trim()) return;
    store.appendDiary(dayKeyStr, mood, note, now);
    onClose();
  };
  return (
    <div className="diary-card" role="dialog" aria-label={t('今天的心情')}>
      <h3>{t(cat ? '今天怎么样。' : '今天怎么样？')}</h3>
      <p className="tm-note">{fmtDay(dayKeyStr)}</p>
      <MoodPicker mood={mood} onPick={setMood} />
      <input
        className="tm-input"
        value={note}
        maxLength={CARD_NOTE}
        placeholder={t(old?.note ? '接着写一句（可以不写）' : '写一句话（可以不写）')}
        aria-label={t('写一句话')}
        onChange={(e) => setNote(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) save();
        }}
      />
      {data.settings.recordStats ? <DayLines info={info} today /> : null}
      <div className="f-row">
        <button type="button" className="btn primary" disabled={!mood && !note.trim()} onClick={save}>
          {t('记下来')}
        </button>
        <button type="button" className="btn ghost" onClick={onClose}>
          {t('今天不写')}
        </button>
      </div>
      <p className="tm-note card-hint">{t('想多写几句，或者改之前的，在日历里点那一天。')}</p>
    </div>
  );
}

const clock = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const stamp = (ms: number) => `${fmtMD(dayKey(ms))} ${clock(ms)}`;

// ---------- a day's diary in the calendar: write, change, look back at versions ----------
export function DayDiary({ store, data, dayKeyStr, todayKey, now }: { store: Store; data: AppData; dayKeyStr: string; todayKey: string; now: number }) {
  const day = data.diary[dayKeyStr];
  const cur = latest(day);
  const [mood, setMood] = useState<Mood | null>(cur?.mood ?? null);
  const [note, setNote] = useState(cur?.note ?? '');
  const [showOld, setShowOld] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [saved, setSaved] = useState(false);
  const future = dayKeyStr > todayKey;
  const changed = (!!mood || !!note.trim()) && (mood !== (cur?.mood ?? null) || note.trim() !== (cur?.note ?? ''));
  const versions = day?.versions ?? [];

  if (future) return <p className="tm-note">{t('还没到这天，到了再写。')}</p>;

  const save = () => {
    if (!changed) return;
    store.saveDiary(dayKeyStr, mood, note, now);
    setNote(note.trim());
    setSaved(true);
  };

  return (
    <div className="day-diary">
      <MoodPicker
        mood={mood}
        onPick={(m) => {
          setMood(m);
          setSaved(false);
        }}
      />
      <textarea
        className="tm-input area diary-area"
        rows={4}
        value={note}
        maxLength={MAX_NOTE}
        placeholder={t(cur ? '写点什么（可以不写）' : dayKeyStr === todayKey ? '今天怎么样？写点什么（可以不写）' : '补写这天：怎么样？（可以不写）')}
        aria-label={t('这天的日记')}
        onChange={(e) => {
          setNote(e.target.value);
          setSaved(false);
        }}
      />
      <div className="f-row">
        <button type="button" className="btn primary" disabled={!changed} onClick={save}>
          {t(cur ? '保存修改' : '记下来')}
        </button>
        {note.length > MAX_NOTE - 200 ? <span className="f-dash">{t('{n} / {max} 字', { n: note.length, max: MAX_NOTE })}</span> : null}
        {saved && !changed ? <span className="todo-status">{t('已保存')}</span> : null}
      </div>

      {versions.length > 1 ? (
        <div className="diary-versions">
          <button type="button" className="link" aria-expanded={showOld} onClick={() => setShowOld(!showOld)}>
            {showOld ? t('收起') : t('改过 {n} 次', { n: versions.length - 1 })}
          </button>
          {showOld ? (
            <ol className="ver-list">
              {versions
                .map((v, i) => ({ v, i }))
                .reverse()
                .map(({ v, i }) => (
                  <li key={i} className={i === versions.length - 1 ? 'cur' : ''}>
                    {v.mood ? <MoodFace mood={v.mood} size={22} /> : <span className="ver-nomood" />}
                    <div>
                      <small>
                        {stamp(v.savedAt)}
                        {v.mood ? ` · ${moodLabel(v.mood)}` : ''}
                        {i === versions.length - 1 ? t('（现在的）') : ''}
                      </small>
                      {v.note ? <p className="ver-note">{v.note}</p> : <p className="ver-note none">{t('（没写字）')}</p>}
                    </div>
                    {i === versions.length - 1 ? null : (
                      <button
                        type="button"
                        className="link"
                        onClick={() => {
                          store.restoreDiary(dayKeyStr, i, now);
                          setMood(v.mood);
                          setNote(v.note);
                          setSaved(true);
                        }}
                      >
                        {t('恢复成这个')}
                      </button>
                    )}
                  </li>
                ))}
            </ol>
          ) : null}
        </div>
      ) : null}

      {cur ? (
        <div className="f-row">
          {confirmDel ? (
            <>
              <span className="f-warn">{t(versions.length > 1 ? '连同 {n} 个版本一起删掉，不能恢复。' : '删掉这天的日记，不能恢复。', { n: versions.length })}</span>
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  store.deleteDiary(dayKeyStr);
                  setMood(null);
                  setNote('');
                  setConfirmDel(false);
                }}
              >
                {t('确定删除')}
              </button>
              <button type="button" className="btn ghost" onClick={() => setConfirmDel(false)}>
                {t('算了')}
              </button>
            </>
          ) : (
            <button type="button" className="todo-x" onClick={() => setConfirmDel(true)}>
              {t('删除这天的日记')}
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

// ---------- the quick diary: a small see-through box next to the pet, for a few words on any day ----------
const BOX_W = 300;

/** Next to the pet (left of it, or right of it near the left edge), its bottom in line with the pet's feet. */
function besidePet(): { left: number; bottom: number } | null {
  const pet = document.querySelector('.pet-wrap');
  const desk = document.querySelector('.desk');
  if (!pet || !desk || (pet as HTMLElement).style.display === 'none') return null;
  const r = pet.getBoundingClientRect();
  const d = desk.getBoundingClientRect();
  const bottom = Math.max(16, d.bottom - r.bottom + 12);
  // the drawing sits in the middle of its box: overlap the empty sides a little
  const leftOf = r.left + r.width * 0.18 - BOX_W - d.left;
  if (leftOf >= 12) return { left: leftOf, bottom };
  return { left: Math.min(r.right - r.width * 0.18 - d.left, d.width - BOX_W - 12), bottom };
}

export function QuickDiary({ store, todayKey, now, onClose, openCalendar }: { store: Store; todayKey: string; now: number; onClose: () => void; openCalendar: (day: string) => void }) {
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [day, setDay] = useState(todayKey);
  const cur = latest(data.diary[day]);
  /** 'add': the box is empty and what you write goes after what is there; 'edit': the whole entry, to change */
  const [mode, setMode] = useState<'add' | 'edit'>('add');
  const [mood, setMood] = useState<Mood | null>(cur?.mood ?? null);
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(false);
  const [at] = useState(besidePet);
  const curMood = cur?.mood ?? null;
  const changed = mode === 'add' ? !!note.trim() || mood !== curMood : (!!mood || !!note.trim()) && (mood !== curMood || note.trim() !== (cur?.note ?? ''));
  const today = day === todayKey;

  const pickDay = (k: string) => {
    if (!k || k > todayKey) return;
    setDay(k);
    setMode('add');
    setMood(latest(data.diary[k])?.mood ?? null);
    setNote('');
    setSaved(false);
  };
  const toEdit = () => {
    setMode('edit');
    setMood(curMood);
    setNote(cur?.note ?? '');
    setSaved(false);
  };
  const toAdd = () => {
    setMode('add');
    setMood(curMood);
    setNote('');
  };
  const save = () => {
    if (!changed) return;
    if (mode === 'add') {
      store.appendDiary(day, mood, note, now);
      setNote('');
    } else {
      store.saveDiary(day, mood, note, now);
      setNote(note.trim());
    }
    setSaved(true);
  };

  return (
    <div
      className="quick-diary"
      role="dialog"
      aria-label={t('心情日记')}
      style={at ? { left: at.left, bottom: at.bottom } : undefined}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save();
      }}
    >
      <div className="qd-head">
        <label className="qd-day">
          <span>{today ? `${t('今天')} · ${fmtDay(day)}` : fmtDay(day)}</span>
          <span className="qd-caret" aria-hidden="true">
            ▾
          </span>
          {/* the real date picker sits invisibly on top of the label: clicking the label opens it */}
          <input type="date" className="qd-date" value={day} max={todayKey} aria-label={t('哪一天')} onChange={(e) => pickDay(e.target.value)} />
        </label>
        <button type="button" className="qd-x" aria-label={t('关闭')} onClick={onClose}>
          ×
        </button>
      </div>
      <div className="qd-moods" role="radiogroup" aria-label={t('心情')}>
        {MOODS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={mood === m.id}
            title={t(m.label)}
            aria-label={t(m.label)}
            className={`mood ${mood === m.id ? 'on' : ''}`}
            onClick={() => {
              setMood(mood === m.id ? null : m.id);
              setSaved(false);
            }}
          >
            <MoodFace mood={m.id} size={26} />
          </button>
        ))}
      </div>
      {mode === 'add' && cur?.note ? (
        <div className="qd-has">
          <span>{t(today ? '今天已经写了 {n} 字' : '这天已经写了 {n} 字', { n: cur.note.replace(/\s/g, '').length })}</span>
          <button type="button" className="link" onClick={toEdit}>
            {t('查看或修改')}
          </button>
        </div>
      ) : null}
      {mode === 'edit' ? (
        <div className="qd-has">
          <span>{t('整篇都在这里，改完保存')}</span>
          <button type="button" className="link" onClick={toAdd}>
            {t('接着写')}
          </button>
        </div>
      ) : null}
      <textarea
        key={mode}
        className="qd-note"
        rows={mode === 'edit' ? 6 : 3}
        value={note}
        maxLength={MAX_NOTE}
        autoFocus
        placeholder={t(mode === 'add' && cur?.note ? '接着写…' : today ? '今天怎么样？' : '这天怎么样？')}
        aria-label={t('这天的日记')}
        onChange={(e) => {
          setNote(e.target.value);
          setSaved(false);
        }}
      />
      <div className="qd-foot">
        <button type="button" className="link" onClick={() => openCalendar(day)}>
          {t('在日历里看')}
        </button>
        <span className="qd-status">{saved && !changed ? t('已保存') : ''}</span>
        <button type="button" className="btn primary" disabled={!changed} onClick={save}>
          {t('保存')}
        </button>
      </div>
    </div>
  );
}
