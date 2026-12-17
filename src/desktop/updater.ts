/**
 * Shared in-app updater controller.
 *
 * On desktop builds with a configured signing public key, checks the Tauri updater endpoint
 * (`latest.json` on GitHub Releases) so the user can download, verify, install and relaunch in one
 * click. When running in the web prototype, when no public key is embedded yet, or when a release
 * has no `latest.json` manifest, it falls back cleanly to the GitHub Releases API and a manual
 * download link.
 */
import type { DownloadEvent } from '@tauri-apps/plugin-updater';
import { releaseTagUrl } from '../engine/links';
import { checkForUpdate, type UpdateCheckResult } from '../engine/updater';
import { flushDataSave, isDesktop, isUpdaterReady, recordError } from './native';

export type UpdateState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'latest' }
  | { status: 'unavailable' }
  | { status: 'available'; version: string; url: string; notes?: string; canInstall: boolean }
  | { status: 'downloading'; version: string; url: string; progress: number | null }
  | { status: 'installing'; version: string; url: string }
  | { status: 'error'; version: string; url: string; message: string };

export interface NativeUpdateHandle {
  version: string;
  body?: string;
  download(onEvent?: (progress: DownloadEvent) => void): Promise<void>;
  install(): Promise<void>;
  close(): Promise<void>;
}

export interface UpdaterBackend {
  isDesktop: boolean;
  isUpdaterReady: () => Promise<boolean>;
  checkNative: () => Promise<NativeUpdateHandle | null>;
  checkGithub: (currentVersion: string) => Promise<UpdateCheckResult>;
  flushData: () => Promise<void>;
  relaunch: () => Promise<void>;
  recordError: (err: unknown, context?: string) => void;
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message || err.name;
  if (typeof err === 'string') return err;
  return String(err ?? 'Unknown error');
}

export class UpdaterController {
  private state: UpdateState = { status: 'idle' };
  private listeners = new Set<() => void>();
  private pending: NativeUpdateHandle | null = null;
  private inflightCheck: Promise<UpdateState> | null = null;

  constructor(private backend: UpdaterBackend) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getSnapshot = () => this.state;

  private setState(next: UpdateState) {
    this.state = next;
    this.listeners.forEach((f) => f());
  }

  private async releasePending() {
    const old = this.pending;
    this.pending = null;
    if (old) {
      await old.close().catch(() => {});
    }
  }

  async check(currentVersion: string): Promise<UpdateState> {
    if (this.state.status === 'downloading' || this.state.status === 'installing') {
      return this.state;
    }
    if (this.inflightCheck) return this.inflightCheck;

    const task = this.runCheck(currentVersion);
    this.inflightCheck = task;
    try {
      return await task;
    } finally {
      if (this.inflightCheck === task) this.inflightCheck = null;
    }
  }

  private async runCheck(currentVersion: string): Promise<UpdateState> {
    this.setState({ status: 'checking' });

    if (this.backend.isDesktop) {
      let ready = false;
      try {
        ready = await this.backend.isUpdaterReady();
      } catch (err) {
        this.backend.recordError(err, 'updater:ready');
      }

      if (ready) {
        try {
          const native = await this.backend.checkNative();
          await this.releasePending();
          if (native) {
            this.pending = native;
            const version = native.version.trim().replace(/^[vV]/, '');
            const url = releaseTagUrl(version);
            const notes = native.body?.trim() || undefined;
            this.setState({ status: 'available', version, url, ...(notes ? { notes } : {}), canInstall: true });
            return this.state;
          }
          this.setState({ status: 'latest' });
          return this.state;
        } catch (err) {
          this.backend.recordError(err, 'updater:check');
          // Fall through to GitHub Releases API so releases without latest.json still notify cleanly.
        }
      }
    }

    await this.releasePending();
    const res = await this.backend.checkGithub(currentVersion);
    if (res.status === 'available') {
      this.setState({
        status: 'available',
        version: res.version,
        url: res.url,
        ...(res.notes ? { notes: res.notes } : {}),
        canInstall: false,
      });
    } else {
      this.setState({ status: res.status });
    }
    return this.state;
  }

  async install(): Promise<boolean> {
    if (this.state.status === 'downloading' || this.state.status === 'installing') {
      return false;
    }
    if (!this.backend.isDesktop) return false;

    const fallbackVersion =
      this.state.status === 'available' || this.state.status === 'error' ? this.state.version : '';
    const fallbackUrl =
      this.state.status === 'available' || this.state.status === 'error' ? this.state.url : releaseTagUrl(fallbackVersion);

    let handle = this.pending;
    if (!handle) {
      // On retry (or if called directly), fetch a fresh native update handle first.
      this.setState({ status: 'checking' });
      try {
        const ready = await this.backend.isUpdaterReady();
        if (!ready) {
          if (fallbackVersion) {
            this.setState({ status: 'error', version: fallbackVersion, url: fallbackUrl, message: 'Updater not configured' });
          } else {
            this.setState({ status: 'unavailable' });
          }
          return false;
        }
        handle = await this.backend.checkNative();
        if (!handle) {
          this.setState({ status: 'latest' });
          return false;
        }
        this.pending = handle;
      } catch (err) {
        this.backend.recordError(err, 'updater:recheck');
        if (fallbackVersion) {
          this.setState({ status: 'error', version: fallbackVersion, url: fallbackUrl, message: errorMessage(err) });
        } else {
          this.setState({ status: 'unavailable' });
        }
        return false;
      }
    }

    const version = handle.version.trim().replace(/^[vV]/, '') || fallbackVersion;
    const url = releaseTagUrl(version);
    this.setState({ status: 'downloading', version, url, progress: null });

    let total = 0;
    let downloaded = 0;
    let lastPct = -1;

    try {
      await handle.download((ev) => {
        if (ev.event === 'Started') {
          total = ev.data.contentLength ?? 0;
          downloaded = 0;
          lastPct = total > 0 ? 0 : -1;
          this.setState({ status: 'downloading', version, url, progress: total > 0 ? 0 : null });
        } else if (ev.event === 'Progress') {
          downloaded += ev.data.chunkLength;
          if (total > 0) {
            const pct = Math.min(100, Math.round((downloaded / total) * 100));
            if (pct !== lastPct) {
              lastPct = pct;
              this.setState({ status: 'downloading', version, url, progress: pct });
            }
          }
        } else if (ev.event === 'Finished' && lastPct !== 100) {
          lastPct = 100;
          this.setState({ status: 'downloading', version, url, progress: 100 });
        }
      });

      this.setState({ status: 'installing', version, url });
      // Flush local data before install(): on Windows NSIS, install() exits immediately.
      await this.backend.flushData();
      await handle.install();
      await this.releasePending();
      await this.backend.relaunch();
      return true;
    } catch (err) {
      this.backend.recordError(err, 'updater:install');
      await this.releasePending();
      this.setState({ status: 'error', version, url, message: errorMessage(err) });
      return false;
    }
  }
}

const defaultBackend: UpdaterBackend = {
  isDesktop,
  isUpdaterReady,
  checkNative: async () => {
    const { check } = await import('@tauri-apps/plugin-updater');
    return check({ timeout: 10_000 });
  },
  checkGithub: (currentVersion) => checkForUpdate(currentVersion),
  flushData: flushDataSave,
  relaunch: async () => {
    const { relaunch } = await import('@tauri-apps/plugin-process');
    await relaunch();
  },
  recordError,
};

export const appUpdater = new UpdaterController(defaultBackend);
