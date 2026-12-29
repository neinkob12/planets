import { describe, expect, it } from 'vitest';
import { UNCLES } from '../src/content/uncles.ts';
import { botOrders } from '../src/engine/ai.ts';
import { foresee } from '../src/engine/seer.ts';
import { ALLIES_FROM, BOSS_FROM, burnOf, HOLD, metalSum, SHIPS, speedOf, TURN_LIMIT, VISION } from '../src/engine/data.ts';
import { allied, applyOrder, cargoUsed, clone, dist, fuelNeeded, newGame, resolveTurn, viewFor } from '../src/engine/engine.ts';
import type { GameState, Order, UncleId } from '../src/engine/types.ts';

const game = (n = 2, seed = 7) => newGame({ seed, players: Array.from({ length: n }, (_, i) => ({ name: `P${i}`, isBot: true })) });
const home = (s: GameState, id: number) => s.planets.find(p => p.owner === id && p.shipyard)!;
const ship = (s: GameState, id: number, type = 'freighter') => s.ships.find(x => x.owner === id && x.type === type)!;
/** Puts a ship in orbit without flying there. */
const park = (x: GameState['ships'][number], p: GameState['planets'][number]) => Object.assign(x, { x: p.x, y: p.y, at: p.id, dest: null });
const ok = (s: GameState, me: number, o: Order) => expect(applyOrder(s, me, o)).toBeNull();
const nearestFree = (s: GameState, from: { x: number; y: number }) =>
  s.planets.filter(p => p.owner === null && !p.uncle).sort((a, b) => dist(from, a) - dist(from, b))[0];

describe('rules', () => {
  it('resolves turns deterministically without touching the input', () => {
    const s = game(3), before = clone(s), orders = s.players.map(p => botOrders(viewFor(s, p.id), p.id));
    const a = resolveTurn(s, orders);
    expect(s).toEqual(before);
    expect(resolveTurn(s, orders)).toEqual(a);
    expect(a.turn).toBe(2);
  });

  it('colonizes a free planet', () => {
    const s = game(), x = ship(s, 0), target = nearestFree(s, x);
    const next = resolveTurn(s, [[{ t: 'transfer', ship: x.id, metals: {}, colonists: 100 }, { t: 'move', ship: x.id, dest: target.id, land: true }], []]);
    expect(next.planets.find(p => p.id === target.id)).toMatchObject({ owner: 0, colonists: 106 });
    expect(next.ships.find(y => y.id === x.id)!.colonists).toBe(0);
  });

  it('conquers with enough troops and is beaten back without', () => {
    for (const [colonists, owner] of [[200, 0], [40, 1]]) {
      const s = game(), x = ship(s, 0), p = nearestFree(s, x);
      Object.assign(p, { owner: 1, colonists: 100, defense: 0 });
      park(x, p); x.colonists = colonists;
      const next = resolveTurn(s, [[{ t: 'move', ship: x.id, dest: p.id, land: true }], []]);
      expect(next.planets.find(q => q.id === p.id)!.owner).toBe(owner);
    }
  });

  it('refuses trips without enough fuel', () => {
    const s = game(), x = ship(s, 0), to = home(s, 1);
    x.fuel = fuelNeeded(x, to) - 1;
    expect(applyOrder(s, 0, { t: 'move', ship: x.id, dest: to.id })).toMatch(/fuel/);
    expect(x.dest).toBeNull();
    x.fuel++;
    ok(s, 0, { t: 'move', ship: x.id, dest: to.id });
  });

  it('never creates resources through transfers', () => {
    const s = game(), x = ship(s, 0), p = home(s, 0), before = clone(s);
    const bad: [number, number][] = [[-1, 0], [0, -1], [0.5, 0], [0, 1.5], [NaN, 0], [Infinity, 0], [p.metals.iron + 1, 0],
      [0, p.colonists], [0, SHIPS.freighter.cargo + 1], [-50, 60]];
    for (const [minerals, colonists] of bad) expect(applyOrder(s, 0, { t: 'transfer', ship: x.id, metals: { iron: minerals }, colonists })).not.toBeNull();
    expect(s).toEqual(before);
    ok(s, 0, { t: 'transfer', ship: x.id, metals: { iron: 50, cobalt: 5 }, colonists: 60 });
    ok(s, 0, { t: 'transfer', ship: x.id, metals: { iron: -50, cobalt: -5 }, colonists: -60 });
    expect(s).toEqual(before);
  });

  it("rejects orders for other players' ships and planets", () => {
    const s = game(), x = ship(s, 1), p = home(s, 1), before = clone(s);
    const orders: Order[] = [{ t: 'move', ship: x.id, dest: home(s, 0).id }, { t: 'transfer', ship: x.id, metals: { iron: 1 }, colonists: 0 },
      { t: 'build', planet: p.id, kind: 'mine' }, { t: 'ship', planet: p.id, ship: 'scout' }];
    for (const o of orders) expect(applyOrder(s, 0, o)).toMatch(/^Not your/);
    expect(s).toEqual(before);
  });

  it('needs both sides for an alliance, and allies do not fight', () => {
    const s = game(3); s.turn = ALLIES_FROM;
    ok(s, 0, { t: 'pledge', to: 1, on: true });
    expect(allied(s, 0, 1)).toBe(false);
    expect(viewFor(s, 1).pledges[0]).toEqual([1]);
    expect(viewFor(s, 2).pledges[0]).toEqual([]);
    park(ship(s, 0), home(s, 1));
    const enemies = resolveTurn(s, []);
    expect(enemies.news.some(n => n.kind === 'battle')).toBe(true);
    ok(s, 1, { t: 'pledge', to: 0, on: true });
    expect(allied(s, 0, 1)).toBe(true);
    expect(resolveTurn(s, []).news.some(n => n.kind === 'battle')).toBe(false);
  });

  it('hides far away enemies and enemy credits', () => {
    const s = game(), far = home(s, 1), v = viewFor(s, 0);
    expect(dist(home(s, 0), far)).toBeGreaterThan(VISION);
    expect(v.ships.every(x => x.owner === 0)).toBe(true);
    expect(v.players.map(p => p.credits)).toEqual([400, -1]);
    expect(v.planets.find(p => p.id === far.id)).toMatchObject({ colonists: -1, defense: -1, mines: -1 });
    park(ship(s, 1), home(s, 0));
    expect(viewFor(s, 0).ships.filter(x => x.owner === 1)).toHaveLength(1);
  });

  it('accepts and delivers every uncle quest', () => {
    for (const id of Object.keys(UNCLES) as UncleId[]) UNCLES[id].quests.forEach((q, quest) => {
      const s = game(), x = ship(s, 0), accept: Order = { t: 'acceptQuest', uncle: id, quest };
      expect(applyOrder(s, 0, accept)).toMatch(/ship at his planet/);
      park(x, s.planets.find(p => p.uncle === id)!);
      s.players[0].credits = 0;
      ok(s, 0, accept);
      expect(applyOrder(s, 0, { t: 'deliverQuest', uncle: id })).not.toBeNull();
      expect(q.need.resource === 'credits' || q.need.amount <= SHIPS.freighter.cargo * 3).toBe(true);
      if (q.need.resource === 'credits') s.players[0].credits = q.need.amount; else x.metals[q.need.resource] = q.need.amount;
      const ships = s.ships.length;
      ok(s, 0, { t: 'deliverQuest', uncle: id });
      expect(s.players[0].credits).toBe(q.reward.credits ?? 0);
      expect(cargoUsed(x)).toBe(0);
      expect(resolveTurn(s, []).ships.length).toBe(ships + (q.reward.ship ? 1 : 0));
      expect(applyOrder(s, 0, accept)).toBe('Already done');
    });
  });
});

describe('bots', () => {
  it('accept an alliance offer but never make one', () => {
    const s = game(3); s.turn = ALLIES_FROM;
    expect(botOrders(viewFor(s, 1), 1).some(o => o.t === 'pledge')).toBe(false);
    ok(s, 0, { t: 'pledge', to: 1, on: true });
    expect(botOrders(viewFor(s, 1), 1)).toContainEqual({ t: 'pledge', to: 0, on: true });
  });

  for (const n of [2, 4, 6]) it(`finish games with ${n} players using only legal orders`, () => {
    for (let seed = 1; seed <= 5; seed++) {
      let s = game(n, seed);
      while (!s.winners) {
        expect(s.turn).toBeLessThanOrEqual(TURN_LIMIT);
        const orders = s.players.map(p => botOrders(viewFor(s, p.id), p.id)), real = clone(s);
        orders.forEach((list, id) => list.forEach(o => ok(real, id, o)));
        s = resolveTurn(s, orders);
      }
      expect(s.winners.length).toBeGreaterThan(0);
    }
  }, 60000);
});

it('a tiny colony still accepts unloaded minerals', () => {
  const s = newGame({ seed: 5, players: [{ name: 'A', isBot: false }, { name: 'B', isBot: true }] });
  const home = s.planets.find(p => p.owner === 0)!, ship = s.ships.find(x => x.owner === 0 && x.type === 'freighter')!;
  home.colonists = 5; ship.metals.iron = 20;
  expect(applyOrder(s, 0, { t: 'transfer', ship: ship.id, metals: { iron: -20 }, colonists: 0 })).toBeNull();
  expect(applyOrder(s, 0, { t: 'transfer', ship: ship.id, metals: {}, colonists: 1 })).not.toBeNull();
});

it('team games: partners are allied for good and win together', () => {
  const players = Array.from({ length: 6 }, (_, i) => ({ name: 'P' + i, isBot: true }));
  for (let seed = 1; seed <= 3; seed++) {
    let s = newGame({ seed, players, teams: true });
    expect(allied(s, 0, 1) && allied(s, 2, 3) && allied(s, 4, 5)).toBe(true);
    expect(applyOrder(s, 0, { t: 'pledge', to: 1, on: false })).not.toBeNull();
    while (!s.winners) s = resolveTurn(s, s.players.map(p => p.alive ? botOrders(viewFor(s, p.id), p.id) : []));
    expect(s.winners).toHaveLength(2);
    expect(s.winners[0] >> 1).toBe(s.winners[1] >> 1);
  }
});

it('engines and weapons change speed, fuel, price and damage', () => {
  const s = game(), p = home(s, 0);
  Object.assign(p.metals, { iron: 999, titanium: 999, cobalt: 999 }); s.players[0].credits = 9999;
  ok(s, 0, { t: 'ship', planet: p.id, ship: 'frigate', engine: 'sprint', weapon: 'cannon' });
  const made = resolveTurn(s, []).ships.find(x => x.type === 'frigate')!, plain = { ...made, engine: 'standard' as const };
  expect(made).toMatchObject({ engine: 'sprint', weapon: 'cannon' });
  expect(speedOf(made)).toBeGreaterThan(speedOf(plain));
  expect(burnOf(made)).toBeGreaterThan(burnOf(plain));
  expect(applyOrder(s, 0, { t: 'ship', planet: p.id, ship: 'frigate', engine: 'constructor' as never })).not.toBeNull();
});

it('natives resist small landings and join bigger ones', () => {
  for (const [colonists, owner] of [[50, null], [80, 0]] as const) {
    const s = game(), x = ship(s, 0), p = nearestFree(s, x);
    p.colonists = 120; park(x, p); x.colonists = colonists;
    expect(resolveTurn(s, [[{ t: 'move', ship: x.id, dest: p.id, land: true }]]).planets.find(q => q.id === p.id)!.owner).toBe(owner);
  }
});
it('small colonies do not count, and the leader has to hold on', () => {
  let s = game();
  const free = s.planets.filter(p => p.owner === null && !p.uncle);
  for (const p of free) Object.assign(p, { owner: 0, colonists: 40 });
  expect(resolveTurn(s, []).lead).toBeNull();
  for (const p of free) p.colonists = 100;
  for (let i = 1; i <= HOLD; i++) { s = resolveTurn(s, []); expect(s.winners).toBeNull(); expect(s.lead).toMatchObject({ ids: [0], turns: i }); }
  expect(resolveTurn(s, []).winners).toEqual([0]);
});
describe('Dr. Babsi', () => {
  const withBabsi = (n = 3) => { let s = game(n, 3); s.turn = BOSS_FROM - 1; return resolveTurn(s, []); };
  it('arrives, visits the leader and lets nobody else fight there', () => {
    const s = withBabsi(); expect(s.boss).toBeTruthy();
    const p = home(s, 1), x = ship(s, 0), free = nearestFree(s, x); Object.assign(free, { owner: 1, colonists: 300 });
    s.boss!.target = p.id; p.colonists = 1000; Object.assign(park(x, p), { type: 'frigate', hp: 80 });
    const next = resolveTurn(s, []);
    expect(next.boss!.at).toBe(p.id);
    expect(next.planets.find(q => q.id === p.id)!.colonists).toBe(636); // 1000, 40% in bed, then 6% growth
    expect(next.boss!.damage[0]).toBeGreaterThan(0);
    expect(next.news.some(n => n.text.startsWith('Battle at ' + p.name))).toBe(false);
  });
  it('goes to somebody else after a dinner promise, and dinners get more expensive', () => {
    const s = withBabsi(); s.boss!.target = home(s, 1).id; s.players[1].credits = 1000;
    ok(s, 1, { t: 'dinner' }); expect(s.players[1].credits).toBe(850);
    expect(applyOrder(s, 1, { t: 'dinner' })).toMatch(/dinner/);
    let next = s;
    for (let i = 0; i < 3; i++) { next = resolveTurn(next, []); expect(next.planets.find(p => p.id === next.boss!.at)!.owner).not.toBe(1); }
    ok(next, 1, { t: 'dinner' }); expect(next.boss!.dinners[1]).toBe(2);
  });
  it('can be beaten by two players together, who are then rewarded', () => {
    let s = withBabsi(4); const p = home(s, 2); s.boss!.target = p.id;
    for (const o of [0, 0, 0, 0, 1, 1, 1]) { const x = clone(s).ships.find(y => y.owner === o)!; s.ships.push(Object.assign(park(x, p), { id: s.nextId++, type: 'cruiser', weapon: 'torpedo', hp: SHIPS.cruiser.hull })); }
    const before = s.players.map(q => q.credits);
    for (let i = 0; i < 3 && s.boss; i++) { s.boss.target = p.id; s.boss.calm = s.boss.calm.map(() => 0); s = resolveTurn(s, []); }
    expect(s.boss).toBeNull();
    expect(s.players[0].credits).toBeGreaterThan(before[0] + 600); expect(s.players[1].credits).toBeGreaterThan(before[1] + 200);
    expect(resolveTurn(s, []).boss).toBeNull(); // She does not come back.
  });
});
it('gives every planet its own name, even on the biggest map', () => {
  const names = game(6).planets.map(p => p.name);
  expect(names.every(n => typeof n === 'string')).toBe(true); expect(new Set(names).size).toBe(names.length); expect(names.length).toBe(69);
});
it('helpers need a visit, do their job and then rest', () => {
  let s = game(); const p = home(s, 0), uncle = s.planets.find(q => q.uncle === 'micke')!;
  expect(applyOrder(s, 0, { t: 'hire', who: 'fizz' })).toMatch(/ship/);
  park(ship(s, 0), uncle); ok(s, 0, { t: 'hire', who: 'fizz' });
  expect(p.defense).toBe(9); expect(applyOrder(s, 0, { t: 'hire', who: 'fizz' })).toMatch(/tired/);
  park(ship(s, 0), s.planets.find(q => q.uncle === 'florian')!); ok(s, 0, { t: 'hire', who: 'hook' });
  const iron = home(s, 1).metals.iron; s = resolveTurn(s, []);
  expect(home(s, 1).metals.iron).toBeLessThan(iron); expect(viewFor(s, 1).hired).toEqual([]);
  park(ship(s, 0), s.planets.find(q => q.uncle === 'stefan')!); s.players[0].credits = 500;
  ok(s, 0, { t: 'hire', who: 'scoop' }); s = resolveTurn(s, []);
  expect(viewFor(s, 0).planets.every(q => q.colonists >= 0)).toBe(true); expect(viewFor(s, 1).planets.some(q => q.colonists < 0)).toBe(true);
});
it('Big P gets more expensive, needs rest, and is mostly right', () => {
  const g = game(3, 5), pile = home(g, 0).metals; pile.iron = 900;
  const t = clone(g), before = t.players[0].credits, metal = metalSum(home(t, 0).metals);
  ok(t, 0, { t: 'seer', pay: 'credits' }); expect(t.players[0].credits).toBe(before - 40);
  expect(applyOrder(t, 0, { t: 'seer', pay: 'metal', rival: 1 })).toMatch(/resting until turn 5/);
  ok(t, 1, { t: 'seer', pay: 'credits', rival: 0 });
  t.turn = 4; expect(applyOrder(t, 0, { t: 'seer', pay: 'credits' })).toMatch(/resting/);
  t.turn = 5; expect(applyOrder(t, 0, { t: 'seer', pay: 'credits', rival: 0 })).toMatch(/rivals/);
  ok(t, 0, { t: 'seer', pay: 'metal', rival: 1 }); expect(metalSum(home(t, 0).metals)).toBe(metal - 450);
  expect(viewFor(t, 0).asked).toHaveLength(2); expect(viewFor(t, 2).asked).toHaveLength(0);

  let seen = 0, lines = 0, wrong = 0;
  for (let seed = 1; seed <= 12; seed++) for (let s = game(3, seed), i = 0; i < 14; i++) {
    const orders = s.players.map(p => botOrders(viewFor(s, p.id), p.id)), truth = foresee(s, 0, 1, orders[1], 0), told = foresee(s, 0, 1, orders[1]), after = resolveTurn(s, orders);
    expect(told).toHaveLength(truth.length); expect(foresee(s, 0, 1, orders[1])).toEqual(told);
    lines += told.length; wrong += told.filter(v => !truth.some(w => w.text === v.text)).length;
    for (const v of truth) { const m = v.text.match(/^Warships are flying to (.+): \d+\. Turns until then: 1\./); if (!m) continue; seen++;
      const to = after.planets.find(p => p.name === m[1])!; expect(after.ships.some(x => x.owner === 1 && x.at === to.id) || after.news.some(n => n.planet === to.id)).toBe(true); }
    s = after;
  }
  expect(seen).toBeGreaterThan(0); expect(wrong / lines).toBeGreaterThan(.15); expect(wrong / lines).toBeLessThan(.35);
});

it('teams of three start side by side, stay allied and win together', () => {
  const players = Array.from({ length: 6 }, (_, i) => ({ name: 'P' + i, isBot: true }));
  expect(() => newGame({ seed: 1, players: players.slice(0, 4), teams: true, teamSize: 3 })).toThrow();
  let s = newGame({ seed: 5, players, teams: true, teamSize: 3 });
  for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) expect(allied(s, a, b)).toBe(Math.floor(a / 3) === Math.floor(b / 3));
  while (!s.winners) s = resolveTurn(s, s.players.map(p => p.alive ? botOrders(viewFor(s, p.id), p.id) : []));
  expect([[0, 1, 2], [3, 4, 5]]).toContainEqual(s.winners);
});
