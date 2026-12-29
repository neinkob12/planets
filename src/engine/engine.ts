// Rules engine. No browser or server code in here, so both can run it.
import { HELPERS } from '../content/helpers.ts';
import { UNCLES } from '../content/uncles.ts';
import { ALLIES_FROM, ALLY_EXTRA, buildCost, burnOf, COLORS, ENGINES, HELPER_REST, HELPER_TURNS, HOLD, MAX_COLONISTS, MAX_DEFENSE, MAX_MINES, METALS, metalSum, MIN_COLONY, noMetal, PLANETS_EACH, SEER, SEER_RAISE, SEER_REST, shipCost, SHIPS, speedOf, TURN_LIMIT, VISION, WEAPONS, WIN_SHARE } from './data.ts';
import { bossCare, bossFight, bossMove, bossPlan, dinner } from './boss.ts';
import type { Cost } from './data.ts';
import type { Design, GameState, HelperId, Metals, News, Order, Planet, Ship, ShipType, UncleId } from './types.ts';

const UNCLE_IDS: UncleId[] = ['micke', 'stefan', 'florian'];
const PLANET_NAMES = 'Arvo,Brix,Calder,Dromo,Ekho,Fenn,Galt,Hollis,Ixion,Juno Reach,Kestrel,Lumen,Mirra,Nox,Orrin,Pell,Quill,Rusk,Sable,Tarn,Umber,Vesk,Wyn,Xanth,Yarrow,Zephyr,Ashfall,Bramble,Cinder,Dusk,Ember,Frost,Gravel,Haven,Ivory,Jasper,Kelp,Lantern,Marrow,Nettle,Onyx,Pebble,Amber,Basalt,Cobble,Drift,Echo Bay,Flint,Garnet,Hazel,Indigo,Juniper,Koral,Lichen,Moss,Nimbus,Opal,Pumice,Quarry,Ridge,Saffron,Thistle,Ulla,Velvet,Willow,Yonder,Zinnia,Anvil,Birch,Clover,Dune,Elm,Fjord,Glade,Heron'.split(',');

/** Seeded random, stored in the state so every turn can be replayed. */
export function rand(s: GameState): number {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = <T>(s: GameState, a: T[]): T => a[Math.floor(rand(s) * a.length)];
export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
export const clone = (s: GameState): GameState => structuredClone(s);
export const planetById = (s: GameState, id: number) => s.planets.find(p => p.id === id);
export const shipById = (s: GameState, id: number) => s.ships.find(p => p.id === id);
export const allied = (s: GameState, a: number, b: number) =>
  a === b || (s.pledges[a].includes(b) && s.pledges[b].includes(a));
export const fuelNeeded = (ship: Ship, to: { x: number; y: number }) => Math.ceil(dist(ship, to) / 10 * burnOf(ship));
export const turnsNeeded = (ship: Ship, to: { x: number; y: number }) => Math.ceil(dist(ship, to) / speedOf(ship));
export const cargoUsed = (ship: Ship) => metalSum(ship.metals) + ship.colonists;
export const income = (p: Planet) => Math.floor(p.colonists / 12);
/** A helper with a lasting effect is still busy for this player. */
export const helping = (s: GameState, who: HelperId, player: number) => !!s.hired?.some(h => h.who === who && h.player === player && s.turn < h.from + HELPER_TURNS);
/** Credits a player earns per turn. */
export const taxes = (s: GameState, id: number) => s.planets.reduce((n, p) => n + (p.owner === id ? income(p) : 0), 0) * (helping(s, 'inky', id) ? 2 : 1);
/** The last turn in which a helper still rests, or null when he can be hired. */
export const restsUntil = (s: GameState, who: HelperId, player: number) => { const h = s.hired?.find(h => h.who === who && h.player === player && s.turn < h.from + HELPER_REST); return h ? h.from + HELPER_REST : null; };
export const planetCount = (s: GameState, id: number) => s.planets.filter(p => p.owner === id).length;
/** Planets needed for victory. Pairs that formed during the game need more than one player alone. */
export const winTarget = (s: GameState, side = 1) =>
  Math.ceil(s.planets.filter(p => !p.uncle).length * (WIN_SHARE[s.teams ? s.players.length / (s.teamSize ?? 2) : s.players.length] + (!s.teams && side > 1 ? ALLY_EXTRA : 0)));
const countScores = (s: GameState) => s.players.map(p => s.planets.filter(q => q.owner === p.id && q.colonists >= MIN_COLONY).length);
/** Colonists that must land to take a planet. */
export const troopsNeeded = (p: Planet) => Math.floor(p.colonists * 0.5 * (p.owner === null ? 1 : 1 + p.defense * 0.15)) + 1;
/** Everybody on this player's side, including the player. */
export const sideOf = (s: GameState, id: number) => s.players.filter(q => q.alive && allied(s, id, q.id)).map(q => q.id);

/** Everybody in the same fixed team, including the player. */
export const teamOf = (id: number, size = 2) => { const first = id - id % size; return Array.from({ length: size }, (_, i) => first + i); };

export function newGame(opts: { players: { name: string; isBot: boolean }[]; seed: number; teams?: boolean; teamSize?: 2 | 3 }): GameState {
  const n = opts.players.length, size = opts.teamSize ?? 2;
  if (n < 2 || n > 6) throw new Error('A game needs 2 to 6 players');
  if (opts.teams && (n % size || n < 2 * size)) throw new Error('Teams need 4 or 6 players');
  // The map grows with the number of players, so distances stay the same.
  const total = 3 + n * PLANETS_EACH, width = Math.round(Math.sqrt(total * 26000 * 1.5) / 50) * 50, height = Math.round(width / 1.5 / 50) * 50;
  const s: GameState = {
    version: 3, turn: 1, seed: opts.seed | 0, nextId: 1, width, height,
    players: opts.players.map((p, id) => ({ id, name: p.name, isBot: p.isBot, color: COLORS[id], credits: 400, alive: true })),
    planets: [], ships: [], pledges: opts.players.map((_, id) => opts.teams ? teamOf(id, size).filter(i => i !== id) : []), quests: [], completed: opts.players.map(() => []), news: [], gifts: [], winners: null, scores: [], lead: null, teams: !!opts.teams, ...(opts.teams && size !== 2 ? { teamSize: size } : {}),
  };
  const names = [...PLANET_NAMES], roll = (from: number, to: number) => from + Math.floor(rand(s) * (to - from + 1));
  // Most planets are good at one metal and poor at the others, so hauling and trading matter.
  const richness = (): Metals => { const m = { iron: roll(1, 2), titanium: roll(0, 1), cobalt: roll(0, 1) }; m[pick(s, METALS)] += roll(2, 3); return m; };
  const add = (x: number, y: number, extra: Partial<Planet> = {}): Planet => {
    const p: Planet = {
      id: s.nextId++, name: names.splice(Math.floor(rand(s) * names.length), 1)[0], x: Math.round(x), y: Math.round(y),
      owner: null, colonists: 0, metals: { iron: roll(20, 80), titanium: roll(5, 50), cobalt: roll(5, 50) }, fuel: roll(40, 120), mines: 0, defense: 0,
      shipyard: false, rates: richness(), fuelRate: roll(2, 5), building: null, uncle: null, ...extra,
    };
    s.planets.push(p);
    return p;
  };
  const cx = s.width / 2, cy = s.height / 2, spin = rand(s) * Math.PI * 2;
  const seats = opts.players.map((_, i) => i);
  for (let i = seats.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]]; }
  // Teammates start next to each other.
  if (opts.teams) seats.sort((a, b) => a - b);
  seats.forEach((owner, i) => {
    const a = spin + (i / n) * Math.PI * 2;
    const home = add(cx + Math.cos(a) * width * 0.39, cy + Math.sin(a) * height * 0.375,
      { owner, colonists: 900, metals: { iron: 160, titanium: 60, cobalt: 70 }, fuel: 200, mines: 6, defense: 6, shipyard: true, rates: { iron: 3, titanium: 1, cobalt: 1 }, fuelRate: 4 });
    // Every home gets two neighbours close by, so nobody starts stranded.
    for (const side of [-1, 1]) {
      const inward = Math.atan2(cy - home.y, cx - home.x) + side * 0.65;
      add(home.x + Math.cos(inward) * 110, home.y + Math.sin(inward) * 110);
    }
    spawnShip(s, home, basic('freighter')); spawnShip(s, home, basic('freighter')); spawnShip(s, home, basic('scout'));
  });
  UNCLE_IDS.forEach((id, i) => {
    const a = spin + (i / 3) * Math.PI * 2 + 0.5;
    add(cx + Math.cos(a) * 120, cy + Math.sin(a) * 100, { uncle: id, name: UNCLES[id].planet, metals: noMetal(), fuel: 0, rates: noMetal(), fuelRate: 0 });
  });
  for (let tries = 0, gap = 85; s.planets.length < total && tries < 6000; tries++) {
    if (tries % 1000 === 999) gap -= 8;
    const at = { x: 50 + rand(s) * (s.width - 100), y: 50 + rand(s) * (s.height - 100) };
    if (s.planets.every(p => dist(p, at) > gap)) {
      // Two of three planets out there are inhabited. The natives resist, but join whoever wins.
      const p = add(at.x, at.y);
      if (rand(s) < 0.67) p.colonists = roll(4, 20) * 10;
    }
  }
  s.scores = countScores(s);
  s.news.push({ kind: 'info', to: null, text: 'The galaxy is open for business. Load colonists and claim your first planet.' });
  return s;
}

const basic = (ship: ShipType): Design => ({ ship, engine: 'standard', weapon: 'laser' });
function spawnShip(s: GameState, p: Planet, { ship: type, engine, weapon }: Design, owner = p.owner!): Ship {
  const id = s.nextId++;
  const ship: Ship = { id, owner, type, engine, weapon, name: `${SHIPS[type].label} ${id}`, x: p.x, y: p.y, at: p.id, dest: null, land: false, hp: SHIPS[type].hull, fuel: SHIPS[type].tank, metals: noMetal(), colonists: 0 };
  s.ships.push(ship);
  return ship;
}

/** Applies one order for a player. Changes the state, or returns the reason it is not allowed. */
export function applyOrder(s: GameState, me: number, o: Order): string | null {
  const player = s.players[me];
  if (!player?.alive || s.winners) return 'You are not in this game anymore';
  const myPlanet = (id: number) => { const p = planetById(s, id); return p?.owner === me ? p : undefined; };
  const myShip = (id: number) => { const x = shipById(s, id); return x?.owner === me ? x : undefined; };
  switch (o.t) {
    case 'move': {
      const ship = myShip(o.ship); if (!ship) return 'Not your ship';
      if (o.dest === null) { ship.dest = null; ship.land = false; return null; }
      const to = planetById(s, o.dest); if (!to) return 'Unknown planet';
      if (o.land && to.uncle) return 'You cannot settle on an uncle';
      if (o.land && ship.colonists <= 0) return 'No colonists on board';
      if (fuelNeeded(ship, to) > ship.fuel) return `Not enough fuel: needs ${fuelNeeded(ship, to)}, has ${Math.floor(ship.fuel)}`;
      ship.dest = ship.at === to.id ? null : to.id; ship.land = !!o.land;
      return null;
    }
    case 'transfer': {
      const ship = myShip(o.ship); if (!ship) return 'Not your ship';
      const p = ship.at === null ? undefined : myPlanet(ship.at); if (!p) return 'The ship must orbit your own planet';
      const load: Metals = { iron: o.metals?.iron ?? 0, titanium: o.metals?.titanium ?? 0, cobalt: o.metals?.cobalt ?? 0 };
      if (![...Object.values(load), o.colonists].every(Number.isInteger)) return 'Whole numbers only';
      for (const m of METALS) if (load[m] > p.metals[m] || -load[m] > ship.metals[m]) return `Not enough ${m}`;
      if ((o.colonists > 0 && o.colonists > p.colonists - 10) || -o.colonists > ship.colonists) return 'Not enough colonists (10 must stay)';
      if (cargoUsed(ship) + metalSum(load) + o.colonists > SHIPS[ship.type].cargo) return 'Cargo hold is full';
      for (const m of METALS) { ship.metals[m] += load[m]; p.metals[m] -= load[m]; }
      ship.colonists += o.colonists; p.colonists -= o.colonists;
      if (ship.colonists === 0) ship.land = false;
      return null;
    }
    case 'build': {
      const p = myPlanet(o.planet); if (!p) return 'Not your planet';
      if (!['mine', 'defense', 'shipyard'].includes(o.kind)) return 'Unknown building';
      if (o.kind === 'mine' && p.mines >= MAX_MINES) return 'Mines are maxed out';
      if (o.kind === 'defense' && p.defense >= MAX_DEFENSE) return 'Defense is maxed out';
      if (o.kind === 'shipyard' && p.shipyard) return 'Already has a shipyard';
      const c = buildCost(o.kind, o.kind === 'mine' ? p.mines : p.defense);
      const err = pay(s, me, p, c); if (err) return err;
      if (o.kind === 'mine') p.mines++; else if (o.kind === 'defense') p.defense++; else p.shipyard = true;
      return null;
    }
    case 'ship': {
      const p = myPlanet(o.planet); if (!p) return 'Not your planet';
      if (!Object.hasOwn(SHIPS, o.ship)) return 'Unknown ship';
      if (!p.shipyard) return 'Needs a shipyard';
      if (p.building) return 'The shipyard is busy this turn';
      const design: Design = { ship: o.ship, engine: o.engine ?? 'standard', weapon: o.weapon ?? 'laser' };
      if (!Object.hasOwn(ENGINES, design.engine) || !Object.hasOwn(WEAPONS, design.weapon)) return 'Unknown part';
      const err = pay(s, me, p, shipCost(design)); if (err) return err;
      p.building = design;
      return null;
    }
    case 'pledge': {
      if (s.teams) return 'Teams are fixed in this game';
      if (!Number.isInteger(o.to) || o.to === me || !s.players[o.to]?.alive) return 'Unknown player';
      if (o.on && s.turn < ALLIES_FROM) return `Alliances are possible from turn ${ALLIES_FROM}`;
      if (o.on && s.pledges[me].some(id => id !== o.to && allied(s, me, id))) return 'You can only have one ally';
      // One open offer at a time keeps alliances to pairs.
      s.pledges[me] = o.on ? [o.to] : s.pledges[me].filter(x => x !== o.to);
      return null;
    }
    case 'hire': {
      if (!Object.hasOwn(HELPERS, o.who)) return 'Unknown helper';
      const h = HELPERS[o.who];
      if (!visiting(s, me, h.uncle).length) return 'You need a ship at his planet';
      if (restsUntil(s, o.who, me)) return `${h.name} is still tired`;
      if (player.credits < h.cost) return `Needs ${h.cost} credits`;
      player.credits -= h.cost;
      s.hired = [...(s.hired ?? []).filter(x => x.who !== o.who || x.player !== me), { who: o.who, player: me, from: s.turn }];
      const mine = s.planets.filter(p => p.owner === me);
      if (o.who === 'fizz') for (const p of mine) p.defense = Math.max(p.defense, Math.min(MAX_DEFENSE, p.defense + 3));
      if (o.who === 'shake') for (const p of mine) p.colonists = Math.min(MAX_COLONISTS, p.colonists + 40);
      if (o.who === 'patch') for (const x of s.ships) if (x.owner === me) { x.hp = SHIPS[x.type].hull; x.fuel = SHIPS[x.type].tank; }
      return null; // Scoop, Inky and Hook do their work when the turn ends.
    }
    case 'dinner': return dinner(s, me);
    case 'seer': {
      if (o.rival !== undefined && (!s.players[o.rival]?.alive || allied(s, me, o.rival))) return 'Big P only talks about living rivals';
      const rest = seerRests(s, me); if (rest) return `Big P is resting until turn ${rest}`;
      const price = seerPrice(s, me, o.rival === undefined ? 'tips' : 'rival'), sold = () => { (s.asked ??= []).push({ player: me, turn: s.turn }); return null; };
      if (o.pay === 'credits') {
        if (player.credits < price.credits) return `Needs ${price.credits} credits`;
        player.credits -= price.credits; return sold();
      }
      // Metal comes from the planet that has the most, starting with the biggest pile.
      const rich = s.planets.filter(p => p.owner === me).sort((a, b) => metalSum(b.metals) - metalSum(a.metals) || a.id - b.id)[0];
      if (!rich || metalSum(rich.metals) < price.metal) return `Needs ${price.metal} tons of metal on one planet`;
      let due = price.metal;
      for (const m of [...METALS].sort((a, b) => rich.metals[b] - rich.metals[a])) { const n = Math.min(due, rich.metals[m]); rich.metals[m] -= n; due -= n; }
      return sold();
    }
    case 'acceptQuest': {
      if (!Object.hasOwn(UNCLES, o.uncle)) return 'Unknown uncle';
      const q = Number.isInteger(o.quest) ? UNCLES[o.uncle].quests[o.quest] : undefined; if (!q) return 'Unknown quest';
      if (!visiting(s, me, o.uncle).length) return 'You need a ship at his planet';
      if (s.quests.some(x => x.player === me && x.uncle === o.uncle)) return 'Finish his current quest first';
      if (s.completed[me].includes(`${o.uncle}:${o.quest}`)) return 'Already done';
      s.quests.push({ player: me, uncle: o.uncle, quest: o.quest, deadline: s.turn + q.turns });
      return null;
    }
    case 'deliverQuest': {
      const a = s.quests.find(x => x.player === me && x.uncle === o.uncle); if (!a) return 'No quest from him';
      const here = visiting(s, me, o.uncle); if (!here.length) return 'You need a ship at his planet';
      const q = UNCLES[o.uncle].quests[a.quest];
      const what = q.need.resource;
      let left = q.need.amount;
      if (what === 'credits') {
        if (player.credits < left) return `You need ${left} credits`;
        player.credits -= left;
      } else {
        if (here.reduce((n, x) => n + x.metals[what], 0) < left) return `Bring ${left} ${what} in your cargo hold`;
        for (const x of here) { const take = Math.min(left, x.metals[what]); x.metals[what] -= take; left -= take; }
      }
      player.credits += q.reward.credits ?? 0;
      if (q.reward.ship) s.gifts.push({ owner: me, ship: q.reward.ship, planet: here[0].at! });
      s.quests = s.quests.filter(x => x !== a);
      s.completed[me].push(`${o.uncle}:${a.quest}`);
      return null;
    }
    default: return 'Unknown order';
  }
}
function pay(s: GameState, me: number, p: Planet, c: Cost): string | null {
  if (s.players[me].credits < c.credits) return `Needs ${c.credits} credits`;
  for (const m of METALS) if (p.metals[m] < c[m]) return `Needs ${c[m]} ${m} on ${p.name}`;
  s.players[me].credits -= c.credits;
  for (const m of METALS) p.metals[m] -= c[m];
  return null;
}
/** A player's ships orbiting the given uncle. */
export function visiting(s: GameState, me: number, uncle: UncleId): Ship[] {
  const home = s.planets.find(p => p.uncle === uncle);
  return s.ships.filter(x => x.owner === me && home && x.at === home.id);
}

/** Runs a full turn. orders[playerId] is that player's list. Returns a new state. */
export function resolveTurn(prev: GameState, orders: Order[][]): GameState {
  const s = clone(prev);
  if (s.winners) return s;
  s.news = [];
  const wasAllied = (a: number, b: number) => allied(prev, a, b);
  s.players.forEach(p => (orders[p.id] ?? []).forEach(o => applyOrder(s, p.id, o)));
  for (const a of s.players) for (const b of s.players) if (a.id < b.id) {
    const now = allied(s, a.id, b.id);
    if (now && !wasAllied(a.id, b.id)) s.news.push({ kind: 'diplomacy', to: null, text: `${a.name} and ${b.name} are now allies.` });
    if (!now && wasAllied(a.id, b.id)) s.news.push({ kind: 'diplomacy', to: null, text: `The alliance between ${a.name} and ${b.name} is over.` });
    if (!now) for (const [from, to] of [[a, b], [b, a]])
      if (s.pledges[from.id].includes(to.id) && !prev.pledges[from.id].includes(to.id))
        s.news.push({ kind: 'diplomacy', to: [to.id], text: `${from.name} offers you an alliance.` });
  }
  for (const h of s.hired ?? []) if (h.who === 'hook' && h.from === s.turn) sneak(s, h.player);
  move(s);
  // Where Dr. Babsi is, nobody dares to fight each other.
  const visited = bossMove(s);
  for (const p of s.planets) if (!p.uncle) { if (p === visited) bossFight(s, p); else fight(s, p); }
  landings(s);
  if (visited && s.boss) bossCare(s, visited);
  produce(s);
  uncleEvents(s);
  for (const q of s.quests.filter(q => s.turn >= q.deadline))
    s.news.push({ kind: 'uncle', uncle: q.uncle, to: [q.player], text: `${UNCLES[q.uncle].name} got tired of waiting. Quest failed: ${UNCLES[q.uncle].quests[q.quest].title}.` });
  s.quests = s.quests.filter(q => s.turn < q.deadline);
  finish(s);
  bossPlan(s);
  s.turn++;
  return s;
}

/** Hook takes half of the metal from the richest rival planet. */
function sneak(s: GameState, me: number) {
  const rich = s.planets.filter(p => p.owner !== null && !allied(s, me, p.owner)).sort((a, b) => metalSum(b.metals) - metalSum(a.metals))[0];
  const main = s.planets.filter(p => p.owner === me).sort((a, b) => Number(b.shipyard) - Number(a.shipyard) || b.colonists - a.colonists)[0];
  if (!rich || !main) return;
  let sum = 0;
  for (const m of METALS) { const n = Math.min(80, Math.floor(rich.metals[m] / 2)); rich.metals[m] -= n; main.metals[m] += n; sum += n; }
  s.news.push({ kind: 'info', to: [me], planet: main.id, text: `Hook brought ${sum} tons of metal from ${rich.name} to ${main.name}.` });
  s.news.push({ kind: 'info', to: [rich.owner!], planet: rich.id, text: `Somebody sneaked ${sum} tons of metal out of ${rich.name}. A tiny hook was found at the scene.` });
}

function move(s: GameState) {
  for (const ship of s.ships) {
    if (ship.dest === null) continue;
    const to = planetById(s, ship.dest)!, d = dist(ship, to), step = Math.min(d, speedOf(ship));
    ship.at = null;
    ship.fuel = Math.max(0, ship.fuel - step / 10 * burnOf(ship));
    if (step >= d) { ship.x = to.x; ship.y = to.y; ship.at = to.id; ship.dest = null; }
    else { ship.x += (to.x - ship.x) / d * step; ship.y += (to.y - ship.y) / d * step; }
  }
}

function fight(s: GameState, p: Planet) {
  const inOrbit = () => s.ships.filter(x => x.at === p.id && x.hp > 0);
  const start = inOrbit();
  const sides = new Set(start.map(x => x.owner)); if (p.owner !== null) sides.add(p.owner);
  const ids = [...sides];
  if (!ids.some(a => ids.some(b => !allied(s, a, b)))) return;
  if (!start.some(x => SHIPS[x.type].attack > 0) && p.defense === 0) return;
  const before = p.defense;
  for (let round = 0; round < 5; round++) {
    const ships = inOrbit(), hits: { ship: Ship | null; dmg: number }[] = [];
    const shoot = (owner: number, power: number, from?: Ship) => {
      const targets: (Ship | null)[] = ships.filter(x => !allied(s, owner, x.owner));
      if (p.owner !== null && !allied(s, owner, p.owner) && p.defense > 0) targets.push(null);
      if (!targets.length || power <= 0) return;
      const ship = pick(s, targets), w = from && WEAPONS[from.weapon];
      hits.push({ ship, dmg: power * (0.7 + rand(s) * 0.6) * (!w ? 1 : !ship ? w.planet : SHIPS[ship.type].big ? w.big : w.small) });
    };
    for (const x of ships) shoot(x.owner, SHIPS[x.type].attack, x);
    if (p.owner !== null) for (let i = 0; i < p.defense; i += 4) shoot(p.owner, Math.min(4, p.defense - i) * 4);
    if (!hits.length) break;
    // All shots land together, so firing order gives no advantage.
    for (const h of hits) if (h.ship) h.ship.hp -= h.dmg; else p.defense = Math.max(0, p.defense - h.dmg / 15);
  }
  p.defense = Math.floor(p.defense);
  const lost = start.filter(x => x.hp <= 0);
  s.ships = s.ships.filter(x => x.hp > 0);
  const parts = ids.map(id => {
    const n = lost.filter(x => x.owner === id).length;
    return n === 1 ? `${s.players[id].name} lost 1 ship` : `${s.players[id].name} lost ${n} ships`;
  });
  if (p.defense < before) parts.push(`defenses fell from ${before} to ${p.defense}`);
  else if (before) parts.push(`defense level ${before} held`);
  s.news.push({ kind: 'battle', to: ids, planet: p.id, text: `Battle at ${p.name}: ${parts.join(', ')}.` });
}

function landings(s: GameState) {
  for (const p of s.planets) {
    const troops = new Map<number, number>();
    for (const x of s.ships) if (x.land && x.at === p.id) {
      if (!p.uncle) { troops.set(x.owner, (troops.get(x.owner) ?? 0) + x.colonists); x.colonists = 0; }
      x.land = false;
    }
    // Biggest force lands first; ties are broken at random.
    const order = [...troops].map(t => ({ id: t[0], n: t[1], r: rand(s) })).sort((a, b) => b.n - a.n || a.r - b.r);
    for (const { id, n } of order) {
      if (n <= 0) continue;
      if (p.owner === null) {
        const natives = p.colonists;
        if (n <= natives * 0.5) {
          p.colonists = Math.round(natives - n * 0.5);
          s.news.push({ kind: 'conquest', to: [id], planet: p.id, text: `The natives of ${p.name} chased your ${n} colonists away.` });
          continue;
        }
        p.owner = id; p.colonists = n; p.mines = Math.max(p.mines, 1); p.defense = 1;
        s.news.push({ kind: 'colony', to: null, planet: p.id, text: natives ? `${s.players[id].name} settled ${p.name} after winning over the natives.` : `${s.players[id].name} settled ${p.name}.` });
      } else if (allied(s, p.owner, id)) {
        p.colonists = Math.min(MAX_COLONISTS, p.colonists + n);
      } else {
        const old = s.players[p.owner], wall = 1 + p.defense * 0.15, defenders = p.colonists * 0.5 * wall;
        if (n > defenders) {
          p.owner = id; p.colonists = Math.max(1, Math.round(n - defenders)); p.building = null; p.defense = 0;
          s.news.push({ kind: 'conquest', to: null, planet: p.id, text: `${s.players[id].name} conquered ${p.name} from ${old.name}!` });
        } else {
          p.colonists = Math.max(1, Math.round(p.colonists - n / wall));
          s.news.push({ kind: 'conquest', to: [old.id, id], planet: p.id, text: `${old.name} beat back an invasion of ${p.name} by ${s.players[id].name}.` });
        }
      }
    }
  }
}

function produce(s: GameState) {
  for (const g of s.gifts) spawnShip(s, planetById(s, g.planet)!, basic(g.ship), g.owner);
  s.gifts = [];
  for (const p of s.players) if (p.alive) p.credits += taxes(s, p.id);
  for (const p of s.planets) {
    if (p.owner === null) continue;
    for (const m of METALS) p.metals[m] += p.mines * p.rates[m];
    p.fuel += p.mines * p.fuelRate;
    p.colonists = Math.min(MAX_COLONISTS, Math.ceil(p.colonists * 1.06));
    if (p.building) {
      const x = spawnShip(s, p, p.building);
      s.news.push({ kind: 'info', to: [p.owner], planet: p.id, text: `${x.name} is ready at ${p.name}.` });
      p.building = null;
    }
  }
  for (const x of s.ships) {
    const spec = SHIPS[x.type], p = x.at === null ? undefined : planetById(s, x.at);
    if (p?.uncle) x.fuel = spec.tank; // Uncles always fill you up.
    else if (p && p.owner !== null && allied(s, x.owner, p.owner)) {
      const take = Math.min(spec.tank - x.fuel, p.fuel); x.fuel += take; p.fuel -= take;
      if (p.shipyard) x.hp = Math.min(spec.hull, x.hp + spec.hull * 0.3);
    } else x.fuel = Math.min(spec.tank, x.fuel + 3); // Solar trickle, so nobody is stuck forever.
  }
}

/** Every third turn or so, one uncle bothers one player. */
function uncleEvents(s: GameState) {
  if (s.turn < 3 || rand(s) > 0.4 + s.players.length * 0.05) return;
  const victim = pick(s, s.players.filter(p => p.alive)), mine = s.planets.filter(p => p.owner === victim.id);
  if (!mine.length) return;
  const uncle = pick(s, UNCLE_IDS), p = pick(s, mine);
  let amount = 0;
  if (uncle === 'florian') { // Steals whatever there is most of.
    const m = [...METALS].sort((a, b) => p.metals[b] - p.metals[a])[0];
    amount = Math.min(120, Math.floor(p.metals[m] * 0.3)); p.metals[m] -= amount;
  } else if (uncle === 'micke') { // Collects protection money.
    amount = Math.min(150, Math.floor(victim.credits * 0.12)); victim.credits -= amount;
  } else { // Has a planet shelled.
    amount = Math.min(p.defense, 1 + Math.floor(rand(s) * 3)); p.defense -= amount;
  }
  if (amount <= 0) return;
  const text = pick(s, UNCLES[uncle].eventLines).replaceAll('{planet}', p.name).replaceAll('{amount}', String(amount));
  s.news.push({ kind: 'uncle', uncle, to: [victim.id], planet: p.id, text });
}

function finish(s: GameState) {
  for (const p of s.players) if (p.alive && planetCount(s, p.id) === 0 && !s.ships.some(x => x.owner === p.id && x.colonists > 0)) {
    p.alive = false; s.ships = s.ships.filter(x => x.owner !== p.id); s.quests = s.quests.filter(q => q.player !== p.id);
    s.pledges[p.id] = []; s.pledges = s.pledges.map(l => l.filter(x => x !== p.id));
    s.news.push({ kind: 'conquest', to: null, text: `${p.name} has been wiped out.` });
  }
  s.scores = countScores(s);
  const sides = s.players.filter(p => p.alive).map(p => sideOf(s, p.id));
  const size = (t: number[]) => t.reduce((n, id) => n + s.scores[id], 0);
  // More planets first, then more colonists as the tie-break.
  const people = (t: number[]) => s.planets.reduce((n, p) => n + (p.owner !== null && t.includes(p.owner) ? p.colonists : 0), 0);
  // At the end a pair only beats a single player when it is ahead per person.
  const rank = (t: number[]) => size(t) / (s.teams ? 1 : t.length);
  sides.sort((a, b) => rank(b) - rank(a) || people(b) - people(a));
  const best = sides[0] ?? [], rivals = s.players.some(p => p.alive && !best.includes(p.id));
  const win = (t: number[]) => {
    s.winners = s.teams && t.length ? teamOf(t[0], s.teamSize) : t;
    s.news.push({ kind: 'victory', to: null, text: `${s.winners.map(id => s.players[id].name).join(' and ')} won the galaxy!` });
  };
  if (!rivals || s.turn >= TURN_LIMIT) return win(best);
  // Enough planets is not enough: the leader has to hold them for a few turns while everybody attacks.
  const ahead = sides.filter(t => size(t) >= winTarget(s, t.length)).sort((a, b) => size(b) - size(a))[0];
  if (!ahead) { if (s.lead) s.news.push({ kind: 'victory', to: null, text: `${names(s, s.lead.ids)} lost the lead. The race is open again.` }); s.lead = null; return; }
  s.lead = { ids: ahead, turns: s.lead?.ids.join() === ahead.join() ? s.lead.turns + 1 : 1 };
  if (s.lead.turns > HOLD) return win(ahead);
  const left = HOLD + 1 - s.lead.turns;
  s.news.push({ kind: 'victory', to: null, text: left > 1 ? `${names(s, ahead)} will win in ${left} turns unless somebody takes planets away!` : `${names(s, ahead)} will win in 1 turn unless somebody takes planets away!` });
}
const names = (s: GameState, ids: number[]) => ids.map(id => s.players[id].name).join(' and ');

/** What a player may know: far away enemy ships and enemy planet details are removed. */
/** What Big P charges this player now. */
export function seerPrice(s: GameState, me: number, kind: 'tips' | 'rival') {
  const k = SEER_RAISE ** (s.asked?.filter(a => a.player === me).length ?? 0), up = (n: number) => Math.round(n * k / 5) * 5;
  return { credits: up(SEER[kind].credits), metal: up(SEER[kind].metal) };
}
/** The turn in which Big P is awake again, or 0 when he is ready. */
export function seerRests(s: GameState, me: number): number {
  const last = s.asked?.filter(a => a.player === me).at(-1)?.turn;
  return last !== undefined && s.turn <= last + SEER_REST ? last + SEER_REST + 1 : 0;
}
export function viewFor(full: GameState, me: number): GameState {
  const s = clone(full);
  const eyes = [...full.planets.filter(p => p.owner !== null && allied(full, me, p.owner)), ...full.ships.filter(x => allied(full, me, x.owner))];
  const reporter = full.hired?.some(h => h.who === 'scoop' && allied(full, me, h.player) && full.turn <= h.from + HELPER_TURNS);
  const sees = (o: { x: number; y: number }) => reporter || eyes.some(e => dist(e, o) <= VISION);
  s.ships = s.ships.filter(x => allied(full, me, x.owner) || sees(x));
  for (const x of s.ships) if (!allied(full, me, x.owner)) Object.assign(x, { dest: null, land: false, fuel: 0, metals: noMetal(), colonists: 0 });
  for (const p of s.planets) if (p.owner !== null && !allied(full, me, p.owner)) {
    p.metals = noMetal(); p.fuel = 0; p.building = null;
    if (!sees(p)) { p.colonists = -1; p.defense = -1; p.mines = -1; p.shipyard = false; } // -1 means unknown.
  }
  for (const p of s.players) if (p.id !== me) p.credits = -1;
  s.news = s.news.filter((n: News) => !n.to || n.to.includes(me));
  s.quests = s.quests.filter(q => q.player === me);
  s.pledges = s.pledges.map((l, i) => i === me ? l : l.filter(x => x === me || allied(full, i, x)));
  s.gifts = s.gifts.filter(g => g.owner === me);
  if (s.hired) s.hired = s.hired.filter(h => h.player === me);
  if (s.asked) s.asked = s.asked.filter(a => a.player === me);
  s.seed = 0;
  return s;
}
