import { en, type MessageKey } from './en';
import { hi } from './hi';
import { colourById } from '../colour/palette';
import { subcategoryById } from '../data/catalog';
import { STARTER_TRENDS } from '../data/trends';
import type { Item, Reason } from '../types/domain';
import { useSettings } from '../store/settings';

export type Lang = 'en' | 'hi';
export type { MessageKey };

const DICTS: Record<Lang, Record<MessageKey, string>> = { en, hi };

type Params = Record<string, string | number>;

function fill(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (params[k] !== undefined ? String(params[k]) : `{${k}}`));
}

export function translate(lang: Lang, key: MessageKey, params?: Params): string {
  return fill(DICTS[lang][key] ?? en[key] ?? key, params);
}

export function colourName(lang: Lang, id: string): string {
  const c = colourById(id);
  return c ? c[lang] : id;
}

export function subName(lang: Lang, id: string): string {
  const s = subcategoryById(id);
  return s ? s[lang] : id;
}

/** "navy chinos" / "नेवी चिनोज़", or the user's own label. */
export function itemName(lang: Lang, item: Item): string {
  if (item.label) return item.label;
  const colour = item.colours[0] ? colourName(lang, item.colours[0].name) : '';
  return `${colour} ${subName(lang, item.subcategory)}`.trim();
}

const trendNames = new Map(STARTER_TRENDS.trends.map((t) => [t.id, t.name]));

/**
 * Render an engine reason (key + raw params) in the chosen language.
 * Param values that are ids (colours, subcategories, occasions...) are
 * translated by the param's name.
 */
export function renderReason(lang: Lang, r: Reason): string {
  const params: Params = {};
  for (const [k, v] of Object.entries(r.params)) {
    const s = String(v);
    if (k.startsWith('colour')) params[k] = colourName(lang, s);
    else if (k === 'sub') params[k] = subName(lang, s);
    else if (k === 'occasion') params[k] = translate(lang, `occasion.${s}` as MessageKey).toLowerCase();
    else if (k === 'style') params[k] = translate(lang, `style.${s}` as MessageKey).toLowerCase();
    else if (k === 'pattern') params[k] = translate(lang, `pattern.${s}` as MessageKey);
    else if (k === 'trend') params[k] = trendNames.get(s)?.[lang] ?? s;
    else params[k] = v;
  }
  const text = translate(lang, r.key as MessageKey, params);
  return lang === 'en' ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

/** React hook: returns t() bound to the current language. */
export function useT() {
  const lang = useSettings((s) => s.lang);
  const t = (key: MessageKey, params?: Params) => translate(lang, key, params);
  return { t, lang, reason: (r: Reason) => renderReason(lang, r), item: (i: Item) => itemName(lang, i), colour: (id: string) => colourName(lang, id), sub: (id: string) => subName(lang, id) };
}

export function formatDate(lang: Lang, iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'short' }): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', opts).format(new Date(y, m - 1, d));
}
