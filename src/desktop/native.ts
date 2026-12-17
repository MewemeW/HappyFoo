/**
 * The bridge to the Tauri desktop app. Everything here is a no-op in the web prototype, so the
 * same React code runs in both: the prototype in a browser tab, the real pet in a transparent
 * always-on-top window.
 */
import { invoke } from '@tauri-apps/api/core';

export const isDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export interface SystemState {
  locked: boolean;
  fullscreen: boolean;
  meeting: boolean;
}

export interface WakeEvent {
  reason: 'unlock' | 'sleep';
}

export interface DisplayInfo {
  width: number;
  height: number;
  scale: number;
}

export interface SystemInfo {
  version: string;
  os: string;
  osVersion: string;
  arch: string;
  displays: DisplayInfo[];
  dataDir: string;
}

/** Where the data file lives, for the settings page. Filled in by bootDesktop(). */
export let dataDir = '';

/** OS / version / monitor metadata for diagnostics. Filled in by bootDesktop(). */
export let systemInfo: SystemInfo | null = null;

const MAX_ERRORS = 50;
const errorBuffer: string[] = [];

/** Redacts OS home directory usernames in paths and stack traces (Q55). */
export function redactPaths(text: string): string {
  return text
    .replace(/([A-Za-z]:\\\\Users\\\\)(?:[^\s\\\\\r\n"'`<>()[\]{};,:]+(?: [^\s\\\\\r\n"'`<>()[\]{};,:]+)?(?=\\\\)|[^\\\\\r\n\s"'`<>()[\]{};,:]+)/gi, '$1<user>')
    .replace(/([A-Za-z]:\\Users\\)(?:[^\s\\/\r\n"'`<>()[\]{};,:]+(?: [^\s\\/\r\n"'`<>()[\]{};,:]+)?(?=\\)|[^\\/\r\n\s"'`<>()[\]{};,:]+)/gi, '$1<user>')
    .replace(/([A-Za-z]:\/Users\/)[^/\r\n\s"'`<>()[\]{};,:]+/gi, '$1<user>')
    .replace(/(\/Users\/)[^/\r\n\s"'`<>()[\]{};,:]+/g, '$1<user>');
}

function formatError(err: unknown): string {
  if (err instanceof Error) {
    const msg = err.message || err.name;
    const stackLine = err.stack
      ?.split('\n')
      .map((l) => l.trim())
      .find((l) => l.startsWith('at '));
    return stackLine ? `${err.name}: ${msg} (${stackLine})` : `${err.name}: ${msg}`;
  }
  if (typeof err === 'string') return err;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

export function recordError(err: unknown, context?: string): void {
  const d = new Date();
  const ts = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  const raw = formatError(err).replace(/\s+/g, ' ').trim();
  const prefix = context ? `[${context}] ` : '';
  const line = redactPaths(`[${ts}] ${prefix}${raw || 'Unknown error'}`);
  errorBuffer.push(line);
  if (errorBuffer.length > MAX_ERRORS) {
    errorBuffer.splice(0, errorBuffer.length - MAX_ERRORS);
  }
}

export function recentErrors(): string[] {
  return errorBuffer.map(redactPaths);
}

export function clearErrors(): void {
  errorBuffer.length = 0;
}

let errorHandlersInstalled = false;

function installErrorHandlers() {
  if (errorHandlersInstalled || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  errorHandlersInstalled = true;
  window.addEventListener('error', (ev: ErrorEvent) => {
    const loc = ev.filename ? ` (${ev.filename}:${ev.lineno}:${ev.colno})` : '';
    const payload = ev.error ?? `${ev.message || 'Window error'}${loc}`;
    recordError(payload, 'error');
  });
  window.addEventListener('unhandledrejection', (ev: PromiseRejectionEvent) => {
    recordError(ev.reason, 'unhandledrejection');
  });
}

installErrorHandlers();

const PERSIST_PREFIX = 'hf';
let saveTimer: number | undefined;

function snapshot() {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PERSIST_PREFIX)) out[k] = localStorage.getItem(k) ?? '';
  }
  return JSON.stringify(out);
}

function scheduleSave() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveTimer = undefined;
    invoke('data_save', { json: snapshot() }).catch((e) => {
      console.error('HappyFoo: could not save data', e);
      recordError(e, 'data_save');
    });
  }, 400);
}

/** Flushes any pending localStorage mirror to data.json before relaunching for an update. */
export async function flushDataSave(): Promise<void> {
  if (!isDesktop || typeof window === 'undefined') return;
  if (saveTimer !== undefined) {
    window.clearTimeout(saveTimer);
    saveTimer = undefined;
  }
  try {
    await invoke('data_save', { json: snapshot() });
  } catch (e) {
    console.error('HappyFoo: could not flush data', e);
    recordError(e, 'data_save');
  }
}

/** True when the desktop build has an updater signing public key configured. */
export async function isUpdaterReady(): Promise<boolean> {
  if (!isDesktop) return false;
  try {
    return await invoke<boolean>('updater_ready');
  } catch (e) {
    recordError(e, 'updater_ready');
    return false;
  }
}

/**
 * Before React starts: load the data file into localStorage (the store keeps reading
 * localStorage synchronously) and mirror every later change back to the file.
 */
export async function bootDesktop() {
  installErrorHandlers();
  if (!isDesktop) return;
  document.documentElement.classList.add('native');
  try {
    const r = await invoke<{ dir: string; json: string | null }>('data_load');
    dataDir = r.dir;
    if (r.json) {
      const saved = JSON.parse(r.json) as Record<string, string>;
      for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, v);
    }
  } catch (e) {
    console.error('HappyFoo: could not load data', e);
    recordError(e, 'data_load');
  }
  try {
    systemInfo = await invoke<SystemInfo>('system_info');
    if (!dataDir && systemInfo.dataDir) dataDir = systemInfo.dataDir;
  } catch (e) {
    console.error('HappyFoo: could not read system info', e);
    recordError(e, 'system_info');
  }
  const set = Storage.prototype.setItem;
  const remove = Storage.prototype.removeItem;
  const clear = Storage.prototype.clear;
  Storage.prototype.setItem = function (k: string, v: string) {
    set.call(this, k, v);
    if (this === localStorage && k.startsWith(PERSIST_PREFIX)) scheduleSave();
  };
  Storage.prototype.removeItem = function (k: string) {
    remove.call(this, k);
    if (this === localStorage && k.startsWith(PERSIST_PREFIX)) scheduleSave();
  };
  Storage.prototype.clear = function () {
    clear.call(this);
    if (this === localStorage) scheduleSave();
  };
  // flush on quit
  window.addEventListener('beforeunload', () => {
    if (saveTimer) invoke('data_save', { json: snapshot() });
  });
}

export async function sendNotification(title: string, body: string): Promise<void> {
  if (isDesktop) {
    try {
      await invoke('send_notification', { title, body });
    } catch (e) {
      recordError(e, 'send_notification');
    }
    return;
  }
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(title, { body });
    } catch {
      /* browser notification unavailable */
    }
  }
}

let audioCtx: AudioContext | null = null;

/** Subtle gentle two-note Web Audio chime. Safe if AudioContext is unavailable or blocked. */
export function playReminderChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx || audioCtx.state === 'closed') audioCtx = new Ctx();
    const ctx = audioCtx;
    const play = () => {
      const now = ctx.currentTime;
      const notes = [
        { freq: 587.33, start: 0, dur: 0.28 },
        { freq: 880.0, start: 0.11, dur: 0.36 },
      ];
      for (const n of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.start);
        gain.gain.setValueAtTime(0.0001, now + n.start);
        gain.gain.exponentialRampToValueAtTime(0.07, now + n.start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.02);
      }
    };
    if (ctx.state === 'suspended') {
      ctx.resume().then(play).catch(() => {});
    } else {
      play();
    }
  } catch {
    /* AudioContext blocked or unsupported */
  }
}

export function revealDataDir() {
  if (isDesktop) invoke('data_reveal').catch(() => {});
}

export function setClickThrough(through: boolean) {
  if (isDesktop) return invoke('set_click_through', { through }).catch(() => {});
}

export function quitApp() {
  if (isDesktop) invoke('quit').catch(() => {});
}

export function isSafeExternalUrl(url: string): boolean {
  if (!url.startsWith('https://') || url.length > 2048 || /[\x00-\x20\x7f\s"\\`<>\{\}|^]/.test(url)) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname) && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export async function getAutostart(): Promise<boolean> {
  if (!isDesktop) return false;
  return invoke<boolean>('get_autostart');
}

export async function setAutostart(enabled: boolean): Promise<void> {
  if (!isDesktop) return;
  await invoke('set_autostart', { enabled });
}

export async function openExternal(url: string): Promise<void> {
  if (!isSafeExternalUrl(url)) {
    throw new Error('Blocked unsafe external URL');
  }
  if (isDesktop) {
    try {
      await invoke('open_external', { url });
    } catch (e) {
      recordError(e, 'open_external');
      throw e;
    }
    return;
  }
  if (typeof window !== 'undefined' && typeof window.open === 'function') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

/** "Ctrl+Alt+H" (our format) → "Control+Alt+H" (Tauri's accelerator format). */
export function toAccelerator(combo: string) {
  const map: Record<string, string> = { Ctrl: 'Control', Alt: 'Alt', Shift: 'Shift', Cmd: 'Super' };
  return combo
    .split('+')
    .map((p) => map[p] ?? p)
    .join('+');
}
