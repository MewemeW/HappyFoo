/**
 * Interface language. Strings are written in Chinese in the code and looked up in an English table,
 * keyed by the Chinese text itself, so the Chinese reads naturally where it is used.
 *
 *   t('设置')                         → 'Settings'
 *   t('还有 {m} 分钟下班。', { m: 5 }) → '5 minutes to go.'
 *
 * A string missing from the table falls back to Chinese (and is logged once in dev).
 * The same Chinese can need different English in different places; give it a context after '@@'
 * ('关闭@@fx' → 'Off', while '关闭' → 'Close'). The context never shows in Chinese.
 */
import uiA from './en-ui-a';
import uiB from './en-ui-b';
import engine from './en-engine';

export type Lang = 'zh' | 'en';
export type LangPref = 'system' | Lang;

const EN: Record<string, string> = { ...engine, ...uiA, ...uiB };

let current: Lang = 'zh';

export function systemLang(): Lang {
  const l = (typeof navigator !== 'undefined' && (navigator.languages?.[0] ?? navigator.language)) || 'zh';
  return /^zh/i.test(l) ? 'zh' : 'en';
}

export function resolveLang(pref: LangPref): Lang {
  return pref === 'system' ? systemLang() : pref;
}

/** Called by the app while it renders, before its children: everything below reads the new language. */
export function setLang(l: Lang) {
  current = l;
  if (typeof document !== 'undefined') document.documentElement.lang = l === 'en' ? 'en' : 'zh-CN';
}

export function getLang(): Lang {
  return current;
}

export const isEn = () => current === 'en';

const missing = new Set<string>();

export function t(zh: string, vars?: Record<string, string | number>): string {
  let s = zh.split('@@')[0];
  if (current === 'en') {
    const en = EN[zh];
    if (en !== undefined) s = en;
    else if (import.meta.env.DEV && !missing.has(zh)) {
      missing.add(zh);
      console.warn('[i18n] no English for:', zh);
    }
  }
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

/** Joins a short list the way the language does: 跑步、看书 / running, reading. */
export function joinList(items: string[]): string {
  return items.join(current === 'en' ? ', ' : '、');
}

/** Chinese uses full-width brackets and commas; English uses ASCII ones with spaces. */
export const paren = (s: string) => (current === 'en' ? ` (${s})` : `（${s}）`);
export const comma = () => (current === 'en' ? ', ' : '，');
