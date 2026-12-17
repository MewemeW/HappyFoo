/**
 * Desktop-only behaviour, wired into the app when it runs inside Tauri:
 * - the window lets the mouse fall through everywhere except on the pet, a bubble, a menu or a panel
 * - "fighting side by side" is measured from the system's idle time, not from this window's own events
 * - the hide shortcut is a global shortcut, so it works while another app is in front
 * - the menu-bar / tray paw carries the same menu as right-clicking the pet, plus Quit
 */
import { useEffect, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { TrayIcon } from '@tauri-apps/api/tray';
import { Menu as NativeMenu, MenuItem as NativeItem, PredefinedMenuItem } from '@tauri-apps/api/menu';
import { register, unregister } from '@tauri-apps/plugin-global-shortcut';
import type { Brain } from '../engine/brain';
import { t } from '../i18n';
import { petMenu } from '../ui/Menu';
import { appUpdater } from './updater';
import {
  getAutostart,
  isDesktop,
  quitApp,
  recordError,
  setAutostart,
  setClickThrough,
  systemInfo,
  toAccelerator,
  type SystemState,
  type WakeEvent,
} from './native';

/** Elements under the cursor that never catch the mouse: the transparent page itself. */
function isBackdrop(el: Element | null) {
  if (!el) return true;
  if (el === document.documentElement || el === document.body) return true;
  return el.id === 'root' || el.classList.contains('app') || el.classList.contains('desk');
}

/** Click-through: Rust reports where the cursor is; we ask the page what is under it. */
function useClickThrough(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let through: boolean | null = null;
    let pressed = false;
    const apply = (want: boolean) => {
      if (want === through) return;
      through = want;
      setClickThrough(want);
    };
    const down = () => (pressed = true);
    const up = () => (pressed = false);
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up, true);
    // start as click-through: an empty transparent window must never block the desktop
    apply(true);
    const off = listen<{ x: number; y: number }>('hf-cursor', ({ payload }) => {
      // keep catching the mouse while a drag is in progress, even if the pet lags behind
      if (pressed) return apply(false);
      window.dispatchEvent(new CustomEvent('pet-cursor', { detail: payload }));
      apply(isBackdrop(document.elementFromPoint(payload.x, payload.y)));
    });
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', up, true);
      off.then((f) => f());
    };
  }, [enabled]);
}

/** Feeds the brain's "you are at the keyboard" signal from the system idle time. */
function useIdle(brain: Brain, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const off = listen<number>('hf-idle', ({ payload }) => {
      if (payload < 2) brain.input();
    });
    return () => {
      off.then((f) => f());
    };
  }, [brain, enabled]);
}

function useHideShortcut(brain: Brain, key: string, on: boolean, enabled: boolean): string | null {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || !on) {
      setError(null);
      return;
    }
    const accel = toAccelerator(key);
    let live = true;
    setError(null);
    register(accel, (e) => {
      if (e.state === 'Pressed') brain.setHidden(!brain.isHidden());
    }).then(
      () => {
        if (live) setError(null);
      },
      (err) => {
        if (!live) return;
        const msg = err instanceof Error ? err.message : String(err ?? '');
        setError(msg || accel);
        console.warn(`HappyFoo: shortcut ${accel} is taken`, err);
        recordError(err, `shortcut:${accel}`);
      },
    );
    return () => {
      live = false;
      unregister(accel).catch(() => {});
    };
  }, [brain, key, on, enabled]);
  return error;
}

/** Subscribes to OS lock/fullscreen/meeting state and wake events emitted by the Rust watcher. */
function useSystemState(brain: Brain, meetingHide: boolean, enabled: boolean) {
  const stateRef = useRef<SystemState>({ locked: false, fullscreen: false, meeting: false });
  const appliedMeetingRef = useRef(false);
  const meetingHideRef = useRef(meetingHide);
  meetingHideRef.current = meetingHide;

  useEffect(() => {
    if (!enabled) return;
    const want = meetingHide && stateRef.current.meeting;
    if (want !== appliedMeetingRef.current) {
      appliedMeetingRef.current = want;
      brain.setMeetingHidden(want);
    } else if (!meetingHide) {
      brain.setMeetingHidden(false);
    }
  }, [brain, meetingHide, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const offState = listen<SystemState>('hf-system-state', ({ payload }) => {
      stateRef.current = payload;
      brain.setLocked(Boolean(payload.locked));
      brain.setFullscreen(Boolean(payload.fullscreen));
      const wantMeeting = meetingHideRef.current && Boolean(payload.meeting);
      if (wantMeeting !== appliedMeetingRef.current) {
        appliedMeetingRef.current = wantMeeting;
        brain.setMeetingHidden(wantMeeting);
      }
    });
    const offWake = listen<WakeEvent>('hf-wake', ({ payload }) => {
      if (payload?.reason === 'unlock') brain.setLocked(false);
      brain.onWake(payload?.reason);
    });
    return () => {
      offState.then((f) => f()).catch(() => {});
      offWake.then((f) => f()).catch(() => {});
    };
  }, [brain, enabled]);
}

/** Syncs the user's open-at-login preference with the OS (on startup once setup is done, and on toggle). */
function useAutostart(autostart: boolean, setupDone: boolean, enabled: boolean): string | null {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || !setupDone) return;
    let live = true;
    setError(null);
    (async () => {
      const current = await getAutostart();
      if (!live) return;
      if (current !== autostart) {
        await setAutostart(autostart);
      }
      if (live) setError(null);
    })().catch((err) => {
      if (!live) return;
      const msg = err instanceof Error ? err.message : String(err ?? '');
      setError(msg || 'failed');
      console.warn('HappyFoo: autostart sync failed', err);
      recordError(err, 'autostart');
    });
    return () => {
      live = false;
    };
  }, [autostart, setupDone, enabled]);
  return error;
}

/** Runs one delayed update check on desktop startup when enabled (Q40), and wires pet-bubble one-click install. */
function useUpdateCheck(brain: Brain, checkUpdates: boolean, setupDone: boolean, enabled: boolean) {
  const checkedRef = useRef(false);
  useEffect(() => {
    if (!enabled) return;
    const offInstall = brain.onInstallUpdate(() => {
      void appUpdater.install();
    });
    const offState = appUpdater.subscribe(() => {
      const st = appUpdater.getSnapshot();
      if (st.status === 'downloading' || st.status === 'installing' || st.status === 'error') {
        brain.setUpdateProgress({
          version: st.version,
          url: st.url,
          phase: st.status,
          progress: st.status === 'downloading' ? st.progress : null,
        });
      }
    });
    return () => {
      offInstall();
      offState();
    };
  }, [brain, enabled]);

  useEffect(() => {
    if (!enabled || !setupDone || !checkUpdates || checkedRef.current) return;
    let live = true;
    const timer = window.setTimeout(() => {
      if (!live || checkedRef.current) return;
      checkedRef.current = true;
      const current = systemInfo?.version || '0.1.0';
      void appUpdater.check(current).then((res) => {
        if (live && res.status === 'available') {
          brain.notifyUpdate({ version: res.version, url: res.url, canInstall: res.canInstall });
        }
      });
    }, 8000);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [brain, checkUpdates, setupDone, enabled]);
}

let trayP: Promise<TrayIcon> | null = null;

/** The paw in the macOS menu bar / Windows tray. Created once; its menu follows language and state. */
function useTray(enabled: boolean, hideKey: string | null, hidden: boolean, lang: string, onPick: (id: string) => void) {
  const pick = useRef(onPick);
  pick.current = onPick;
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    (async () => {
      const items = await Promise.all(
        [...petMenu(hideKey, hidden), 'sep' as const, { id: 'quit', label: t('退出 HappyFoo') }].map((it) =>
          it === 'sep'
            ? PredefinedMenuItem.new({ item: 'Separator' })
            : NativeItem.new({ id: it.id, text: it.label, action: () => pick.current(it.id) }),
        ),
      );
      const menu = await NativeMenu.new({ items });
      if (cancelled) return;
      if (!trayP) {
        trayP = (async () => {
          const existing = await TrayIcon.getById('hf');
          if (existing) return existing;
          const icon = new Uint8Array(await (await fetch('/tray.png')).arrayBuffer());
          return TrayIcon.new({ id: 'hf', icon, iconAsTemplate: true, tooltip: 'HappyFoo', menuOnLeftClick: true });
        })();
      }
      const tray = await trayP;
      if (cancelled) return;
      await tray.setMenu(menu);
      await tray.setTooltip(hidden ? t('HappyFoo 已隐身，点击恢复') : 'HappyFoo');
    })().catch((e) => {
      console.error('HappyFoo: tray', e);
      recordError(e, 'tray');
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, hideKey, hidden, lang]);
}

export interface DesktopHooks {
  brain: Brain;
  hideKey: string;
  hideKeyOn: boolean;
  meetingHide: boolean;
  autostart: boolean;
  checkUpdates: boolean;
  setupDone: boolean;
  hidden: boolean;
  lang: string;
  /** a pick from the tray menu: the same ids as the pet's right-click menu */
  onPick: (id: string) => void;
  /** the window lost focus (the user clicked another app): close our popup menu */
  onBlur: () => void;
}

export function useDesktop({ brain, hideKey, hideKeyOn, meetingHide, autostart, checkUpdates, setupDone, hidden, lang, onPick, onBlur }: DesktopHooks) {
  useClickThrough(isDesktop);
  useIdle(brain, isDesktop);
  useSystemState(brain, meetingHide, isDesktop);
  const shortcutError = useHideShortcut(brain, hideKey, hideKeyOn, isDesktop);
  const autostartError = useAutostart(autostart, setupDone, isDesktop);
  useUpdateCheck(brain, checkUpdates, setupDone, isDesktop);
  useTray(
    isDesktop,
    hideKeyOn ? hideKey : null,
    hidden,
    lang,
    (id) => {
      if (id === 'quit') return quitApp();
      onPick(id);
      // a panel opened from the menu bar should take the keyboard
      if (id !== 'hide') getCurrentWindow().setFocus().catch(() => {});
    },
  );
  const blur = useRef(onBlur);
  blur.current = onBlur;
  useEffect(() => {
    if (!isDesktop) return;
    const on = () => blur.current();
    window.addEventListener('blur', on);
    return () => window.removeEventListener('blur', on);
  }, []);
  return { shortcutError, autostartError };
}
