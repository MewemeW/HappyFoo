/**
 * Startup & on-demand update checker against GitHub Releases (Q40, Q41).
 * Contacts only the public GitHub Releases API; never downloads or installs anything automatically.
 */
import { PUBLIC_REPO } from './links';

export { PUBLIC_REPO };

export type UpdateCheckResult =
  | { status: 'available'; version: string; url: string; notes?: string }
  | { status: 'latest' }
  | { status: 'unavailable' };

interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
}

function parseSemver(raw: string): ParsedSemver | null {
  const cleaned = raw.trim().replace(/^[vV]/, '').split('+')[0];
  if (!cleaned) return null;
  const dashIdx = cleaned.indexOf('-');
  const core = dashIdx >= 0 ? cleaned.slice(0, dashIdx) : cleaned;
  const preStr = dashIdx >= 0 ? cleaned.slice(dashIdx + 1) : '';
  const parts = core.split('.');
  if (parts.length < 2 || parts.length > 3) return null;
  if (parts.some((p) => !/^\d+$/.test(p))) return null;
  const [major, minor, patch = 0] = parts.map(Number);
  if (dashIdx >= 0 && !preStr) return null;
  const prerelease = preStr ? preStr.split('.') : [];
  if (prerelease.some((id) => !id)) return null;
  return { major, minor, patch, prerelease };
}

function comparePreId(a: string, b: string): number {
  const aNum = /^\d+$/.test(a);
  const bNum = /^\d+$/.test(b);
  if (aNum && bNum) return Number(a) - Number(b);
  if (aNum !== bNum) return aNum ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Returns true iff `latest` is strictly newer than `current` per SemVer 2.0.0 precedence. */
export function isNewerVersion(latest: string, current: string): boolean {
  const a = parseSemver(latest);
  const b = parseSemver(current);
  if (!a || !b) return false;
  if (a.major !== b.major) return a.major > b.major;
  if (a.minor !== b.minor) return a.minor > b.minor;
  if (a.patch !== b.patch) return a.patch > b.patch;
  const aPre = a.prerelease;
  const bPre = b.prerelease;
  if (aPre.length === 0 && bPre.length === 0) return false;
  if (aPre.length === 0) return true; // stable > prerelease (e.g. 0.1.0 > 0.1.0-beta.1)
  if (bPre.length === 0) return false; // prerelease < stable
  const len = Math.min(aPre.length, bPre.length);
  for (let i = 0; i < len; i++) {
    const cmp = comparePreId(aPre[i], bPre[i]);
    if (cmp !== 0) return cmp > 0;
  }
  return aPre.length > bPre.length;
}

function isValidGithubReleaseUrl(url: string): boolean {
  if (!url.startsWith('https://github.com/') || url.length > 2048 || /[\x00-\x20\x7f\s]/.test(url)) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'github.com' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

interface GithubReleasePayload {
  tag_name?: unknown;
  html_url?: unknown;
  draft?: unknown;
  prerelease?: unknown;
  body?: unknown;
}

export async function checkForUpdate(
  currentVersion: string,
  opts?: { repo?: string; fetchFn?: typeof fetch },
): Promise<UpdateCheckResult> {
  const repo = opts?.repo ?? PUBLIC_REPO;
  const fetchFn = opts?.fetchFn ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!fetchFn) return { status: 'unavailable' };

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
  const timer = controller ? setTimeout(() => controller.abort(), 10_000) : undefined;
  try {
    const res = await fetchFn(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller?.signal,
    });
    if (!res.ok) return { status: 'unavailable' };
    const data = (await res.json()) as GithubReleasePayload | null;
    if (!data || typeof data !== 'object') return { status: 'unavailable' };
    if (data.draft === true || data.prerelease === true) return { status: 'latest' };

    const tag = typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
    const url = typeof data.html_url === 'string' ? data.html_url.trim() : '';
    if (!tag || !isValidGithubReleaseUrl(url)) return { status: 'unavailable' };

    const version = tag.replace(/^[vV]/, '');
    if (!parseSemver(version)) return { status: 'unavailable' };
    if (!isNewerVersion(version, currentVersion)) return { status: 'latest' };

    const notes = typeof data.body === 'string' && data.body.trim() ? data.body.trim() : undefined;
    return notes ? { status: 'available', version, url, notes } : { status: 'available', version, url };
  } catch {
    return { status: 'unavailable' };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
