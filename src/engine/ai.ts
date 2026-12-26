// Bot player. Pure and deterministic: it reads only its own view and returns a list of orders.
// It keeps no memory, so every ship's job is worked out again each turn from where the ship is.
import { ALLIES_FROM, MAX_COLONISTS, METALS, metalSum, MIN_COLONY, dinnerCost, noMetal, SHIPS, WEAPONS } from './data.ts';
import { allied, applyOrder, winTarget, clone, dist, fuelNeeded, planetById, planetCount, turnsNeeded } from './engine.ts';
import type { GameState, Order, Planet, Ship, ShipType, WeaponType } from './types.ts';

/** Colonists that always stay on a planet when ships load up. */
const KEEP_HOME = 300;
const SETTLERS = 130;

export function botOrders(view: GameState, me: number): Order[] {
  const s = clone(view), out: Order[] = [];
  if (s.winners || !s.players[me]?.alive) return out;
  /** Tries an order on the private copy and keeps it only when the rules accept it. */
  const go = (o: Order): boolean => {
    if (applyOrder(s, me, o) !== null) return false;
    out.push(o);
    return true;
  };

  diplomacy(s, me, go);
  // Buys itself out of a house call, but only twice. After that Dr. Babsi has to be fought.
  const b = s.boss;
  if (b && b.target !== null && planetById(s, b.target)!.owner === me && b.dinners[me] < 2 && s.players[me].credits >= dinnerCost(b.dinners[me]) + 200) go({ t: 'dinner' });
  const mine = s.planets.filter(p => p.owner === me);
  // Main base: the most populated shipyard, or simply the biggest planet.
  const main = [...mine].sort((a, b) => Number(b.shipyard) - Number(a.shipyard) || b.colonists - a.colonists || a.id - b.id)[0];
  const siege = warships(s, me, main, go);
  haulers(s, me, main, siege, go);
  economy(s, me, main, go);
  return out;
}

type Go = (o: Order) => boolean;
const isWarship = (x: Ship) => x.type !== 'scout' && SHIPS[x.type].attack > 0;
const nearest = <T extends { x: number; y: number }>(from: { x: number; y: number }, list: T[]): T[] =>
  [...list].sort((a, b) => dist(from, a) - dist(from, b));
const hostile = (s: GameState, me: number, p: Planet) => p.owner !== null && !allied(s, me, p.owner);

/** Accepts an offer when single and the other side is not much bigger. Refuses, or leaves, when the pair would win too easily. */
function diplomacy(s: GameState, me: number, go: Go) {
  if (s.turn < ALLIES_FROM) return;
  // In fixed teams nobody can leave.
  const partner = s.players.find(p => p.id !== me && p.alive && allied(s, me, p.id)), close = (id: number) => s.scores[me] + s.scores[id] >= winTarget(s, 2) - 4;
  if (!s.teams && partner && s.lead?.ids.includes(me) && s.scores[partner.id] > s.scores[me]) go({ t: 'pledge', to: partner.id, on: false });
  const others = s.players.filter(p => p.alive && p.id !== me);
  // With one opponent left an alliance would only end the fun.
  if (others.length < 2 || others.some(p => allied(s, me, p.id))) return;
  const offer = others.find(p => s.pledges[p.id].includes(me) && planetCount(s, p.id) <= planetCount(s, me) + 2 && !close(p.id));
  if (offer) go({ t: 'pledge', to: offer.id, on: true });
}

/** Fighting value of a group: total guns times total hull. Doubling a fleet makes it four times as strong. */
const strength = (ships: Ship[], defense = 0) =>
  (ships.reduce((n, x) => n + SHIPS[x.type].attack, 0) + defense * 4) * (ships.reduce((n, x) => n + x.hp, 0) + defense * 15);

/** What we would face at a planet. Unknown defenses are guessed, and the guess grows with time. */
function enemyStrength(s: GameState, me: number, p: Planet): number {
  const guards = s.ships.filter(x => x.at === p.id && !allied(s, me, x.owner));
  const defense = !hostile(s, me, p) ? 0 : p.defense < 0 ? 4 + s.turn / 8 : p.defense;
  return strength(guards, defense);
}

/** Gathers warships at the main base and sends them out together. Returns the planet under siege, if any. */
function warships(s: GameState, me: number, main: Planet | undefined, go: Go): Planet | undefined {
  const fleet = s.ships.filter(x => x.owner === me && isWarship(x));
  if (!fleet.length) return;
  const heading = (p: Planet) => fleet.filter(x => x.at === p.id || x.dest === p.id);
  // Ships already at or on the way to an enemy planet: carry on, unless they are clearly losing.
  const fronts = s.planets.filter(p => hostile(s, me, p) && heading(p).length)
    .sort((a, b) => strength(heading(b)) - strength(heading(a)) || a.id - b.id);
  let front: Planet | undefined;
  for (const p of fronts) {
    if (strength(heading(p)) * 1.2 >= enemyStrength(s, me, p)) { front ??= p; continue; }
    if (main) for (const x of heading(p)) go({ t: 'move', ship: x.id, dest: main.id });
  }

  const ready = fleet.filter(x => x.at !== null && x.dest === null && !hostile(s, me, planetById(s, x.at)!));
  const atBase = ready.filter(x => x.at === main?.id);
  // Rescue our own planets first, then reinforce the running siege, then pick a new target.
  const attacked = s.planets.filter(p => p.owner === me && s.ships.some(x => x.at === p.id && isWarship(x) && !allied(s, me, x.owner)));
  const rescue = attacked.find(p => strength(atBase) > enemyStrength(s, me, p));
  // Joins the fight against Dr. Babsi once she is weak enough.
  const b = s.boss, patient = b && b.target !== null ? planetById(s, b.target) : undefined;
  if (b && patient && atBase.length && 5 * atBase.reduce((n, x) => n + SHIPS[x.type].attack * WEAPONS[x.weapon].big, 0) > b.hp * 0.8
    && atBase.every(x => fuelNeeded(x, patient) <= x.fuel && turnsNeeded(x, patient) === 1)) {
    for (const x of atBase) if (x.at !== patient.id) go({ t: 'move', ship: x.id, dest: patient.id });
    return;
  }
  let target = rescue ?? front;
  if (!target && main && !attacked.includes(main) && atBase.length) {
    // Bots start careful and get bolder later, so games do come to an end.
    const leader = s.lead && !s.lead.ids.includes(me) ? s.lead.ids : null; // Somebody is about to win: all out attack.
    const margin = leader ? 0.8 : s.turn < 10 ? 2 : s.turn < 20 ? 1.5 : 1.2;
    const effort = (p: Planet) => dist(main, p) + (p.defense < 0 ? 5 : p.defense) * 25 + (p.colonists < 0 ? 400 : p.colonists) / 5 - (leader?.includes(p.owner!) ? 1000 : 0);
    target = s.planets.filter(p => hostile(s, me, p) && strength(atBase) > margin * enemyStrength(s, me, p)
      && atBase.every(x => fuelNeeded(x, p) <= x.fuel)).sort((a, b) => effort(a) - effort(b) || a.id - b.id)[0];
    if (target) front = target;
  }
  for (const x of ready) {
    if (target && x.at === main?.id) { if (x.at !== target.id) go({ t: 'move', ship: x.id, dest: target.id }); }
    else if (main && x.at !== main.id) go({ t: 'move', ship: x.id, dest: main.id });
  }
  // Stopped in deep space (rare): head home as soon as the fuel allows it.
  for (const x of fleet) if (x.at === null && x.dest === null && main) go({ t: 'move', ship: x.id, dest: main.id });
  // Troops may only follow once our ships are in orbit.
  return front && fleet.some(x => x.at === front.id && x.dest === null) ? front : undefined;
}

/** Freighters and scouts: settle planets, carry invasion troops, bring metal home. */
function haulers(s: GameState, me: number, main: Planet | undefined, siege: Planet | undefined, go: Go) {
  const ships = s.ships.filter(x => x.owner === me && !isWarship(x));
  const troopsFor = (p: Planet) => Math.ceil(Math.max(0, p.colonists) * 0.5 * (1 + Math.max(0, p.defense) * 0.15) * 1.3) + 5;
  const guarded = (p: Planet) => s.ships.some(x => x.at === p.id && SHIPS[x.type].attack > 0 && !allied(s, me, x.owner));
  // Free planets, plus tiny enemy colonies that nobody protects.
  const landable = (p: Planet, troops: number) => !p.uncle && !guarded(p)
    && ((p.owner === null && troops > p.colonists * 0.55) || (hostile(s, me, p) && p.colonists >= 0 && p.defense === 0 && troopsFor(p) <= troops));
  const taken = new Set(s.ships.filter(x => allied(s, me, x.owner) && x.land && x.dest !== null).map(x => x.dest));
  const settle = (ship: Ship, troops: number): Planet | undefined =>
    nearest(ship, s.planets.filter(p => p.owner !== me && !taken.has(p.id) && landable(p, troops) && fuelNeeded(ship, p) <= ship.fuel))[0];
  const land = (ship: Ship, p: Planet) => { if (go({ t: 'move', ship: ship.id, dest: p.id, land: true })) taken.add(p.id); };
  const goHome = (ship: Ship) => {
    const stops = nearest(ship, s.planets.filter(p => p.owner === me));
    for (const p of main ? [main, ...stops] : stops)
      if (p.id === ship.at || go({ t: 'move', ship: ship.id, dest: p.id, land: ship.colonists > 0 })) return;
  };

  const idle: Ship[] = [];
  for (const x of ships) {
    const here = x.at === null ? undefined : planetById(s, x.at), to = x.dest === null ? undefined : planetById(s, x.dest);
    if (to) {
      // Somebody else got there first and we did not come to invade: look for another planet.
      if (x.land && to.owner !== me && to.id !== siege?.id && !landable(to, x.colonists)) {
        const other = settle(x, x.colonists);
        if (other) land(x, other); else goHome(x);
      }
    } else if (here?.owner === me) {
      if (metalSum(x.metals) || x.colonists) go({ t: 'transfer', ship: x.id, metals: { iron: -x.metals.iron, titanium: -x.metals.titanium, cobalt: -x.metals.cobalt }, colonists: -x.colonists });
      idle.push(x);
    } else if (x.colonists > 0) {
      const p = here && landable(here, x.colonists) ? here : settle(x, x.colonists);
      if (p) land(x, p); else goHome(x);
    } else goHome(x);
  }

  // Invasion: all freighters at the base leave together, so their troops land as one force.
  if (siege && main && siege.colonists >= 0 && siege.defense <= 6) {
    const carriers = idle.filter(x => x.at === main.id && x.type === 'freighter' && fuelNeeded(x, siege) <= x.fuel);
    const underway = ships.filter(x => x.dest === siege.id && x.land).reduce((n, x) => n + x.colonists, 0);
    let need = troopsFor(siege) - underway;
    const space = Math.min(carriers.length * SHIPS.freighter.cargo, main.colonists - 200);
    // A big planet may need several waves, each one thins out the defenders.
    if (need > 0 && space >= Math.min(need, 400)) for (const x of carriers) {
      const n = Math.min(SHIPS.freighter.cargo, main.colonists - 200, need);
      if (n <= 0 || !go({ t: 'transfer', ship: x.id, metals: {}, colonists: n })) break;
      land(x, siege); need -= n;
      idle.splice(idle.indexOf(x), 1);
    }
  }

  for (const x of idle) {
    const p = planetById(s, x.at!)!, cargo = SHIPS[x.type].cargo;
    const settlers = Math.min(cargo, SETTLERS, p.colonists - KEEP_HOME);
    const target = settlers >= MIN_COLONY || (x.type === 'scout' && s.turn < 3 && settlers >= 20) ? settle(x, settlers) : undefined;
    if (target && go({ t: 'transfer', ship: x.id, metals: {}, colonists: settlers })) { land(x, target); continue; }
    if (!main || p.id === main.id) continue;
    // Going back empty is a waste: take metal along, first what the base is short of.
    const load = noMetal();
    let room = cargo;
    for (const m of [...METALS].sort((a, b) => main.metals[a] - main.metals[b])) { load[m] = Math.max(0, Math.min(room, p.metals[m] - 20)); room -= load[m]; }
    if (metalSum(load) > 0) go({ t: 'transfer', ship: x.id, metals: load, colonists: 0 });
    goHome(x);
  }
}

/** Spends credits: transport first while planets are free, then mines, some defense, and warships. */
function economy(s: GameState, me: number, main: Planet | undefined, go: Go) {
  if (!main) return;
  const mine = nearest(main, s.planets.filter(p => p.owner === me));
  const yards = mine.filter(p => p.shipyard);
  const free = s.planets.filter(p => p.owner === null && !p.uncle).length;
  const count = (f: (x: Ship) => boolean) => s.ships.filter(x => x.owner === me && f(x)).length + yards.filter(p => p.building?.ship === 'freighter').length;
  // About one freighter per three planets while there is land to grab, and enough for an invasion later.
  const wanted = Math.min(free ? 7 : 4, 2 + Math.floor(mine.length / 3));

  for (const p of mine) while (p.mines < (p === main ? 8 : 3) && go({ t: 'build', planet: p.id, kind: 'mine' }));
  if (count(x => x.type === 'freighter') < wanted) for (const p of yards) if (go({ t: 'ship', planet: p.id, ship: 'freighter' })) break;
  if (s.turn > 3) for (const p of mine) while (p.defense < (p === main ? 8 : 2) && go({ t: 'build', planet: p.id, kind: 'defense' }));
  // Mix the weapons, so fleets can handle planets and ships.
  const weapon = (['cannon', 'laser', 'cannon', 'torpedo'] as WeaponType[])[s.turn % 4];
  const types: ShipType[] = ['dreadnought', 'cruiser', 'frigate'];
  for (const p of yards) for (const ship of types) if (go({ t: 'ship', planet: p.id, ship, weapon }) || go({ t: 'ship', planet: p.id, ship })) break;

  // Leftovers: a second shipyard on a well populated planet, then more mines and defense at home.
  const second = mine.find(p => !p.shipyard && p.colonists > MAX_COLONISTS / 5);
  if (yards.length < 1 + Math.floor(mine.length / 6) && second) go({ t: 'build', planet: second.id, kind: 'shipyard' });
  const spare = 150;
  for (const p of mine) while (s.players[me].credits > spare && p.mines < (p === main ? 14 : 5) && go({ t: 'build', planet: p.id, kind: 'mine' }));
  if (s.turn > 20) while (s.players[me].credits > spare && main.defense < 12 && go({ t: 'build', planet: main.id, kind: 'defense' }));
}
