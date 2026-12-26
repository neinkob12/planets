// Dr. Babsi: visits the leader, helps whoever is behind, and only goes home when somebody stands up to her.
import { BABSI } from '../content/babsi.ts';
import { BOSS_FROM, BOSS_HEAL, BOSS_NEEDLE, BOSS_WARN, DINNER_TURNS, dinnerCost, MAX_COLONISTS, SHIPS, WEAPONS } from './data.ts';
import { allied, pick, planetById, rand, sideOf } from './engine.ts';
import type { GameState, Planet } from './types.ts';

const fill = (text: string, planet: string, amount: number) => text.replaceAll('{planet}', planet).replaceAll('{amount}', String(amount));
const says = (s: GameState, to: number[] | null, text: string, planet?: number) => s.news.push({ kind: 'uncle', uncle: 'babsi', to, text, planet });

/** Somebody on this player's side has promised to come to dinner. */
export const isCalm = (s: GameState, id: number) => !!s.boss && s.players.some(p => allied(s, id, p.id) && s.boss!.calm[p.id] >= s.turn);

/** The leading side that has not made peace with her. She picks one of its planets for the next visit. */
function chooseTarget(s: GameState): number | null {
  const size = (id: number) => sideOf(s, id).reduce((n, q) => n + s.scores[q], 0);
  const busy = s.players.filter(p => p.alive && !isCalm(s, p.id)).sort((a, b) => size(b.id) - size(a.id));
  if (!busy.length) return null;
  const top = size(busy[0].id), leaders = busy.filter(p => size(p.id) === top).map(p => p.id);
  const homes = s.planets.filter(p => p.owner !== null && leaders.includes(p.owner));
  // She does not visit the same place twice in a row when there is a choice.
  const fresh = homes.filter(p => p.id !== s.boss!.at && p.colonists >= 100);
  return pick(s, fresh.length ? fresh : homes)?.id ?? null;
}

/** Paying for dinner sends her to somebody else for a while. */
export function dinner(s: GameState, me: number): string | null {
  const b = s.boss; if (!b) return 'Dr. Babsi is not here';
  if (isCalm(s, me)) return 'She is already looking forward to dinner';
  const cost = dinnerCost(b.dinners[me]);
  if (s.players[me].credits < cost) return `Needs ${cost} credits`;
  s.players[me].credits -= cost; b.dinners[me]++; b.calm[me] = s.turn + DINNER_TURNS - 1;
  return null;
}

/** Flies to the announced planet. Returns the planet she is at. */
export function bossMove(s: GameState): Planet | undefined {
  const b = s.boss; if (!b) return;
  let to = b.target === null ? undefined : planetById(s, b.target);
  if (!to || to.owner === null || isCalm(s, to.owner)) { const id = chooseTarget(s); to = id === null ? undefined : planetById(s, id); }
  if (to) { b.at = to.id; b.x = to.x; b.y = to.y; }
  return to;
}

/** Everybody with guns in her orbit shoots at her, and nobody dares to shoot at each other. */
export function bossFight(s: GameState, p: Planet) {
  const b = s.boss!, start = s.ships.filter(x => x.at === p.id && SHIPS[x.type].attack > 0), before = b.hp;
  if (!start.length && !p.defense) return;
  const hit = (owner: number, power: number) => { const d = Math.min(b.hp, power * (0.7 + rand(s) * 0.6)); b.hp -= d; b.damage[owner] += d; };
  for (let round = 0; round < 5 && b.hp > 0; round++) {
    const ships = start.filter(x => x.hp > 0);
    for (const x of ships) hit(x.owner, SHIPS[x.type].attack * WEAPONS[x.weapon].big);
    if (p.owner !== null) hit(p.owner, p.defense * 4);
    if (ships.length) for (let i = 0; i < 3; i++) pick(s, ships).hp -= BOSS_NEEDLE * (0.7 + rand(s) * 0.6);
  }
  const lost = start.filter(x => x.hp <= 0).length;
  s.ships = s.ships.filter(x => x.hp > 0);
  s.news.push({ kind: 'battle', to: null, planet: p.id, text: `Dr. Babsi was attacked at ${p.name} and lost ${Math.round(before - b.hp)} hull.` });
  if (lost) s.news.push({ kind: 'battle', to: null, planet: p.id, text: lost === 1 ? 'She prescribed a long break for 1 warship.' : `She prescribed a long break for ${lost} warships.` });
  if (b.hp > 0) return;
  goHome(s);
}
function goHome(s: GameState) {
  const b = s.boss!, best = b.damage.indexOf(Math.max(...b.damage));
  says(s, null, BABSI.defeat);
  s.news.push({ kind: 'victory', to: null, text: `${s.players[best].name} stood up to Dr. Babsi!` });
  // Her strongest potion goes to whoever did the most.
  const gift = 600;
  s.players[best].credits += gift;
  for (const p of s.planets) if (p.owner === best) p.colonists = Math.min(MAX_COLONISTS, Math.round(p.colonists * 1.4) + 40);
  for (const x of s.ships) if (x.owner === best) x.hp = SHIPS[x.type].hull;
  says(s, [best], fill(BABSI.reward, '', gift));
  s.players.forEach(p => {
    if (p.id === best || b.damage[p.id] < 1) return;
    p.credits += 200;
    s.news.push({ kind: 'info', to: [p.id], text: 'Dr. Babsi sends you 200 credits for being so brave.' });
  });
  s.boss = null;
}

/** Bed rest for the visited planet, a potion for herself and one for whoever is behind. */
export function bossCare(s: GameState, p: Planet) {
  const b = s.boss!;
  if (p.owner !== null && !isCalm(s, p.owner)) {
    const rest = Math.floor(p.colonists * 0.4);
    p.colonists -= rest; p.defense = Math.floor(p.defense / 2);
    if (rest) says(s, [p.owner], fill(pick(s, BABSI.visitLines), p.name, rest), p.id);
    s.news.push({ kind: 'conquest', to: null, planet: p.id, text: `Dr. Babsi ordered bed rest on ${p.name}.` });
  }
  b.hp = Math.min(b.max, b.hp + b.max * BOSS_HEAL);
}
function soup(s: GameState) {
  const alive = s.players.filter(p => p.alive && s.planets.some(q => q.owner === p.id)), size = (id: number) => sideOf(s, id).reduce((n, q) => n + s.scores[q], 0);
  alive.sort((a, b) => size(a.id) - size(b.id) || s.scores[a.id] - s.scores[b.id]);
  if (alive.length < 2 || size(alive[0].id) === size(alive[alive.length - 1].id)) return;
  const me = alive[0].id, p = s.planets.filter(q => q.owner === me).sort((a, b) => a.colonists - b.colonists)[0], n = Math.min(150, MAX_COLONISTS - p.colonists);
  if (n <= 0) return;
  p.colonists += n;
  for (const x of s.ships) if (x.owner === me) x.hp = SHIPS[x.type].hull;
  says(s, [me], fill(pick(s, BABSI.soupLines), p.name, n), p.id);
}

/** Runs at the end of the turn, when the new scores are known: arrival and the next announced visit. */
export function bossPlan(s: GameState) {
  if (s.winners) return;
  const next = s.turn + 1;
  if (next === BOSS_WARN && s.boss === undefined) says(s, null, BABSI.warning);
  if (next >= BOSS_FROM && s.boss === undefined) {
    const max = 500 + 400 * s.players.length, zero = () => s.players.map(() => 0);
    s.boss = { hp: max, max, x: s.width / 2, y: s.height / 2, at: null, target: null, calm: zero(), dinners: zero(), damage: zero() };
    says(s, null, BABSI.arrival);
  }
  if (!s.boss) return;
  if (s.turn % 2 === 0) soup(s);
  s.boss.target = chooseTarget(s);
}
