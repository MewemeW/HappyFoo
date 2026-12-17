/** Central public repository and community links (Q46, Q51, Q53, Q54). */

export const PUBLIC_REPO = 'MewemeW/HappyFoo';

/** Public repository is ready for v0.1.0 release; enables GitHub feedback links. */
export const PUBLIC_REPO_READY = true;

export const COMMUNITY = {
  wecomQr: '',
  discordUrl: '',
} as const;

export function repoUrl(repo = PUBLIC_REPO): string {
  return `https://github.com/${repo}`;
}

export function releasesUrl(repo = PUBLIC_REPO): string {
  return `${repoUrl(repo)}/releases/latest`;
}

export function releaseTagUrl(version: string, repo = PUBLIC_REPO): string {
  const clean = version.trim().replace(/^[vV]/, '');
  return clean ? `${repoUrl(repo)}/releases/tag/v${encodeURIComponent(clean)}` : releasesUrl(repo);
}

export function discussionsUrl(repo = PUBLIC_REPO): string {
  return `${repoUrl(repo)}/discussions`;
}

/**
 * Builds a pre-filled GitHub new-issue URL containing sanitized diagnostics (Q46, Q55).
 * Keeps the encoded URL safely within the 2048-character external-URL limit.
 */
export function buildIssueUrl(diag: string, repo = PUBLIC_REPO): string {
  const base = `${repoUrl(repo)}/issues/new`;
  const trimmed = diag.trim();
  const make = (snippet: string) => {
    const body = `### What happened\n\n\n### Diagnostics\n\`\`\`\n${snippet}\n\`\`\`\n`;
    const params = new URLSearchParams({ title: '[Bug] ', body });
    return `${base}?${params.toString()}`;
  };
  let limit = trimmed.length;
  let url = make(trimmed);
  while (url.length > 2000 && limit > 0) {
    limit = Math.floor(limit * 0.65);
    url = make(limit > 0 ? `${trimmed.slice(0, limit)}\n…` : '');
  }
  return url;
}
