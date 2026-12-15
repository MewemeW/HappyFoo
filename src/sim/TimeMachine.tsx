import { useState, useSyncExternalStore } from 'react';
import type { Brain, Snapshot, Phase } from '../engine/brain';
import { fmtClock } from '../engine/brain';
import type { SimClock } from '../engine/clock';
import { dayKey, keyToDate } from '../engine/dates';
import { statusOf, type Store } from '../engine/store';
import { activeShiftKey } from '../engine/schedule';
import type { Pose } from '../pets/types';
import { PETS, PET_ORDER } from '../pets/specs';
import { isBoilOn, setBoil } from '../sketch/sketch';
import type { PanelId } from '../App';
import { Arrow, Circled, Step } from '../ui/hand';
import { INKS, TodoEditor } from '../ui/fields';
import type { ArtStyle } from './PetStage';
import type { FestivalId } from '../engine/holidays';
import { OUTFITS } from '../festive';

export { INKS };
export const WALLPAPERS = [
  { id: 'paper', label: '纸张' },
  { id: 'sunset', label: '黄昏' },
  { id: 'dark', label: '深色' },
  { id: 'busy', label: '花哨' },
];

const PHASE: Record<Phase, string> = {
  work: '工作中',
  lunch: '午休',
  before: '上班前',
  off: '下班后',
  night: '深夜',
  weekend: '休息日',
};
const POSE: Record<Pose, string> = {
  idle: '待机',
  react: '开心',
  drink: '喝水',
  stretch: '伸懒腰',
  tiptoe: '后腿站立',
  fish: '摸鱼',
  fight: '奋战',
  tired: '累了',
  sign: '插小旗',
  sleep: '睡觉',
  walk: '走路',
  greet: '打招呼',
  spin: '转圈',
};
const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function fmtDate(t: number) {
  const d = new Date(t);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${WEEK[d.getDay()]}`;
}

interface Props {
  brain: Brain;
  clock: SimClock;
  store: Store;
  st: Snapshot;
  art: ArtStyle;
  setArt: (a: ArtStyle) => void;
  wp: string;
  setWp: (w: string) => void;
  openPanel: (p: PanelId) => void;
  rerunSetup: () => void;
}

const JUMPS: { label: string; t: [number, number, number]; boot?: boolean }[] = [
  { label: '开机', t: [9, 0, 0], boot: true },
  { label: '上午', t: [10, 30, 0] },
  { label: '午休前', t: [11, 59, 45] },
  { label: '快下班', t: [17, 44, 50] },
  { label: '下班', t: [17, 59, 50] },
  { label: '深夜', t: [23, 0, 0] },
];
const GROUPS: { label: string; items: [string, string][] }[] = [
  // the health reminders themselves are listed from the settings (they can be renamed or deleted)
  { label: '提醒', items: [['lunch', '吃饭']] },
  { label: '日常', items: [['fish', '摸鱼'], ['fight', '奋战'], ['tired', '疲惫'], ['sleep', '午睡'], ['chat', '说句话']] },
  { label: '下班', items: [['pre', '下班前'], ['off', '下班']] },
  { label: '节日', items: [['countdown', '倒计时'], ['fx-christmas', '圣诞飘雪'], ['fx-newyear', '元旦烟花'], ['fx-cny', '春节烟花红包']] },
  { label: '开机', items: [['boot', '走向你']] },
];
const SPEEDS: [number, string][] = [
  [1, '1×'],
  [60, '60×'],
  [600, '600×'],
];

const OPENS: [PanelId, string][] = [
  ['today', '今天'],
  ['calendar', '日历'],
  ['diary', '心情日记'],
  ['settings', '设置'],
];
/** handy dates to try the calendar logic on */
const DATES: [string, string][] = [
  ['2026-12-24', '平安夜'],
  ['2026-12-25', '圣诞节'],
  ['2026-12-31', '跨年前'],
  ['2027-01-01', '元旦'],
  ['2027-02-05', '除夕'],
  ['2027-02-06', 'Chinese New Year'],
  ['2026-10-10', '国庆补班'],
];
/** try an outfit on; `auto` follows the calendar (the last 7 days before a festival) */
const DRESSES: [FestivalId | null | 'auto', string][] = [
  ['auto', '跟着日历'],
  ...(Object.entries(OUTFITS) as [FestivalId, { label: string }][]).map(([k, o]) => [k, o.label] as [FestivalId, string]),
  [null, '不戴'],
];

export function TimeMachine({ brain, clock, store, st, art, setArt, wp, setWp, openPanel, rerunSetup }: Props) {
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const s = data.settings;
  const petId = s.petId;
  const ink = s.ink;
  const todayKey = dayKey(st.simNow);
  const activeKey = activeShiftKey(st.simNow, s.workStart, s.workEnd, (k) => statusOf(data, k).workday);
  const todoKey = activeKey && activeKey !== todayKey ? activeKey : todayKey;
  const [open, setOpen] = useState(() => window.innerWidth > 760);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [boil, setBoilState] = useState(isBoilOn());
  const [jumped, setJumped] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const dressPick = brain.getDressOverride();

  const at = (h: number, m: number, s = 0) => {
    const d = new Date(st.simNow);
    d.setHours(h, m, s, 0);
    return d.getTime();
  };
  const d = new Date(st.simNow);
  const secs = String(d.getSeconds()).padStart(2, '0');

  if (!open)
    return (
      <button type="button" className="tm-fab btn" onClick={() => setOpen(true)}>
        时间机器
      </button>
    );

  return (
    <aside className="tm" aria-label="时间机器">
      <header className="tm-head">
        <div>
          <h2>时间机器</h2>
          <p className="tm-sub">开发调试用的模拟面板，只在网页原型里有，不是以后的设置界面。</p>
        </div>
        <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
          收起
        </button>
      </header>

      <div className="tm-clock">
        <b>
          {fmtClock(st.simNow)}
          <small>:{secs}</small>
        </b>
        <span>
          {fmtDate(st.simNow)}　{PHASE[st.phase]}　{st.hidden ? '隐身中' : POSE[st.pose]}
        </span>
      </div>
      <div className="tm-speed">
        <button
          type="button"
          className="btn"
          onClick={() => {
            clock.setPaused(!paused);
            setPaused(!paused);
          }}
        >
          {paused ? '继续' : '暂停'}
        </button>
        <span className="tm-label">流速</span>
        {SPEEDS.map(([s, l]) => (
          <button
            key={s}
            type="button"
            className={`link ${speed === s ? 'on' : ''}`}
            aria-pressed={speed === s}
            onClick={() => {
              clock.setSpeed(s);
              setSpeed(s);
            }}
          >
            <Circled on={speed === s}>{l}</Circled>
          </button>
        ))}
      </div>

      <Arrow />

      <Step n={1} title="跳到某个时刻">
        <div className="tm-boxes">
          {JUMPS.map((j) => (
            <button
              key={j.label}
              type="button"
              className={`box ${jumped === j.label ? 'on' : ''}`}
              onClick={() => {
                brain.jumpTo(at(...j.t));
                if (j.boot) brain.trigger('boot');
                setJumped(j.label);
              }}
            >
              <span className="box-title">{j.label}</span>
              <span className="box-sub">
                {String(j.t[0]).padStart(2, '0')}:{String(j.t[1]).padStart(2, '0')}
              </span>
            </button>
          ))}
        </div>
        <div className="tm-group tm-date">
          <span className="tm-label">换一天</span>
          <input
            type="date"
            className="tm-input"
            value={todayKey}
            aria-label="跳到某一天（时刻不变）"
            onChange={(e) => {
              if (!e.target.value) return;
              const t = keyToDate(e.target.value);
              const n = new Date(st.simNow);
              t.setHours(n.getHours(), n.getMinutes(), n.getSeconds());
              brain.jumpTo(t.getTime());
              setJumped(null);
            }}
          />
        </div>
        <div className="tm-chips">
          {DATES.map(([k, l]) => (
            <button
              key={k}
              type="button"
              className={`chip ${todayKey === k ? 'on' : ''}`}
              onClick={() => {
                const t = keyToDate(k);
                t.setHours(10, 30, 0);
                brain.jumpTo(t.getTime());
                setJumped(null);
              }}
            >
              {l}
            </button>
          ))}
        </div>
      </Step>

      <Step n={2} title="让 Ta 做一件事">
        <p className="tm-note">来回划过头、下巴或尾巴试试。长按半秒打开陪伴，按住移动可拖动。</p>
        <div className="tm-group">
          <span className="tm-label">互动</span>
          <div className="tm-chips">
            <button type="button" className="chip" onClick={() => brain.invite()}>陪我一会儿</button>
            <button type="button" className="chip" onClick={() => brain.idleMoment(false)}>{petId === 'mitten-ink' ? '盯小虫' : '追尾巴'}</button>
            <button type="button" className="chip" onClick={() => brain.idleMoment(true)}>{petId === 'mitten-ink' ? '洗脸打盹' : '自己玩球'}</button>
          </div>
        </div>
        <div className="tm-group">
          <span className="tm-label">抚摸</span>
          <div className="tm-chips">
            {([['head', '摸头'], ['chin', '挠下巴'], ['tail', '碰尾巴']] as const).map(([part, label]) => (
              <button key={part} type="button" className="chip" onClick={() => brain.stroke(part)}>{label}</button>
            ))}
          </div>
        </div>
        {GROUPS.map((g) => (
          <div key={g.label} className="tm-group">
            <span className="tm-label">{g.label}</span>
            <div className="tm-chips">
              {[...(g.label === '提醒' ? data.settings.reminders.filter((r) => r.on).map((r) => [`rem:${r.id}`, r.label] as [string, string]) : []), ...g.items].map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  className={`chip ${last === k ? 'on' : ''}`}
                  onClick={() => {
                    brain.trigger(k);
                    setLast(k);
                  }}
                >
                  {l}
                </button>
              ))}
              {g.label === '开机' ? (
                <button type="button" className={`chip ${st.hidden ? 'on' : ''}`} onClick={() => brain.setHidden(!st.hidden)}>
                  {st.hidden ? '恢复显示' : '隐身'}
                </button>
              ) : null}
            </div>
          </div>
        ))}
        <label className="tm-check">
          <input type="checkbox" checked={st.simWorking} onChange={(e) => brain.setSimWorking(e.target.checked)} />
          模拟"我一直在用电脑"，用来触发奋战
        </label>
      </Step>

      <Step n={3} title="下班想做的事" note="今天的，可以有好几件，下班提醒里会全部列出。下班提示的开关和自定义的话挪到了设置 → 下班。">
        <TodoEditor saved={data.todos[todoKey] ?? []} onSave={(list) => store.setTodos(todoKey, list)} />
      </Step>

      <Step n={4} title="换个样子">
        <div className="tm-boxes two">
          {PET_ORDER.map((id) => (
            <button key={id} type="button" className={`box ${petId === id ? 'on' : ''}`} onClick={() => store.setSettings({ petId: id })}>
              <span className="box-title">{PETS[id].name}</span>
              <span className="box-sub">{PETS[id].species === 'cat' ? '线条猫' : '线条狗'}</span>
            </button>
          ))}
        </div>
        <div className="tm-group">
          <span className="tm-label">画法</span>
          <div className="tm-chips">
            {(
              [
                ['v3', '线稿（新）'],
                ['3d', '立体（上一版）'],
                ['flat', '平面（更早）'],
              ] as [ArtStyle, string][]
            ).map(([k, l]) => (
              <button key={k} type="button" className={`link ${art === k ? 'on' : ''}`} aria-pressed={art === k} onClick={() => setArt(k)}>
                <Circled on={art === k}>{l}</Circled>
              </button>
            ))}
          </div>
        </div>
        <div className="tm-group">
          <span className="tm-label">装扮</span>
          <div className="tm-chips">
            {DRESSES.map(([k, l]) => {
              const on = k === 'auto' ? dressPick === undefined : dressPick === k;
              return (
                <button key={String(k)} type="button" className={`link ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => brain.setDress(k === 'auto' ? undefined : k)}>
                  <Circled on={on}>{l}</Circled>
                </button>
              );
            })}
          </div>
        </div>
        <div className="tm-group">
          <span className="tm-label">线条</span>
          <div className="tm-chips">
            {INKS.map((c) => (
              <button
                key={c.id}
                type="button"
                className="swatch-btn"
                aria-label={c.label}
                aria-pressed={ink === c.color}
                onClick={() => store.setSettings({ ink: c.color })}
              >
                <Circled on={ink === c.color}>
                  <i className="swatch" style={{ background: c.color }} />
                </Circled>
              </button>
            ))}
          </div>
        </div>
        <div className="tm-group">
          <span className="tm-label">壁纸</span>
          <div className="tm-chips">
            {WALLPAPERS.map((w) => (
              <button key={w.id} type="button" className={`link ${wp === w.id ? 'on' : ''}`} onClick={() => setWp(w.id)}>
                <Circled on={wp === w.id}>{w.label}</Circled>
              </button>
            ))}
          </div>
        </div>
        <label className="tm-check" hidden={art !== 'flat'}>
          <input
            type="checkbox"
            checked={boil}
            onChange={(e) => {
              setBoil(e.target.checked);
              setBoilState(e.target.checked);
            }}
          />
          线条轻微抖动（平面版）
        </label>
      </Step>

      <Step n={5} title="第 2 批的界面" note="平时从右键菜单或菜单栏的爪子打开。">
        <div className="tm-chips">
          {OPENS.map(([k, l]) => (
            <button key={k} type="button" className="chip" onClick={() => openPanel(k)}>
              {l}
            </button>
          ))}
          <button type="button" className="chip" onClick={() => brain.openDiary()}>
            下班心情卡
          </button>
          <button type="button" className="chip" onClick={() => brain.showBriefs()}>
            递上月简报
          </button>
          <button type="button" className="chip" onClick={rerunSetup}>
            首次设置向导
          </button>
        </div>
      </Step>

      <p className="tm-hint">点 Ta 会有反应，连着点几下反应会变；右键打开菜单，按住可以拖动。隐身方式在设置里选（默认快捷键 {s.hideKey}，双击隐身默认关），隐身后点菜单栏的爪子恢复。</p>

      <details className="tm-more">
        <summary>此刻的状态与日志</summary>
        <dl className="tm-stats">
          <dt>连续活跃</dt>
          <dd>{st.streakMin} 分钟</dd>
          <dt>今日共同奋战</dt>
          <dd>{st.fightMin} 分钟</dd>
          <dt>今日完成</dt>
          <dd>{data.settings.reminders.map((r) => `${r.label} ${st.counts[r.id] ?? 0}`).join('　') || '—'}</dd>
          <dt>下次提醒</dt>
          <dd>
            {data.settings.reminders
              .filter((r) => r.on && st.nextDue[r.id])
              .map((r) => `${r.label} ${fmtClock(st.nextDue[r.id])}`)
              .join('　') || '—'}
          </dd>
        </dl>
        <ol className="tm-log">
          {st.log.slice(0, 10).map((l, i) => (
            <li key={i}>
              <span>{fmtClock(l.t)}</span> {l.text}
            </li>
          ))}
        </ol>
      </details>
    </aside>
  );
}
