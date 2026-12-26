// Translation. The English text is the key, so the rules and the server only ever deal with English.
import { DE } from './de.ts';
export type Lang = 'en' | 'de';
const HOLE = /\{(\w*)\}/g;

/** Puts values into {} (in order), {0} (by number) or {name}. */
function fill(text: string, values: string[], names: string[] = []) {
  let next = 0;
  return text.replace(HOLE, (_, k: string) => values[k === '' ? next++ : /^\d+$/.test(k) ? Number(k) : names.indexOf(k)] ?? '');
}
/** Looks up a text template with its values still separate. */
export const template = (lang: Lang, key: string, values: string[]) => fill(lang === 'de' ? DE[key] ?? key : key, values);

const patterns = Object.keys(DE).filter(k => /\{\w*\}/.test(k)).sort((a, b) => b.replace(HOLE, '').length - a.replace(HOLE, '').length).map(key => ({
  key, names: [...key.matchAll(HOLE)].map(m => m[1]),
  test: new RegExp('^' + key.split(HOLE).filter((_, i) => i % 2 === 0).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$', 's'),
}));
/** Translates a finished English sentence. Returns null when it is unknown. */
export function find(text: string): string | null {
  if (Object.hasOwn(DE, text)) return DE[text];
  for (const p of patterns) { const m = text.match(p.test); if (m) return fill(DE[p.key], m.slice(1).map(part), p.names); }
  return null;
}
/** Values inside a sentence: names stay as they are, known words and lists are translated. */
function part(text: string): string {
  if (Object.hasOwn(DE, text)) return DE[text];
  if (text.includes(', ')) return text.split(', ').map(x => find(x) ?? x).join(', ');
  return / lost \d/.test(text) || /^[A-Z][a-z]+ \d+$/.test(text) ? find(text) ?? text : text.replaceAll(' and ', ' und ');
}
export const translate = (lang: Lang, text: string) => lang === 'de' ? find(text) ?? text : text;
