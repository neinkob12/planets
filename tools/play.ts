// Text version of the game for playtests. Usage: node tools/play.ts <save.json> new <bots> [seed] | show | do '<json order>' ... | end | shop
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { UNCLES } from '../src/content/uncles.ts';
import { botOrders } from '../src/engine/ai.ts';
import { ENGINES, METALS, SHIP_TYPES, shipCost, SHIPS, speedOf, TURN_LIMIT, WEAPONS } from '../src/engine/data.ts';
import { applyOrder, dist, fuelNeeded, income, newGame, resolveTurn, turnsNeeded, viewFor, winTarget } from '../src/engine/engine.ts';
import type { GameState, Order, UncleId } from '../src/engine/types.ts';

const [file, cmd, ...rest] = process.argv.slice(2);
if (cmd === 'new') writeFileSync(file, JSON.stringify({ base: newGame({ seed: Number(rest[1] ?? 1), players: Array.from({ length: Number(rest[0]) + 1 }, (_, i) => ({ name: i ? `Bot${i}` : 'You', isBot: i > 0 })) }), orders: [] }));
if (!existsSync(file)) throw new Error('Start with: new <bots> [seed]');
const save: { base: GameState; orders: Order[] } = JSON.parse(readFileSync(file, 'utf8'));
let view = viewFor(save.base, 0);
save.orders.forEach(o => applyOrder(view, 0, o));
if (cmd === 'do') for (const raw of rest) { const o = JSON.parse(raw) as Order, err = applyOrder(view, 0, o); console.log(err ? `REFUSED ${raw}: ${err}` : `ok ${raw}`); if (!err) save.orders.push(o); }
if (cmd === 'end') {
  save.base = resolveTurn(save.base, save.base.players.map(p => p.id === 0 ? save.orders : p.alive ? botOrders(viewFor(save.base, p.id), p.id) : []));
  save.orders = []; view = viewFor(save.base, 0);
  console.log(view.news.map(n => `- ${n.text}`).join('\n'));
}
if (cmd === 'shop') {
  for (const ship of SHIP_TYPES) console.log(ship, JSON.stringify(SHIPS[ship]), 'standard+laser costs', JSON.stringify(shipCost({ ship, engine: 'standard', weapon: 'laser' })));
  console.log('engines', JSON.stringify(ENGINES), '\nweapons', JSON.stringify(WEAPONS));
}
writeFileSync(file, JSON.stringify(save));
if (cmd !== 'shop') show(view);

function show(s: GameState) {
  console.log(`\nTurn ${s.turn}/${TURN_LIMIT}. Credits ${s.players[0].credits} (+${s.planets.filter(p => p.owner === 0).reduce((n, p) => n + income(p), 0)}). Planets ${s.players.map(p => `${p.name}:${s.scores[p.id]}${s.pledges[p.id].includes(0) ? '(offers alliance)' : ''}`).join(' ')}. Counting planets (100+ colonists), need ${winTarget(s)} to win alone, ${winTarget(s, 2)} with an ally, held 3 turns.${s.winners ? ` GAME OVER, winners: ${s.winners.map(i => s.players[i].name)}` : ''}`);
  const q = (n: number) => n < 0 ? '?' : Math.floor(n), base = s.planets.find(p => p.owner === 0) ?? s.planets[0];
  for (const p of [...s.planets].sort((a, b) => dist(a, base) - dist(b, base))) {
    const who = p.uncle ? `UNCLE ${p.uncle}` : p.owner === null ? 'free' : s.players[p.owner].name;
    if (p.owner !== 0 && dist(p, base) > 450 && !p.uncle) continue;
    console.log(`planet ${p.id} ${p.name} (${p.x},${p.y}) ${who} rates ${METALS.map(m => p.rates[m]).join('/')} fuel+${p.fuelRate}${p.owner === null ? ` natives ${p.colonists}` : ` colonists ${q(p.colonists)} def ${q(p.defense)} mines ${q(p.mines)}${p.shipyard ? ' SHIPYARD' : ''}${p.owner === 0 ? ` stock i/t/c ${METALS.map(m => p.metals[m]).join('/')} fuel ${q(p.fuel)}${p.building ? ` building ${p.building.ship}` : ''}` : ''}`}`);
  }
  for (const x of s.ships) console.log(`ship ${x.id} ${s.players[x.owner].name} ${x.type}/${x.engine}/${x.weapon} hp ${Math.ceil(x.hp)} ${x.at !== null ? `at planet ${x.at}` : `at (${Math.round(x.x)},${Math.round(x.y)})`}${x.owner ? '' : ` fuel ${Math.floor(x.fuel)} speed ${Math.round(speedOf(x))} cargo ${METALS.map(m => x.metals[m]).join('/')} colonists ${x.colonists}${x.dest !== null ? ` flying to ${x.dest}${x.land ? ' LAND' : ''}` : ` reach: ${s.planets.filter(p => p.id !== x.at && fuelNeeded(x, p) <= x.fuel).sort((a, b) => dist(a, x) - dist(b, x)).slice(0, 7).map(p => `${p.id}(${turnsNeeded(x, p)}t)`).join(' ')}`}`}`);
  for (const p of s.planets) if (p.uncle && s.ships.some(x => x.owner === 0 && x.at === p.id)) {
    const u = UNCLES[p.uncle as UncleId], a = s.quests.find(z => z.uncle === p.uncle), i = a ? a.quest : u.quests.findIndex((_, k) => !s.completed[0].includes(`${p.uncle}:${k}`));
    if (i >= 0) console.log(`${u.name}: "${u.greetings[s.turn % 5]}" ${a ? 'ACTIVE' : 'OFFERS'} quest ${i}: ${u.quests[i].brief}`);
  }
}
