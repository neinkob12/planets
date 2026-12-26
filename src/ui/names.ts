// What the helpers are called. A family can use its own names: they live on the server as the secret
// HELPER_NAMES, reach only signed-in players, and are never part of the public page.
import { HELPERS } from '../content/helpers.ts';
import type { HelperId } from '../engine/types.ts';
const KEY = 'uncles-names';
let own: Partial<Record<HelperId, string>> = {};
try { own = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { /* storage can be blocked */ }
export function setNames(names?: Partial<Record<HelperId, string>>) {
  own = names ?? {};
  try { if (names) localStorage.setItem(KEY, JSON.stringify(names)); else localStorage.removeItem(KEY); } catch { /* storage can be blocked */ }
}
export const helperName = (id: HelperId) => own[id] || HELPERS[id].name;
/** Reports come from the rules, which only know the invented names. */
export const named = (text: string) => text.replace(/^Hook brought /, `${helperName('hook')} brought `);
