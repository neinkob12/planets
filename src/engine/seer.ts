// What Big P sees in his crystal ball: the plans of one rival for this turn. Some of it is only half true.
import { SEER_FOG, SHIP_TYPES, SHIPS } from './data.ts';
import { allied, applyOrder, clone, dist, planetById, turnsNeeded } from './engine.ts';
import type { GameState, Order, Planet, Ship } from './types.ts';

export interface Vision { text: string; /** It is aimed at the one who asked. */ danger: boolean }

/** Fixed numbers from 0 to 1 for one statement, so looking twice shows the same mistake. */
function fate(seed: number, key: string): number[] {
  let h = seed ^ 0x9e3779b9;
  const step = (n: number) => { h = Math.imul(h ^ n, 0x5bd1e995); h ^= h >>> 15; };
  for (const c of key) step(c.charCodeAt(0));
  return [1, 2, 3].map(n => { step(n); step(n); return (h >>> 0) / 2 ** 32; });
}
/** `full` is the real game, `orders` what the rival has planned so far. Threats to `me` come first. */
export function foresee(full: GameState, me: number, rival: number, orders: Order[], fog = SEER_FOG): Vision[] {
  const s = clone(full), out: Vision[] = [];
  for (const o of orders) applyOrder(s, rival, o);
  const groups = new Map<string, Ship[]>();
  for (const x of s.ships) if (x.owner === rival && x.dest !== null) {
    const kind = x.land ? 'land' : SHIPS[x.type].attack > 0 && x.type !== 'scout' ? 'war' : 'other', key = `${x.dest}:${kind}`;
    groups.set(key, [...groups.get(key) ?? [], x]);
  }
  const neighbor = (p: Planet) => s.planets.filter(q => q.id !== p.id && !q.uncle && q.owner !== rival).sort((a, b) => dist(a, p) - dist(b, p))[0] ?? p;
  for (const [key, ships] of groups) {
    const kind = key.split(':')[1], real = planetById(s, ships[0].dest!)!, [luck, what, way] = fate(full.seed, `${full.turn}:${me}:${rival}:${key}`), wrong = luck < fog;
    let to = real, turns = Math.min(...ships.map(x => turnsNeeded(x, real))), size = kind === 'land' ? ships.reduce((n, x) => n + x.colonists, 0) : ships.length;
    if (wrong) {
      if (kind === 'other' || what < 1 / 3) to = neighbor(real);
      else if (what < 2 / 3) size = kind === 'land' ? Math.max(10, Math.round(size * (way < .5 ? .6 : 1.5) / 10) * 10) : size > 1 && way < .5 ? size - 1 : size + 1;
      else turns = turns > 1 ? turns - 1 : 2;
    }
    const danger = to.owner !== null && allied(s, me, to.owner) && kind !== 'other';
    if (kind === 'land') out.push({ text: `Colonists will land on ${to.name}: ${size}. Turns until then: ${turns}.`, danger });
    else if (kind === 'war') out.push({ text: `Warships are flying to ${to.name}: ${size}. Turns until then: ${turns}.`, danger });
    else out.push({ text: `Freighters or scouts are flying to ${to.name}.`, danger });
  }
  for (const p of s.planets) if (p.owner === rival && p.building) {
    const [luck, what] = fate(full.seed, `${full.turn}:${me}:${rival}:yard${p.id}`), others = SHIP_TYPES.filter(t => t !== p.building!.ship);
    out.push({ text: `A new ship is being built on ${p.name}: ${SHIPS[luck < fog ? others[Math.floor(what * others.length)] : p.building.ship].label}.`, danger: false });
  }
  return out.sort((a, b) => Number(b.danger) - Number(a.danger));
}
