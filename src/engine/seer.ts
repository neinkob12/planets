// What Big P sees in his crystal ball: the plans of one rival for this turn.
import { SHIPS } from './data.ts';
import { allied, applyOrder, clone, planetById, turnsNeeded } from './engine.ts';
import type { GameState, Order, Ship } from './types.ts';

export interface Vision { text: string; /** It is aimed at the one who asked. */ danger: boolean }

/** `full` is the real game, `orders` what the rival has planned so far. Threats to `me` come first. */
export function foresee(full: GameState, me: number, rival: number, orders: Order[]): Vision[] {
  const s = clone(full), out: Vision[] = [];
  for (const o of orders) applyOrder(s, rival, o);
  const groups = new Map<string, Ship[]>();
  for (const x of s.ships) if (x.owner === rival && x.dest !== null) {
    const kind = x.land ? 'land' : SHIPS[x.type].attack > 0 && x.type !== 'scout' ? 'war' : 'other', key = `${x.dest}:${kind}`;
    groups.set(key, [...groups.get(key) ?? [], x]);
  }
  for (const [key, ships] of groups) {
    const kind = key.split(':')[1], to = planetById(s, ships[0].dest!)!, turns = Math.min(...ships.map(x => turnsNeeded(x, to)));
    const danger = to.owner !== null && allied(s, me, to.owner) && kind !== 'other';
    if (kind === 'land') out.push({ text: `Colonists will land on ${to.name}: ${ships.reduce((n, x) => n + x.colonists, 0)}. Turns until then: ${turns}.`, danger });
    else if (kind === 'war') out.push({ text: `Warships are flying to ${to.name}: ${ships.length}. Turns until then: ${turns}.`, danger });
    else out.push({ text: `Freighters or scouts are flying to ${to.name}.`, danger });
  }
  for (const p of s.planets) if (p.owner === rival && p.building) out.push({ text: `A new ship is being built on ${p.name}: ${SHIPS[p.building.ship].label}.`, danger: false });
  return out.sort((a, b) => Number(b.danger) - Number(a.danger));
}
