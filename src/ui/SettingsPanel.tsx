/** The settings panel: the same groups as the first-run wizard, plus data, hide key and feedback. */
import { dataDir, isDesktop, openExternal, recentErrors, revealDataDir, systemInfo } from '../desktop/native';
import { appUpdater } from '../desktop/updater';
import { useRef, useState, useSyncExternalStore } from 'react';
import { PETS } from '../pets/specs';
import { Store, type AppData, type Settings } from '../engine/store';
import { countryLabel } from '../engine/holidays';
import { dayKey } from '../engine/dates';
import { COMMUNITY, PUBLIC_REPO_READY, buildIssueUrl, discussionsUrl } from '../engine/links';
import { isEn, joinList, t } from '../i18n';
import { Choice, Panel, Toggle, download } from './hand';
import { Countries, Festivals, HideKey, MarkedFestivals, NotifyOptions, OffWork, PetPicker, Reminders, WorkHours } from './fields';

const SECTIONS = [
  { id: 'look', label: '形象' },
  { id: 'work', label: '工作时间' },
  { id: 'reminders', label: '定时提醒' },
  { id: 'off', label: '下班' },
  { id: 'brief', label: '简报' },
  { id: 'days', label: '节假日与节日' },
  { id: 'hide', label: '隐身方式' },
  { id: 'general', label: '通用' },
  { id: 'data', label: '数据' },
  { id: 'feedback', label: '反馈' },
] as const;
type SectionId = (typeof SECTIONS)[number]['id'];

const VERSION = '0.1.0-web';

export function SettingsPanel({
  store,
  now,
  initial = 'look',
  shortcutError,
  autostartError,
  onClose,
  onRerunSetup,
}: {
  store: Store;
  now: number;
  initial?: SectionId;
  shortcutError?: string | null;
  autostartError?: string | null;
  onClose: () => void;
  onRerunSetup: () => void;
}) {
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const s = data.settings;
  const set = (p: Parameters<Store['setSettings']>[0]) => store.setSettings(p);
  const [sec, setSec] = useState<SectionId>(initial);
  const name = PETS[s.petId].name;

  return (
    <Panel title={t('设置')} sub={t('改动立刻生效，自动保存在这台电脑上。')} onClose={onClose} wide className="settings">
      <div className="set-layout">
        <nav className="set-nav" aria-label={t('设置分类')}>
          {SECTIONS.map((x) => (
            <button key={x.id} type="button" className={`set-tab ${sec === x.id ? 'on' : ''}`} aria-current={sec === x.id ? 'page' : undefined} onClick={() => setSec(x.id)}>
              {t(x.label)}
            </button>
          ))}
        </nav>
        <div className="set-main">
          <h3 className="set-h">{t(SECTIONS.find((x) => x.id === sec)!.label)}</h3>
          {sec === 'look' ? <PetPicker s={s} set={set} /> : null}
          {sec === 'work' ? <WorkHours s={s} set={set} /> : null}
          {sec === 'reminders' ? (
            <>
              <Reminders s={s} set={set} />
              <NotifyOptions s={s} set={set} />
            </>
          ) : null}
          {sec === 'off' ? (
            <>
              <OffWork s={s} set={set} />
              <p className="tm-note">{t('今天想做的事在"今日"面板里填；每天都想做的事，在日历里加成"每个工作日"重复的事件。')}</p>
            </>
          ) : null}
          {sec === 'days' ? (
            <>
              <Countries s={s} set={set} />
              <h4 className="set-sub">{t('其他节日')}</h4>
              <MarkedFestivals s={s} set={set} from={dayKey(now)} />
              <h4 className="set-sub">{t('节日倒计时')}</h4>
              <Festivals s={s} set={set} />
            </>
          ) : null}
          {sec === 'brief' ? <BriefSettings data={data} set={set} /> : null}
          {sec === 'hide' ? <HideKey s={s} set={set} shortcutError={shortcutError} /> : null}
          {sec === 'general' ? <GeneralSection s={s} set={set} name={name} autostartError={autostartError} /> : null}
          {sec === 'data' ? <DataSection store={store} data={data} now={now} onRerunSetup={onRerunSetup} /> : null}
          {sec === 'feedback' ? <Feedback data={data} /> : null}
        </div>
      </div>
    </Panel>
  );
}

function GeneralSection({
  s,
  set,
  name,
  autostartError,
}: {
  s: Settings;
  set: (p: Partial<Settings>) => void;
  name: string;
  autostartError?: string | null;
}) {
  const checkState = useSyncExternalStore(appUpdater.subscribe, appUpdater.getSnapshot);
  const busy = checkState.status === 'checking' || checkState.status === 'downloading' || checkState.status === 'installing';

  const runCheck = () => {
    const current = isDesktop ? systemInfo?.version || '0.1.0' : VERSION;
    void appUpdater.check(current);
  };

  return (
    <div className="f-rows">
      <Toggle on={s.autostart} onChange={(autostart) => set({ autostart })}>
        {t('开机自动启动')}
      </Toggle>
      {autostartError ? (
        <p className="f-warn" role="alert">
          {t('开机自启设置未能生效：{err}', { err: autostartError })}
        </p>
      ) : null}
      <Toggle on={s.checkUpdates} onChange={(checkUpdates) => set({ checkUpdates })}>
        {t('启动时检查新版本（只访问 GitHub Releases，有新版本时提示你，不会自动安装）', { name })}
      </Toggle>
      <div className="f-row wrap">
        <button type="button" className="btn" disabled={busy} onClick={runCheck}>
          {checkState.status === 'checking' ? t('检查中…') : t('立即检查')}
        </button>
        {checkState.status === 'latest' ? (
          <span className="f-dash" role="status">
            {t('已是最新版本')}
          </span>
        ) : null}
        {checkState.status === 'unavailable' ? (
          <span className="f-dash" role="status">
            {t('暂时连不上 GitHub Releases')}
          </span>
        ) : null}
        {checkState.status === 'available' ? (
          <>
            <span className="f-dash" role="status">
              {t('有新版本 v{ver}', { ver: checkState.version })}
            </span>
            {checkState.canInstall ? (
              <>
                <button type="button" className="btn primary" onClick={() => void appUpdater.install()}>
                  {t('立即更新')}
                </button>
                <button type="button" className="link" onClick={() => void openExternal(checkState.url).catch(() => {})}>
                  {t('发布页')}
                </button>
              </>
            ) : (
              <button type="button" className="btn primary" onClick={() => void openExternal(checkState.url).catch(() => {})}>
                {t('去下载')}
              </button>
            )}
          </>
        ) : null}
        {checkState.status === 'downloading' ? (
          <span className="f-dash" role="status">
            {checkState.progress !== null
              ? t('正在下载 v{ver}（{pct}%）…', { ver: checkState.version, pct: checkState.progress })
              : t('正在下载 v{ver}…', { ver: checkState.version })}
          </span>
        ) : null}
        {checkState.status === 'installing' ? (
          <span className="f-dash" role="status">
            {t('正在安装并重启…')}
          </span>
        ) : null}
        {checkState.status === 'error' ? (
          <>
            <button type="button" className="btn primary" onClick={() => void appUpdater.install()}>
              {t('重试')}
            </button>
            <button type="button" className="btn" onClick={() => void openExternal(checkState.url).catch(() => {})}>
              {t('去下载')}
            </button>
          </>
        ) : null}
      </div>
      {checkState.status === 'error' ? (
        <p className="f-warn" role="alert">
          {t('更新失败，可以重试或去发布页手动下载。')}
        </p>
      ) : null}
      <div className="f-row">
        <span className="f-label">{t('外观')}</span>
        <Choice
          value={s.theme}
          onChange={(theme) => set({ theme })}
          options={[
            ['system', t('跟随系统')],
            ['light', t('浅色')],
            ['dark', t('夜间黑板')],
          ]}
        />
      </div>
      <div className="f-row">
        <span className="f-label">{t('语言')}</span>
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
      {isDesktop ? null : <p className="tm-note">{t('开机自启和检查更新在网页原型里只是开关，打包成桌面版后生效。')}</p>}
    </div>
  );
}

function DataSection({ store, data, now, onRerunSetup }: { store: Store; data: AppData; now: number; onRerunSetup: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ data: Partial<AppData>; summary: string } | null>(null);
  const [msg, setMsg] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmStats, setConfirmStats] = useState(false);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const r = Store.parseImport(await f.text());
    if (file.current) file.current.value = '';
    if (!r.ok) {
      setPending(null);
      setMsg(r.error);
      return;
    }
    setMsg('');
    setPending({ data: r.data, summary: r.summary });
  };

  const win = /win/i.test(navigator.platform);
  const nStats = Object.keys(data.stats).length;
  return (
    <div className="f-rows">
      <h4 className="set-sub first">{t('存在哪里')}</h4>
      <p className="data-path">
        {isDesktop ? (
          <code>{dataDir.replace(/^\/Users\/[^/]+/, '~')}</code>
        ) : (
          <>
            {t('网页原型：存在这个浏览器里，没有真的文件。')}
            <br />
            {t('桌面版：')}
            <code>{win ? '%APPDATA%\\HappyFoo\\' : '~/Library/Application Support/HappyFoo/'}</code>
          </>
        )}
      </p>
      <div className="f-row">
        <button type="button" className="btn" disabled={!isDesktop} title={isDesktop ? undefined : t('桌面版才有')} onClick={revealDataDir}>
          {t(win ? '在资源管理器中打开' : '在访达中打开')}
        </button>
        <span className="f-dash">{t('所有数据只存在这台电脑上，不上传。')}</span>
      </div>

      <h4 className="set-sub">{isEn() ? 'Short-term memory' : '短期记忆'}</h4>
      <Toggle on={data.settings.rememberVisits} onChange={rememberVisits => store.setSettings({ rememberVisits })}>
        {isEn() ? 'Check in when I next visit' : '下次互动时问问我'}
      </Toggle>
      <p className="tm-note">{isEn()
        ? 'Keeps your last Tired or Frustrated choice locally for up to six hours today. One check-in a day. Turning this off clears it.'
        : '只在本机记住最近一次「有点累」或「好烦啊」，当天最多保留 6 小时。每天只回问一次，关闭即清除。'}</p>

      <h4 className="set-sub">{t('每日统计')}</h4>
      <Toggle on={data.settings.recordStats} onChange={(recordStats) => store.setSettings({ recordStats })}>
        {t('记录每日统计')}
      </Toggle>
      <p className="tm-note">
        {t('每天记下各项提醒做了几次、工作了多久。在日历里点那一天就能看，简报也用它。关掉后不再记新的，已经记下的还在。')}
      </p>
      <div className="f-row">
        {confirmStats ? (
          <>
            <span className="f-warn">{t('会删掉 {n} 天的统计，日记不受影响，不能恢复。', { n: nStats })}</span>
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                store.clearStats();
                setConfirmStats(false);
              }}
            >
              {t('确定清除')}
            </button>
            <button type="button" className="btn ghost" onClick={() => setConfirmStats(false)}>
              {t('算了')}
            </button>
          </>
        ) : (
          <button type="button" className="btn ghost danger-text" disabled={!nStats} onClick={() => setConfirmStats(true)}>
            {t('清除已记录的统计…')}
          </button>
        )}
      </div>

      <h4 className="set-sub">{t('备份和换电脑')}</h4>
      <div className="f-row">
        <button type="button" className="btn primary" onClick={() => download('happyfoo-backup.json', store.exportAll(now), 'application/json')}>
          {t('导出完整备份')}
        </button>
        <span className="f-dash">{t('设置、日历、日记和统计都在里面，换电脑或重装后用"导入"恢复')}</span>
      </div>
      <div className="f-row">
        <button type="button" className="btn" onClick={() => download('happyfoo-config.json', store.exportConfig(now), 'application/json')}>
          {t('导出配置')}
        </button>
        <span className="f-dash">{t('设置、日历事件和下班想做的事，存成一个文件，换电脑时导入')}</span>
      </div>
      <div className="f-row">
        <button type="button" className="btn" onClick={() => file.current?.click()}>
          {t('导入…')}
        </button>
        <span className="f-dash">{t('选一个 HappyFoo 导出的备份或配置文件（.json）')}</span>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
      </div>
      {pending ? (
        <div className="confirm">
          <p>
            {t('这个文件里有：{summary}。', { summary: pending.summary })}
            {t('导入会')}
            <b>{t('替换')}</b>
            {t('现在的这些内容。')}
          </p>
          <div className="f-row">
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                store.applyImport(pending.data);
                setPending(null);
                setMsg(t('已导入。'));
              }}
            >
              {t('导入')}
            </button>
            <button type="button" className="btn ghost" onClick={() => setPending(null)}>
              {t('算了')}
            </button>
          </div>
        </div>
      ) : null}
      {msg ? <p className="todo-status">{msg}</p> : null}

      <h4 className="set-sub">{t('其他')}</h4>
      <div className="f-row">
        <button type="button" className="btn" onClick={onRerunSetup}>
          {t('重新走一遍首次设置')}
        </button>
      </div>
      <div className="f-row">
        {confirmClear ? (
          <>
            <span className="f-warn">
              {t('会删掉全部设置、{ev} 个日历事件和 {di} 篇心情日记，不能恢复。', { ev: data.events.length, di: Object.keys(data.diary).length })}
            </span>
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                store.clearAll();
                setConfirmClear(false);
              }}
            >
              {t('确定清空')}
            </button>
            <button type="button" className="btn ghost" onClick={() => setConfirmClear(false)}>
              {t('算了')}
            </button>
          </>
        ) : (
          <button type="button" className="btn ghost danger-text" onClick={() => setConfirmClear(true)}>
            {t('清空所有数据…')}
          </button>
        )}
      </div>
    </div>
  );
}

/** Monthly and yearly briefs: on or off, and the pet's closing words. */
function BriefSettings({ data, set }: { data: AppData; set: (p: Parameters<Store['setSettings']>[0]) => void }) {
  const s = data.settings;
  return (
    <div className="f-rows">
      <Toggle on={s.briefMonthly} onChange={(briefMonthly) => set({ briefMonthly })}>
        {t('月度简报：每个月第一个工作日，收到上个月的简报')}
      </Toggle>
      <Toggle on={s.briefYearly} onChange={(briefYearly) => set({ briefYearly })}>
        {t('年度简报：每年 1 月第一个工作日，收到去年的简报')}
      </Toggle>
      <p className="tm-note">{t('关掉后不再收到，日历里也不显示。')}</p>
    </div>
  );
}

function formatOsName(os: string) {
  if (os === 'macos') return 'macOS';
  if (os === 'windows') return 'Windows';
  if (os === 'linux') return 'Linux';
  return os;
}

function formatScale(scale: number) {
  return String(Number(scale.toFixed(2)));
}

/** Q46, Q55: nothing is sent by the app; you see the diagnostics before copying them. */
function Feedback({ data }: { data: AppData }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const s = data.settings;
  const on = [
    ...s.reminders.filter((r) => r.on).map((r) => r.label),
    s.lunchRemind ? t('吃饭') : '',
    s.sysNotify ? t('系统通知') : '',
    s.sound ? t('提示音') : '',
    s.offNotice ? t('下班提示') : '',
    s.meetingHide ? t('开会自动隐身') : '',
    s.fxScope !== 'off' ? t('节日特效') : '',
  ].filter(Boolean);
  const versionLine = `HappyFoo ${isDesktop ? systemInfo?.version || '0.1.0' : VERSION}`;
  const osLine =
    isDesktop && systemInfo
      ? t('系统：{os}（{arch}）', {
          os: systemInfo.osVersion ? `${formatOsName(systemInfo.os)} ${systemInfo.osVersion}` : formatOsName(systemInfo.os),
          arch: systemInfo.arch || 'unknown',
        })
      : isDesktop
        ? t('系统：{os}', { os: navigator.platform })
        : t('系统：{os}（网页原型）', { os: navigator.platform });
  const screenLine =
    isDesktop && systemInfo && systemInfo.displays.length > 0
      ? t('屏幕（{n} 块）：{list}', {
          n: systemInfo.displays.length,
          list: joinList(systemInfo.displays.map((d) => `${d.width}×${d.height} @${formatScale(d.scale)}x`)),
        })
      : t('屏幕：{w}×{h}，缩放 {dpr}', { w: window.screen.width, h: window.screen.height, dpr: window.devicePixelRatio });
  const errs = recentErrors();
  const errorLine = errs.length ? `${t('最近的错误日志（{n} 条）：', { n: errs.length })}\n${errs.join('\n')}` : t('最近的错误日志：无');
  const diag = [
    versionLine,
    osLine,
    screenLine,
    t('宠物：{name}', { name: PETS[s.petId].name }),
    t('开启的功能：{list}', { list: joinList(on) || t('无') }),
    t('节假日：{list}（主：{main}）', { list: joinList(s.countries.map((c) => countryLabel(c))), main: countryLabel(s.mainCountry) }),
    errorLine,
  ].join('\n');
  const discordUrl: string = COMMUNITY.discordUrl;
  const wecomQr: string = COMMUNITY.wecomQr;
  const hasCommunity = Boolean(discordUrl || wecomQr);
  return (
    <div className="f-rows">
      <p className="tm-note">{t('HappyFoo 不会自己上传任何东西。下面的按钮只是帮你打开网页或复制文字。')}</p>
      <div className="f-row">
        <button
          type="button"
          className="btn"
          disabled={!PUBLIC_REPO_READY}
          title={PUBLIC_REPO_READY ? undefined : t('公开仓库建好后接上')}
          onClick={() => void openExternal(buildIssueUrl(diag)).catch(() => {})}
        >
          {t('报告问题（GitHub Issues）')}
        </button>
        <button
          type="button"
          className="btn"
          disabled={!PUBLIC_REPO_READY}
          title={PUBLIC_REPO_READY ? undefined : t('公开仓库建好后接上')}
          onClick={() => void openExternal(discussionsUrl()).catch(() => {})}
        >
          {t('提想法（GitHub Discussions）')}
        </button>
      </div>
      <div className="f-row">
        <button
          type="button"
          className="btn"
          onClick={() => {
            setShown(!shown);
            setCopied(false);
          }}
        >
          {shown ? t('收起诊断信息') : t('复制诊断信息…')}
        </button>
        <span className="f-dash">{t('复制到剪贴板，方便在反馈问题时附上')}</span>
      </div>
      {shown ? (
        <div className="confirm">
          <span className="tm-label">{t('会复制这些内容（不含日记、想做的事、日历事件和提醒话术）：')}</span>
          <pre className="diag">{diag}</pre>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              void navigator.clipboard?.writeText(diag).then(() => setCopied(true));
            }}
          >
            {copied ? t('已复制') : t('复制')}
          </button>
        </div>
      ) : null}
      {hasCommunity ? (
        <div className="f-row wrap">
          <span className="f-label">{t('社群')}</span>
          {discordUrl ? (
            <button type="button" className="btn" onClick={() => void openExternal(discordUrl).catch(() => {})}>
              Discord
            </button>
          ) : null}
          {wecomQr ? (
            wecomQr.startsWith('https://') ? (
              <button type="button" className="btn" onClick={() => void openExternal(wecomQr).catch(() => {})}>
                {t('企业微信群')}
              </button>
            ) : (
              <span className="f-dash">{t('企业微信群')}</span>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
