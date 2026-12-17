/** First-run setup (Q7): five steps, each already filled with defaults, about a minute in all. */
import { useEffect, useState } from 'react';
import { PETS } from '../pets/specs';
import { countryLabel } from '../engine/holidays';
import { DEFAULT_SETTINGS, localizeSettings, normaliseSettings, type Settings } from '../engine/store';
import { isLunchAfterMidnight, isLunchOvernight, isLunchValid, isOvernight, isWorkHoursValid } from '../engine/schedule';
import { isEn, joinList, resolveLang, setLang, t } from '../i18n';
import { Choice, Circled, Num } from './hand';
import { Countries, PetPicker, Reminders, TodoEditor, WorkHours } from './fields';

const STEPS = [
  { title: '选一只宠物', sub: '同一时间桌面上只有一只，之后随时可以换。' },
  { title: '工作时间', sub: '只在工作时间提醒，到点提醒你下班。' },
  { title: '定时提醒', sub: '任何想按时做的事都可以加，默认项也能改间隔或删掉。' },
  { title: '下班想做的事', sub: '今天下班后想做什么？可以先不填。' },
  { title: '节假日', sub: '日历上显示哪些国家的节日。' },
];

export function Wizard({ initial, onFinish, onCancel }: { initial: Settings; onFinish: (s: Settings, todos: string[]) => void; onCancel?: () => void }) {
  const [step, setStep] = useState(0);
  const [s, setS] = useState<Settings>(initial);
  const [todos, setTodos] = useState<string[]>([]);
  const set = (p: Partial<Settings>) => setS((x) => ({ ...x, ...p }));
  // the language picked on step 1 shows at once, though the draft is saved only at the end
  setLang(resolveLang(s.lang));
  // and the draft's untouched default words follow it, so step 3 shows them in that language
  const draftLang = resolveLang(s.lang);
  useEffect(() => {
    setS((x) => localizeSettings(x, draftLang));
  }, [draftLang]);
  const name = PETS[s.petId].name;
  // the line colour previews live while you pick it (the desktop puts back the saved one after)
  useEffect(() => {
    document.documentElement.style.setProperty('--ink', s.ink);
  }, [s.ink]);
  const last = step === STEPS.length - 1;
  const bad = !isWorkHoursValid(s.workStart, s.workEnd) || !isLunchValid(s.workStart, s.workEnd, s.lunch) || !s.workdays.length;
  const endLabel = isOvernight(s.workStart, s.workEnd) ? t('次日 {time}', { time: s.workEnd }) : s.workEnd;
  const lunchAfter = isLunchAfterMidnight(s.workStart, s.workEnd, s.lunch);
  const lunchOver = isLunchOvernight(s.workStart, s.workEnd, s.lunch);
  const l0Label = lunchAfter && !isEn() ? t('次日 {time}', { time: s.lunch[0] }) : s.lunch[0];
  const l1Label = lunchOver || (lunchAfter && isEn()) ? t('次日 {time}', { time: s.lunch[1] }) : s.lunch[1];

  return (
    <div className="wizard-veil">
      <div className="panel wizard" role="dialog" aria-label={t('首次设置')}>
        <header className="panel-head">
          <div>
            <p className="wiz-kicker">{t('你好，我是 HappyFoo')}</p>
            <h2>{t(STEPS[step].title)}</h2>
            <p className="tm-sub">{t(STEPS[step].sub, { name })}</p>
          </div>
        </header>
        <ol className="wiz-steps" aria-label={t('步骤')}>
          {STEPS.map((x, i) => (
            <li key={x.title} className={i === step ? 'on' : i < step ? 'done' : ''}>
              <button type="button" className="link" aria-current={i === step ? 'step' : undefined} onClick={() => setStep(i)}>
                <Num n={i + 1} />
                <Circled on={i === step}>{t(x.title)}</Circled>
              </button>
            </li>
          ))}
        </ol>

        <div className="panel-body wiz-body">
          {step === 0 ? (
            <>
              <PetPicker s={s} set={set} />
              <div className="tm-group">
                <span className="tm-label">{t('语言')}</span>
                <Choice
                  value={s.lang}
                  onChange={(lang) => set({ lang })}
                  options={[
                    ['system', t('跟随系统')],
                    ['zh', '中文'],
                    ['en', 'English'],
                  ]}
                />
              </div>
            </>
          ) : null}
          {step === 1 ? <WorkHours s={s} set={set} /> : null}
          {step === 2 ? <Reminders s={s} set={set} simple /> : null}
          {step === 3 ? (
            <>
              <TodoEditor saved={todos} onSave={setTodos} autosave />
              <p className="tm-note">
                {todos.length ? t('下班时会提醒你这 {n} 件事。', { name, n: todos.length }) : t('不填的话，下班时只提醒时间。')}
                {t('每天都想做的事，可以在日历里加成"每个工作日"重复的事件。')}
              </p>
            </>
          ) : null}
          {step === 4 ? (
            <>
              <Countries s={s} set={set} />
              <div className="wiz-summary">
                <span className="tm-label">{t('好了，接下来是这样：')}</span>
                <p>
                  {t('工作时间 {start}–{end}，午休 {l0}–{l1}；', { name, start: s.workStart, end: endLabel, l0: l0Label, l1: l1Label })}
                  {joinList(s.reminders.filter((r) => r.on).map((r) => t('{label}每 {n} 分钟', { label: r.label, n: r.everyMin }))) || t('不设重复提醒')}
                  {s.lunchRemind ? t('，{time} 提醒吃饭', { time: s.lunch[0] }) : ''}
                  {t('；节假日按{country}。', { country: countryLabel(s.mainCountry) })}
                </p>
              </div>
            </>
          ) : null}
        </div>

        <footer className="wiz-foot">
          {step > 0 ? (
            <button type="button" className="btn ghost" onClick={() => setStep(step - 1)}>
              {t('上一步')}
            </button>
          ) : (
            <button type="button" className="btn ghost" onClick={() => onFinish(normaliseSettings({ ...DEFAULT_SETTINGS, petId: s.petId, ink: s.ink, lang: s.lang, theme: s.theme }), [])}>
              {t('全部用默认')}
            </button>
          )}
          <span className="f-grow" />
          {onCancel ? (
            <button type="button" className="btn ghost" onClick={onCancel}>
              {t('取消')}
            </button>
          ) : null}
          {bad && step === 1 ? <span className="f-warn">{t('先把时间改对')}</span> : null}
          <button type="button" className="btn primary" disabled={bad && step >= 1} onClick={() => (last ? onFinish(s, todos) : setStep(step + 1))}>
            {last ? t('完成，开始吧') : t('下一步')}
          </button>
        </footer>
      </div>
    </div>
  );
}
