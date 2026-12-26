// Rules engine. No browser or server code in here, so both can run it.
import { UNCLES } from '../content/uncles.ts';
import { buildCost, COLORS, MAX_COLONISTS, MAX_DEFENSE, MAX_MINES, SHIPS, TURN_LIMIT, VISION, WIN_SHARE } from './data.ts';
import type { GameState, News, Order, Planet, Ship, ShipType, UncleId } from './types.ts';

const UNCLE_IDS: UncleId[] = ['micke', 'stefan', 'florian'];
const PLANET_NAMES = 'Arvo,Brix,Calder,Dromo,Ekho,Fenn,Galt,Hollis,Ixion,Juno Reach,Kestrel,Lumen,Mirra,Nox,Orrin,Pell,Quill,Rusk,Sable,Tarn,Umber,Vesk,Wyn,Xanth,Yarrow,Zephyr,Ashfall,Bramble,Cinder,Dusk,Ember,Frost,Gravel,Haven,Ivory,Jasper,Kelp,Lantern,Marrow,Nettle,Onyx,Pebble'.split(',');

/** Seeded random, stored in the state so every turn can be replayed. */
export function rand(s: GameState): number {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T>(s: GameState, a: T[]): T => a[Math.floor(rand(s) * a.length)];
export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
export const clone = (s: GameState): GameState => structuredClone(s);
export const planetById = (s: GameState, id: number) => s.planets.find(p => p.id === id);
export const shipById = (s: GameState, id: number) => s.ships.find(p => p.id === id);
export const allied = (s: GameState, a: number, b: number) =>
  a === b || (s.pledges[a].includes(b) && s.pledges[b].includes(a));
export const fuelNeeded = (ship: Ship, to: { x: number; y: number }) => Math.ceil(dist(ship, to) / 10 * SHIPS[ship.type].burn);
export const turnsNeeded = (ship: Ship, to: { x: number; y: number }) => Math.ceil(dist(ship, to) / SHIPS[ship.type].speed);
export const cargoUsed = (ship: Ship) => ship.minerals + ship.colonists;
export const income = (p: Planet) => Math.floor(p.colonists / 12);
export const planetCount = (s: GameState, id: number) => s.planets.filter(p => p.owner === id).length;
export const winTarget = (s: GameState) => Math.ceil(s.planets.filter(p => !p.uncle).length * WIN_SHARE[s.teams ? s.players.length / 2 : s.players.length]);

/** The fixed partner in a team game. */
export const partner = (id: number) => id ^ 1;

export function newGame(opts: { players: { name: string; isBot: boolean }[]; seed: number; teams?: boolean }): GameState {
  const n = opts.players.length;
  if (n < 2 || n > 6) throw new Error('A game needs 2 to 6 players');
  if (opts.teams && (n % 2 || n < 4)) throw new Error('Teams need 4 or 6 players');
  const s: GameState = {
    version: 1, turn: 1, seed: opts.seed | 0, nextId: 1, width: 1200, height: 800,
    players: opts.players.map((p, id) => ({ id, name: p.name, isBot: p.isBot, color: COLORS[id], credits: 400, alive: true })),
    planets: [], ships: [], pledges: opts.players.map((_, id) => opts.teams ? [partner(id)] : []), quests: [], completed: opts.players.map(() => []), news: [], winners: null, teams: !!opts.teams,
  };
  const names = [...PLANET_NAMES];
  const add = (x: number, y: number, extra: Partial<Planet> = {}): Planet => {
    const p: Planet = {
      id: s.nextId++, name: names.splice(Math.floor(rand(s) * names.length), 1)[0], x: Math.round(x), y: Math.round(y),
      owner: null, colonists: 0, minerals: 40 + Math.floor(rand(s) * 100), fuel: 40 + Math.floor(rand(s) * 80), mines: 0, defense: 0,
      shipyard: false, mineralRate: 2 + Math.floor(rand(s) * 4), fuelRate: 2 + Math.floor(rand(s) * 4), building: null, uncle: null, ...extra,
    };
    s.planets.push(p);
    return p;
  };
  const cx = s.width / 2, cy = s.height / 2, spin = rand(s) * Math.PI * 2;
  const seats = opts.players.map((_, i) => i);
  for (let i = seats.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]]; }
  // Teammates start next to each other.
  if (opts.teams) seats.sort((a, b) => (a >> 1) - (b >> 1) || a - b);
  seats.forEach((owner, i) => {
    const a = spin + (i / n) * Math.PI * 2;
    const home = add(cx + Math.cos(a) * 470, cy + Math.sin(a) * 300,
      { owner, colonists: 800, minerals: 220, fuel: 200, mines: 6, defense: 6, shipyard: true, mineralRate: 4, fuelRate: 4 });
    // Every home gets two neighbours close by, so nobody starts stranded.
    for (const side of [-1, 1]) {
      const inward = Math.atan2(cy - home.y, cx - home.x) + side * 0.65;
      add(home.x + Math.cos(inward) * 110, home.y + Math.sin(inward) * 110);
    }
    spawnShip(s, home, 'freighter'); spawnShip(s, home, 'scout');
  });
  UNCLE_IDS.forEach((id, i) => {
    const a = spin + (i / 3) * Math.PI * 2 + 0.5;
    add(cx + Math.cos(a) * 120, cy + Math.sin(a) * 100, { uncle: id, name: UNCLES[id].planet, minerals: 0, fuel: 0 });
  });
  const total = 3 + n * 6 + 3;
  for (let tries = 0, gap = 85; s.planets.length < total && tries < 6000; tries++) {
    if (tries % 1000 === 999) gap -= 8;
    const at = { x: 50 + rand(s) * (s.width - 100), y: 50 + rand(s) * (s.height - 100) };
    if (s.planets.every(p => dist(p, at) > gap)) add(at.x, at.y);
  }
  s.news.push({ kind: 'info', to: null, text: 'The galaxy is open for business. Load colonists and claim your first planet.' });
  return s;
}

function spawnShip(s: GameState, p: Planet, type: ShipType, owner = p.owner!): Ship {
  const id = s.nextId++;
  const ship: Ship = { id, owner, type, name: `${SHIPS[type].label} ${id}`, x: p.x, y: p.y, at: p.id, dest: null, land: false, hp: SHIPS[type].hull, fuel: SHIPS[type].tank, minerals: 0, colonists: 0 };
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
      if (!Number.isInteger(o.minerals) || !Number.isInteger(o.colonists)) return 'Whole numbers only';
      if (o.minerals > p.minerals || -o.minerals > ship.minerals) return 'Not enough minerals';
      if ((o.colonists > 0 && o.colonists > p.colonists - 10) || -o.colonists > ship.colonists) return 'Not enough colonists (10 must stay)';
      if (cargoUsed(ship) + o.minerals + o.colonists > SHIPS[ship.type].cargo) return 'Cargo hold is full';
      ship.minerals += o.minerals; p.minerals -= o.minerals; ship.colonists += o.colonists; p.colonists -= o.colonists;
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
      const err = pay(s, me, p, SHIPS[o.ship]); if (err) return err;
      p.building = o.ship;
      return null;
    }
    case 'pledge': {
      if (s.teams) return 'Teams are fixed in this game';
      if (o.to === me || !s.players[o.to]?.alive) return 'Unknown player';
      if (o.on && s.pledges[me].some(id => id !== o.to && allied(s, me, id))) return 'You can only have one ally';
      // One open offer at a time keeps alliances to pairs.
      s.pledges[me] = o.on ? [o.to] : s.pledges[me].filter(x => x !== o.to);
      return null;
    }
    case 'acceptQuest': {
      if (!Object.hasOwn(UNCLES, o.uncle)) return 'Unknown uncle';
      const q = UNCLES[o.uncle].quests[o.quest]; if (!q) return 'Unknown quest';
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
      let left = q.need.amount;
      if (q.need.resource === 'credits') {
        if (player.credits < left) return `You need ${left} credits`;
        player.credits -= left;
      } else {
        if (here.reduce((n, x) => n + x.minerals, 0) < left) return `Bring ${left} minerals in your cargo hold`;
        for (const x of here) { const take = Math.min(left, x.minerals); x.minerals -= take; left -= take; }
      }
      player.credits += q.reward.credits ?? 0;
      if (q.reward.ship) spawnShip(s, planetById(s, here[0].at!)!, q.reward.ship, me);
      s.quests = s.quests.filter(x => x !== a);
      s.completed[me].push(`${o.uncle}:${a.quest}`);
      return null;
    }
    default: return 'Unknown order';
  }
}
function pay(s: GameState, me: number, p: Planet, c: { credits: number; minerals: number }): string | null {
  if (s.players[me].credits < c.credits) return `Needs ${c.credits} credits`;
  if (p.minerals < c.minerals) return `Needs ${c.minerals} minerals on ${p.name}`;
  s.players[me].credits -= c.credits; p.minerals -= c.minerals;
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
  move(s);
  for (const p of s.planets) if (!p.uncle) fight(s, p);
  landings(s);
  produce(s);
  uncleEvents(s);
  for (const q of s.quests.filter(q => s.turn >= q.deadline))
    s.news.push({ kind: 'uncle', uncle: q.uncle, to: [q.player], text: `${UNCLES[q.uncle].name} got tired of waiting. Quest failed: ${UNCLES[q.uncle].quests[q.quest].title}.` });
  s.quests = s.quests.filter(q => s.turn < q.deadline);
  finish(s);
  s.turn++;
  return s;
}

function move(s: GameState) {
  for (const ship of s.ships) {
    if (ship.dest === null) continue;
    const to = planetById(s, ship.dest)!, d = dist(ship, to), step = Math.min(d, SHIPS[ship.type].speed);
    ship.at = null;
    ship.fuel = Math.max(0, ship.fuel - step / 10 * SHIPS[ship.type].burn);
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
    const shoot = (owner: number, power: number) => {
      const targets: (Ship | null)[] = ships.filter(x => !allied(s, owner, x.owner));
      if (p.owner !== null && !allied(s, owner, p.owner) && p.defense > 0) targets.push(null);
      if (targets.length && power > 0) hits.push({ ship: pick(s, targets), dmg: power * (0.7 + rand(s) * 0.6) });
    };
    for (const x of ships) shoot(x.owner, SHIPS[x.type].attack);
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
    return `${s.players[id].name} lost ${n} ship${n === 1 ? '' : 's'}`;
  });
  if (p.defense < before) parts.push(`defenses fell from ${before} to ${p.defense}`);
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
        p.owner = id; p.colonists = n; p.mines = Math.max(p.mines, 1);
        s.news.push({ kind: 'colony', to: null, planet: p.id, text: `${s.players[id].name} settled ${p.name}.` });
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
  for (const p of s.planets) {
    if (p.owner === null) continue;
    p.minerals += p.mines * p.mineralRate;
    p.fuel += p.mines * p.fuelRate;
    s.players[p.owner].credits += income(p);
    p.colonists = Math.min(MAX_COLONISTS, Math.ceil(p.colonists * 1.05));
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
  if (uncle === 'florian') { // Steals minerals.
    amount = Math.min(150, Math.floor(p.minerals * 0.3)); p.minerals -= amount;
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
  const teams = s.players.filter(p => p.alive).map(p => s.players.filter(q => q.alive && allied(s, p.id, q.id)).map(q => q.id));
  const size = (t: number[]) => t.reduce((n, id) => n + planetCount(s, id), 0);
  // More planets first, then more colonists as the tie-break.
  const people = (t: number[]) => s.planets.reduce((n, p) => n + (p.owner !== null && t.includes(p.owner) ? p.colonists : 0), 0);
  teams.sort((a, b) => size(b) - size(a) || people(b) - people(a));
  const best = teams[0] ?? [], rivals = s.players.some(p => p.alive && !best.includes(p.id));
  if (!rivals || size(best) >= winTarget(s) || s.turn >= TURN_LIMIT) {
    s.winners = s.teams && best.length ? [best[0] & ~1, best[0] | 1] : best;
    s.news.push({ kind: 'victory', to: null, text: `${s.winners.map(id => s.players[id].name).join(' and ')} won the galaxy!` });
  }
}

/** What a player may know: far away enemy ships and enemy planet details are removed. */
export function viewFor(full: GameState, me: number): GameState {
  const s = clone(full);
  const eyes = [...full.planets.filter(p => p.owner !== null && allied(full, me, p.owner)), ...full.ships.filter(x => allied(full, me, x.owner))];
  const sees = (o: { x: number; y: number }) => eyes.some(e => dist(e, o) <= VISION);
  s.ships = s.ships.filter(x => allied(full, me, x.owner) || sees(x));
  for (const x of s.ships) if (!allied(full, me, x.owner)) Object.assign(x, { dest: null, land: false, fuel: 0, minerals: 0, colonists: 0 });
  for (const p of s.planets) if (p.owner !== null && !allied(full, me, p.owner)) {
    p.minerals = 0; p.fuel = 0; p.building = null;
    if (!sees(p)) { p.colonists = -1; p.defense = -1; p.mines = -1; p.shipyard = false; } // -1 means unknown.
  }
  for (const p of s.players) if (p.id !== me) p.credits = -1;
  s.news = s.news.filter((n: News) => !n.to || n.to.includes(me));
  s.quests = s.quests.filter(q => q.player === me);
  s.pledges = s.pledges.map((l, i) => i === me ? l : l.filter(x => x === me || allied(full, i, x)));
  s.seed = 0;
  return s;
}
