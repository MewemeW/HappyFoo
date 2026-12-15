import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Brain, fmtClock } from './engine/brain';
import { RealClock, SimClock } from './engine/clock';
import { isDesktop, openExternal, playReminderChime, sendNotification } from './desktop/native';
import { useDesktop } from './desktop/useDesktop';
import { dayKey } from './engine/dates';
import { Store } from './engine/store';
import { setLang, systemLang, t } from './i18n';
import { PETS } from './pets/specs';
import { SketchDefs, startBoil } from './sketch/sketch';
import { GlassFX } from './sim/GlassFX';
import { FestivalFX } from './fx/FestivalFX';
import { PetStage, type ArtStyle, type GlassItem } from './sim/PetStage';
import { TimeMachine, fmtDate } from './sim/TimeMachine';
import { PoseGallery } from './sim/PoseGallery';
import { Calendar, type CalView } from './ui/Calendar';
import { DiaryCard, QuickDiary } from './ui/Diary';
import { BriefCard } from './ui/Brief';
import { matchesKey } from './ui/fields';
import { Menu, petMenu } from './ui/Menu';
import { SettingsPanel } from './ui/SettingsPanel';
import { Today } from './ui/Today';
import { Wizard } from './ui/Wizard';

export type PanelId = 'today' | 'calendar' | 'diary' | 'settings' | 'feedback';

const START = new Date(2026, 10, 26, 9, 0, 0).getTime();

function read(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, v: string) {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* storage unavailable */
  }
}

export default function App() {
  if (new URLSearchParams(window.location.search).has('poses')) return <PoseGallery />;
  return <Desktop />;
}

function Desktop() {
  const clockRef = useRef<SimClock | RealClock>();
  const storeRef = useRef<Store>();
  const brainRef = useRef<Brain>();
  // the desktop app runs on the real clock; the prototype starts on a fixed day the time machine can move
  if (!clockRef.current) clockRef.current = isDesktop ? new RealClock() : new SimClock(START);
  if (!storeRef.current) storeRef.current = new Store();
  if (!brainRef.current) brainRef.current = new Brain(clockRef.current, storeRef.current);
  const clock = clockRef.current;
  const store = storeRef.current;
  const brain = brainRef.current;
  const st = useSyncExternalStore(brain.subscribe, brain.getSnapshot);
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot);
  // the interface language is set here, before any child renders; system changes re-render through sysLang
  const [sysLang, setSysLang] = useState(systemLang);
  useEffect(() => {
    const on = () => setSysLang(systemLang());
    window.addEventListener('languagechange', on);
    return () => window.removeEventListener('languagechange', on);
  }, []);
  const lang = data.settings.lang === 'system' ? sysLang : data.settings.lang;
  setLang(lang);
  useEffect(() => {
    store.localizeDefaults(lang);
  }, [store, lang]);
  const petId = data.settings.petId;
  const ink = data.settings.ink;
  const todayKey = dayKey(st.simNow);

  const [panel, setPanel] = useState<PanelId | null>(null);
  /** what the calendar opens on: the month, a brief the pet handed over, or export */
  const [calView, setCalView] = useState<CalView>('cal');
  /** the day the calendar opens on, when the quick diary sends you there */
  const [calDay, setCalDay] = useState<string | undefined>();
  const [rerunSetup, setRerunSetup] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const wizard = !data.setupDone || rerunSetup;

  const deskRef = useRef<HTMLDivElement>(null);
  // new key, so everyone starts on the approved v3 drawings
  const [art, setArtState] = useState<ArtStyle>(() => {
    const a = read('hf-art3', 'v3');
    return a === 'flat' || a === '3d' ? a : 'v3';
  });
  const [wp, setWpState] = useState(() => read('hf-wp', 'paper'));
  const [glass, setGlass] = useState<GlassItem[]>([]);
  const glassId = useRef(0);

  const setArt = (a: ArtStyle) => {
    setArtState(a);
    write('hf-art3', a);
  };
  const setWp = (w: string) => {
    setWpState(w);
    write('hf-wp', w);
  };

  // the wizard previews colours on its own; put the saved one back when it closes
  useEffect(() => {
    document.documentElement.style.setProperty('--ink', ink);
  }, [ink, wizard]);

  // light paper or the night blackboard, following the system unless set by hand
  const themePref = data.settings.theme;
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      document.documentElement.dataset.theme = themePref === 'system' ? (mq.matches ? 'dark' : 'light') : themePref;
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [themePref]);

  useEffect(() => {
    brain.setSpecies(PETS[petId].species);
  }, [brain, petId]);

  useEffect(() => {
    startBoil();
    brain.start();
    return () => brain.stop();
  }, [brain]);

  // Activity (for the "fight" streak) and the one-key hide shortcut.
  useEffect(() => {
    let last = 0;
    const activity = () => {
      const t = performance.now();
      if (t - last > 500) {
        last = t;
        brain.input();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      activity();
      // in the desktop app the shortcut is global (useDesktop), so it works while another app is in front
      if (!isDesktop && store.settings.hideKeyOn && matchesKey(store.settings.hideKey, e)) {
        e.preventDefault();
        brain.setHidden(!brain.isHidden());
      }
    };
    window.addEventListener('mousemove', activity);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousemove', activity);
      window.removeEventListener('keydown', onKey);
    };
  }, [brain, store]);

  const addGlass = useCallback((items: Omit<GlassItem, 'id'>[]) => {
    const withIds = items.map((it) => ({ ...it, id: ++glassId.current }));
    setGlass((g) => [...g, ...withIds]);
    window.setTimeout(() => setGlass((g) => g.filter((x) => !withIds.some((w) => w.id === x.id))), 3600);
  }, []);

  const closeMenu = useCallback(() => setMenu(null), []);
  const pick = (id: string) => {
    if (id === 'visit') brain.invite();
    else if (id === 'hide') brain.setHidden(!st.hidden);
    else {
      setCalView('cal');
      setPanel(id as PanelId);
    }
  };
  const closePanel = useCallback(() => {
    setPanel(null);
    setCalView('cal');
    setCalDay(undefined);
  }, []);

  useEffect(() => {
    return brain.onAlert((action) => {
      const s = store.settings;
      if (s.sound) playReminderChime();
      if (s.sysNotify && action.lines?.length) {
        const name = PETS[s.petId].name;
        void sendNotification(`HappyFoo · ${name}`, action.lines.join(' '));
      }
    });
  }, [brain, store]);

  useEffect(() => {
    return brain.onOpenUrl((url) => {
      void openExternal(url).catch(() => {});
    });
  }, [brain]);

  const { shortcutError, autostartError } = useDesktop({
    brain,
    hideKey: data.settings.hideKey,
    hideKeyOn: data.settings.hideKeyOn,
    meetingHide: data.settings.meetingHide,
    autostart: data.settings.autostart,
    checkUpdates: data.settings.checkUpdates,
    setupDone: data.setupDone,
    hidden: st.hidden,
    lang,
    onPick: pick,
    onBlur: closeMenu,
  });

  return (
    <div className="app">
      <SketchDefs />
      <div className="desk" data-wp={wp} ref={deskRef}>
        {isDesktop ? null : (
        <>
        <div className="menubar">
          <div className="mb-left">
            <b>访达</b>
            <span>文件</span>
            <span>编辑</span>
            <span>显示</span>
            <span>窗口</span>
          </div>
          <div className="mb-right">
            <button
              type="button"
              className={`tray ${st.hidden ? 'dim' : ''}`}
              title={st.hidden ? t('HappyFoo 已隐身，点击恢复') : 'HappyFoo'}
              aria-haspopup="menu"
              onClick={(e) => {
                if (st.hidden) return brain.setHidden(false);
                const r = e.currentTarget.getBoundingClientRect();
                setMenu(menu ? null : { x: r.left - 150, y: r.bottom + 6 });
              }}
            >
              <svg viewBox="-12 -12 24 24" width="16" height="16" aria-hidden="true">
                <ellipse cx={0} cy={3} rx={5.5} ry={4.5} />
                <circle cx={-5.5} cy={-3.5} r={2.2} />
                <circle cx={-1.8} cy={-7} r={2.2} />
                <circle cx={1.8} cy={-7} r={2.2} />
                <circle cx={5.5} cy={-3.5} r={2.2} />
              </svg>
            </button>
            <span>{fmtDate(st.simNow)}</span>
            <span className="mb-time">{fmtClock(st.simNow)}</span>
          </div>
        </div>

        <div className="win win-doc">
          <div className="win-bar">
            <i />
            <i />
            <i />
            <span>周报_最终版_v7.docx</span>
          </div>
          <div className="win-body">
            <h4>本周工作总结</h4>
            {[92, 80, 86, 60, 90, 74, 40].map((w, i) => (
              <div key={i} className="doc-line" style={{ width: `${w}%` }} />
            ))}
          </div>
        </div>
        <div className="win win-chat">
          <div className="win-bar">
            <i />
            <i />
            <i />
            <span>项目群（38）</span>
          </div>
          <div className="win-body">
            {['@所有人 下午三点评审', '收到', '文档我已经更新了', '辛苦～'].map((m, i) => (
              <div key={i} className={`msg ${i % 2 ? 'me' : ''}`}>
                {m}
              </div>
            ))}
          </div>
        </div>
        </>
        )}

        <GlassFX items={glass} />
        {data.setupDone ? (
          <PetStage key={petId + art} art={art} brain={brain} spec={PETS[petId]} deskRef={deskRef} addGlass={addGlass} onMenu={(x, y) => setMenu({ x, y })} fxScope={data.settings.fxScope} ink={ink} dblHide={data.settings.hideDblClick} rightGap={isDesktop ? 40 : 420} />
        ) : null}
        {data.setupDone && st.fx && data.settings.fxScope === 'full' && !st.hidden ? <FestivalFX id={st.fx.id} token={st.fx.token} scope="full" ink={ink} /> : null}

        {panel === 'today' ? (
          <Today store={store} st={st} todayKey={todayKey} onClose={closePanel} openCalendar={() => setPanel('calendar')} openDiary={() => setPanel('diary')} />
        ) : null}
        {/* "心情日记" is the small box next to the pet; the calendar has the full diary of every day */}
        {panel === 'calendar' ? <Calendar key={JSON.stringify(calView) + (calDay ?? '')} store={store} todayKey={todayKey} now={st.simNow} initialView={calView} initialDay={calDay} onClose={closePanel} /> : null}
        {panel === 'diary' ? (
          <QuickDiary
            store={store}
            todayKey={todayKey}
            now={st.simNow}
            onClose={closePanel}
            openCalendar={(d) => {
              setCalDay(d);
              setPanel('calendar');
            }}
          />
        ) : null}
        {panel === 'settings' || panel === 'feedback' ? (
          <SettingsPanel
            key={panel}
            store={store}
            now={st.simNow}
            initial={panel === 'feedback' ? 'feedback' : 'look'}
            shortcutError={shortcutError}
            autostartError={autostartError}
            onClose={closePanel}
            onRerunSetup={() => {
              setPanel(null);
              setRerunSetup(true);
            }}
          />
        ) : null}
        {st.diaryDue && !wizard ? <DiaryCard key={st.diaryDue} store={store} dayKeyStr={st.diaryDue} now={st.simNow} onClose={() => brain.closeDiary()} /> : null}
        {st.briefsDue.length && !st.diaryDue && !wizard ? (
          <BriefCard
            store={store}
            refs={st.briefsDue}
            onOpen={(r) => {
              brain.closeBriefs();
              setCalView({ brief: r });
              setPanel('calendar');
            }}
            onClose={() => brain.closeBriefs()}
          />
        ) : null}
        {menu ? <Menu x={menu.x} y={menu.y} items={petMenu(data.settings.hideKeyOn ? data.settings.hideKey : null, st.hidden)} onPick={pick} onClose={closeMenu} /> : null}
        {wizard ? (
          <Wizard
            key={String(rerunSetup)}
            initial={data.settings}
            onCancel={data.setupDone ? () => setRerunSetup(false) : undefined}
            onFinish={(s, todos) => {
              store.finishSetup(s, todayKey, todos);
              setRerunSetup(false);
              brain.trigger('boot');
            }}
          />
        ) : null}
      </div>

      {isDesktop ? null : <TimeMachine brain={brain} clock={clock as SimClock} store={store} st={st} art={art} setArt={setArt} wp={wp} setWp={setWp} openPanel={setPanel} rerunSetup={() => setRerunSetup(true)} />}
    </div>
  );
}
