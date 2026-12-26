// The chosen language. T`...` is for texts in the screens, tr() for texts from the rules and the server.
import { template, translate } from '../content/i18n.ts';
import type { Lang } from '../content/i18n.ts';
const KEY = 'uncles-lang';
function first(): Lang {
  try { const l = localStorage.getItem(KEY); if (l === 'de' || l === 'en') return l; } catch { /* storage can be blocked */ }
  return navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en';
}
export let lang: Lang = first();
document.documentElement.lang = lang;
export function setLang(l: Lang) { lang = l; document.documentElement.lang = l; try { localStorage.setItem(KEY, l); } catch { /* storage can be blocked */ } }
export const T = (s: TemplateStringsArray, ...values: unknown[]) => template(lang, s.join('{}'), values.map(String));
export const tr = (text: string) => translate(lang, text);
export const langSwitch = () => `<div class="lang" role="group" aria-label="Language / Sprache">${(['en', 'de'] as const).map(l => `<button type="button" data-lang="${l}" lang="${l}" aria-pressed="${l === lang}">${l === 'de' ? 'Deutsch' : 'English'}</button>`).join('')}</div>`;
