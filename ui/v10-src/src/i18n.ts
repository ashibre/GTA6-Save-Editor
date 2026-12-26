// The language: the classic page's list and its stored choice (same key, so both pages follow it). t() takes the English
// text, as the classic page's translations do (../i18n/<lang>.json); this page's own texts are in i18n.json
// (tools/v10_i18n.py), which wins. {0}, {1} are filled in from the arguments.
export const LANGS: [string, string][] = [['en', 'English'], ['de', 'Deutsch'], ['nl', 'Nederlands'], ['fr', 'Français'], ['es', 'Español'],
  ['pt-BR', 'Português (Brasil)'], ['it', 'Italiano'], ['pl', 'Polski'], ['ru', 'Русский'], ['ar', 'العربية'], ['ja', '日本語'], ['ko', '한국어'],
  ['zh-CN', '中文（简体）'], ['zh-TW', '繁體中文'], ['tr', 'Türkçe'], ['vi', 'Tiếng Việt']];
export const LKEY = 'save-garage-language';

type Dict = Record<string, string>;
let OWN: Dict = {}, TR: Dict = {}, OWNALL: Record<string, Dict> | null = null;
export let LANG = 'en';
let nf = new Intl.NumberFormat('en');

export const t = (en: string, ...a: (string | number)[]) => (OWN[en] || TR[en] || en).replace(/\{(\d)\}/g, (_, i) => String(a[+i] ?? ''));
export const tr = (x: string) => TR[x] || x;                 // the classic page's own words only (find.json)
export const num = (n: number) => nf.format(n);
export const money = (n: number) => '$' + nf.format(n);
export const when = (iso?: string) => iso ? new Date(iso).toLocaleString(LANG, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

const getJson = <T,>(url: string, none: T): Promise<T> => fetch(url).then(r => r.ok ? r.json() : none).catch(() => none);

export async function loadLang(code: string): Promise<string> {
  if (!LANGS.some(([c]) => c === code)) code = 'en';
  OWNALL ||= await getJson<Record<string, Dict>>('i18n.json', {});
  TR = code === 'en' ? {} : await getJson<Dict>(`../i18n/${code}.json`, {});
  LANG = code; OWN = OWNALL[code] || {}; nf = new Intl.NumberFormat(code);
  return code;
}

// the stored choice, else the browser's language (then stored, so the classic page in the frame starts in the same one)
export function firstLang(): { code: string; stored: boolean } {
  let code = ''; try { code = localStorage.getItem(LKEY) || ''; } catch { /* private mode */ }
  if (code) return { code, stored: true };
  const nav = navigator.language;
  return { code: (LANGS.find(([c]) => c === nav) || LANGS.find(([c]) => c === nav.split('-')[0]) || ['en'])[0], stored: false };
}
