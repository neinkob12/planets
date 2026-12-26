import './style.css';
import { UNCLES } from '../content/uncles.ts';
import { botOrders } from '../engine/ai.ts';
import { ALLIES_FROM, buildCost, burnOf, ENGINES, HOLD, MAX_DEFENSE, MAX_MINES, METALS, MIN_COLONY, SHIP_TYPES, shipCost, SHIPS, speedOf, TURN_LIMIT, WEAPONS } from '../engine/data.ts';
import type { Cost } from '../engine/data.ts';
import { allied, applyOrder, cargoUsed, dist, income, newGame, partner, planetById, resolveTurn, shipById, sideOf, turnsNeeded, troopsNeeded, viewFor, visiting, winTarget } from '../engine/engine.ts';
import type { BuildKind, Design, EngineType, GameState, Metal, Order, Planet, Ship, ShipType, UncleId, WeaponType } from '../engine/types.ts';
import { $, esc } from './html.ts';
import { drawMap } from './map.ts';
import { api, ApiError, invited, ONLINE, online, stopPolling, timeLeft } from './online.ts';
import type { Chat, GameInfo } from './online.ts';
import { PORTRAITS } from './portraits.ts';
import { paintTitle } from './sprites.ts';
import { STEPS, TUTORIAL_SEED } from './tutorial.ts';

let ME = 0; // My seat. Always 0 against computers.
let net: { id: string; info: GameInfo; ready: boolean; chat: Chat[]; read: number; busy: boolean } | null = null; // Set in online games.
const SAVE = 'uncles-galaxy-v3';
const BOTS = ['Admiral Noodle', 'Baroness Volt', 'The Beige Empire', 'Captain Rhubarb', 'Grumpf & Sons'];

let base: GameState | null = null; // Truth at the start of the turn.
let view: GameState;               // What I see, with this turn's orders already applied.
let orders: Order[] = [];
let sel: { kind: 'planet' | 'ship'; id: number } | null = null;
let aiming: number[] = [];         // Ships waiting for a destination.
let design: Design | null = null;  // Ship on the drawing board.
let cam = { x: 600, y: 400, z: 1 };
let queue: string[] = [];
const dlg = $<HTMLDialogElement>('#dlg');

let lesson: number | null = null;   // Current tutorial step.
const portrait = (u: UncleId, cls = '') => `<img class="px ${cls}" src="${PORTRAITS[u]}" alt="${esc(UNCLES[u].name)}">`;

interface Saved { base: GameState; orders: Order[]; lesson?: number | null }
const hot = (window as any).claude?.hot;
function load(): Saved | null {
  if (!ONLINE && hot?.data?.base?.version === 3) return hot.data;
  try { const s = JSON.parse(localStorage.getItem(SAVE) ?? 'null'); return s?.base?.version === 3 ? s : null; } catch { return null; }
}
function save() { if (net) return send(); try { localStorage.setItem(SAVE, JSON.stringify({ base, orders, lesson })); } catch { /* storage can be blocked */ } }
hot?.snapshot?.(() => base ? { base, orders, lesson } : {});

function toast(text: string) {
  const t = $('#toast'); t.textContent = text; t.classList.add('on');
  clearTimeout((toast as any).t); (toast as any).t = setTimeout(() => t.classList.remove('on'), 2600);
}
function rebuild() {
  view = net ? structuredClone(base!) : viewFor(base!, ME);
  orders = orders.filter(o => applyOrder(view, ME, o) === null);
}
function give(o: Order): boolean {
  const err = applyOrder(view, ME, o);
  if (err) { toast(err); return false; }
  orders.push(o); save(); return true;
}

/* ---------- start screen ---------- */
function startScreen() {
  base = null; lesson = null; net = null; ME = 0; stopPolling(); clearTimeout(pollTimer);
  $('#app').innerHTML = `<main class="start"><canvas id="sky" aria-hidden="true"></canvas><div class="box">
  <h1>Uncles of the galaxy</h1>
  <div class="trio">${(Object.keys(UNCLES) as UncleId[]).map(u => `<figure>${portrait(u)}<figcaption>${esc(UNCLES[u].name)}</figcaption></figure>`).join('')}</div>
  ${ONLINE ? '<form><button type="button" class="hot" data-a="online">Play online with family</button></form>' : ''}
  <form id="new">${ONLINE ? '<h3>Practice alone</h3>' : ''}<label>Your name<input id="pname" maxlength="20" value="Commander" required></label>
  <label>Game<select id="mode"><option value="1">You against 1 computer</option><option value="3" selected>You against 3 computers</option><option value="5">You against 5 computers</option><option value="t3">Teams of two, 4 players</option><option value="t5">Teams of two, 6 players</option></select></label>
  <button class="hot">Start game</button><button type="button" data-a="learn">Tutorial (5 minutes)</button>${load() ? '<button type="button" data-a="resume">Continue saved game</button>' : ''}</form></div></main>`;
  paintTitle($<HTMLCanvasElement>('#sky'));
  $('#new').addEventListener('submit', e => {
    e.preventDefault();
    const mode = $<HTMLSelectElement>('#mode').value, teams = mode[0] === 't';
    start(Number(teams ? mode[1] : mode), teams, Date.now() % 2 ** 31);
    help();
  });
}
function start(bots: number, teams: boolean, seed: number, step: number | null = null) {
  const name = $<HTMLInputElement>('#pname').value.trim() || 'Commander';
  begin({ base: newGame({ seed, teams, players: [{ name, isBot: false }, ...BOTS.slice(0, bots).map(name => ({ name, isBot: true }))] }), orders: [], lesson: step });
}
function begin(s: Saved) {
  base = s.base; orders = s.orders; lesson = s.lesson ?? null; rebuild(); save();
  const home = view.planets.find(p => p.owner === ME);
  sel = home && lesson === null ? { kind: 'planet', id: home.id } : null; aiming = [];
  $('#app').innerHTML = `<main class="game"><header></header><div id="coach"></div><div class="mapbox"><svg id="map" role="img" aria-label="Star map"></svg><div id="banner"></div>
  <div class="zoom"><button data-a="zoom:1.35" aria-label="Zoom in">+</button><button data-a="zoom:0.74" aria-label="Zoom out">−</button><button data-a="fit" aria-label="Show whole map">⤢</button></div></div><aside></aside></main>`;
  mapInput();
  const box = $('.mapbox').getBoundingClientRect();
  cam = { x: home?.x ?? 600, y: home?.y ?? 400, z: Math.min(box.width, box.height) / 420 };
  render();
}

/* ---------- drawing ---------- */
function header() {
  const me = view.players[ME], mine = view.planets.filter(p => p.owner === ME);
  $('header').innerHTML = `<div class="stat"><b>${view.turn} / ${TURN_LIMIT}</b><span>Turn</span></div>
  <div class="stat"><b>${me.credits}</b><span>Credits (+${mine.reduce((n, p) => n + income(p), 0)})</span></div>
  <div class="stat"><b>${sideOf(view, ME).reduce((n, id) => n + view.scores[id], 0)} / ${winTarget(view, sideOf(view, ME).length)}</b><span>${view.teams ? 'Team planets' : 'Planets to win'}</span></div>
  <div class="go"><button data-a="players">Rivals</button><button data-a="menu">Menu</button><button data-a="undo" ${orders.length ? '' : 'disabled'}>Undo</button>${net ? `<button data-a="chat">Chat${unread() ? ` (${unread()})` : ''}</button>` : ''}<button class="hot" data-a="end" ${view.winners || !view.players[ME].alive ? 'disabled' : ''}>${net?.ready ? 'Not ready yet' : 'End turn'}</button></div>${netLine()}`;
}
function render() {
  const ctx = { view, orders, sel, aiming };
  while (lesson !== null && STEPS[lesson]?.done?.(ctx)) { lesson++; save(); }
  const step = lesson === null ? null : STEPS[lesson];
  hint = step?.planet?.(ctx) ?? null;
  const goal = hint;
  $('#coach').innerHTML = step ? `<div class="coach">${portrait('florian')}<div><p>${step.text}</p><div class="row">${step.done ? '' : `<button class="hot" data-a="learned">${lesson === STEPS.length - 1 ? 'Finish' : 'Next'}</button>`}<span class="soft">Step ${lesson! + 1} of ${STEPS.length}</span>${lesson === STEPS.length - 1 ? '' : '<button class="plain" data-a="quit">Skip tutorial</button>'}</div></div></div>` : '';
  header();
  $('aside').innerHTML = panel();
  const first = aiming.length ? shipById(view, aiming[0]) : null;
  $('#banner').innerHTML = first ? `<div class="banner"><span>Tap a planet to send ${aiming.length > 1 ? aiming.length + ' ships' : esc(first.name)}.</span><button data-a="cancel">Cancel</button></div>` : '';
  if (goal !== null) showPlanet(planetById(view, goal)!);
  drawCam(); paint();
  const target = step?.at?.(ctx), el = target ? document.querySelector<HTMLElement>(target) : null;
  if (el) { el.classList.add('blink'); if (el.closest('aside')) blinkEl = el; }
}
let hint: number | null = null, blinkEl: HTMLElement | null = null;
function paint() { $('#map').innerHTML = drawMap(view, ME, sel, aiming.map(id => shipById(view, id)!).filter(Boolean), hint); }
/** Tutorial: moves the camera when the blinking planet is out of sight. */
function showPlanet(p: Planet) {
  const m = $('#map'), w = m.clientWidth, h = m.clientHeight, x = (p.x - cam.x) * cam.z + w / 2, y = (p.y - cam.y) * cam.z + h / 2;
  if (x > 40 && x < w - 100 && y > 90 && y < h - 40) return;
  const home = view.planets.find(q => q.owner === ME) ?? p;
  cam = { x: (p.x + home.x) / 2, y: (p.y + home.y) / 2, z: clampZ(Math.min(1.5, (w - 220) / (Math.abs(p.x - home.x) + 1), (h - 200) / (Math.abs(p.y - home.y) + 1))) };
  cam.z = Math.max(0.3, cam.z); cam.y -= 25 / cam.z; cam.x += 30 / cam.z;
}
function drawCam() {
  const m = $('#map'), w = m.clientWidth / cam.z, h = m.clientHeight / cam.z;
  m.classList.toggle('far', cam.z < 0.5);
  m.setAttribute('viewBox', `${cam.x - w / 2} ${cam.y - h / 2} ${w} ${h}`);
}
const fact = (v: unknown, l: string) => `<div><b>${v}</b><span>${l}</span></div>`;
const metalFacts = (m: Record<Metal, number>) => METALS.map(k => fact(m[k], k[0].toUpperCase() + k.slice(1))).join('');
const price = (c: Cost) => [`${c.credits} credits`, ...METALS.filter(m => c[m]).map(m => `${c[m]} ${m}`)].join(', ');
const canPay = (p: Planet, c: Cost) => view.players[ME].credits >= c.credits && METALS.every(m => p.metals[m] >= c[m]);
const known = (n: number) => n < 0 ? '?' : Math.floor(n);
const owner = (id: number | null) => id === null ? '<span class="soft">Unclaimed</span>' : `<span><i class="dot" style="background:${view.players[id].color}"></i>${esc(view.players[id].name)}</span>`;
function shipRow(x: Ship) {
  const load = [x.colonists && `${x.colonists} colonists`, ...METALS.map(m => x.metals[m] && `${x.metals[m]} ${m}`)].filter(Boolean).join(', ');
  const to = x.dest === null ? '' : `to ${planetById(view, x.dest)!.name}`;
  return `<button class="item" data-a="ship:${x.id}"><span><i class="dot" style="background:${view.players[x.owner].color}"></i>${esc(x.name)}<small>${esc([to, load].filter(Boolean).join(' / ') || (x.owner === ME ? 'Waiting for orders' : view.players[x.owner].name))}</small></span><span aria-hidden="true">›</span></button>`;
}
function panel(): string {
  if (sel?.kind === 'ship') { const x = shipById(view, sel.id); if (x) return shipPanel(x); }
  if (sel?.kind === 'planet') { const p = planetById(view, sel.id); if (p) return planetPanel(p); }
  const fleet = view.ships.filter(x => x.owner === ME);
  return `<h2>Your fleet</h2><div class="list">${fleet.map(shipRow).join('') || '<p class="soft">No ships yet. Build one at a shipyard.</p>'}</div>`;
}
function planetPanel(p: Planet): string {
  const orbit = view.ships.filter(x => x.at === p.id), mine = orbit.filter(x => x.owner === ME);
  const ships = orbit.length ? `<h3>In orbit</h3><div class="list">${orbit.map(shipRow).join('')}</div>` : '';
  if (p.uncle) {
    const u = UNCLES[p.uncle];
    return `<div class="row face">${portrait(p.uncle)}<div><h2>${esc(p.name)}</h2><p>${esc(u.name)}</p><p class="soft">${esc(u.title)}</p></div></div>
    ${mine.length ? `<button class="hot" data-a="visit:${p.uncle}">Talk to ${esc(u.name)}</button>` : '<p>Send any ship here to meet him, get quests and refuel for free.</p>'}${ships}`;
  }
  const head = `<div><h2>${esc(p.name)}</h2>${owner(p.owner)}</div>`;
  const rich = `<p class="soft">Each mine digs ${METALS.filter(m => p.rates[m]).map(m => `${p.rates[m]} ${m}`).join(', ')} and ${p.fuelRate} fuel per turn.</p>`;
  if (p.owner !== ME) return `${head}<div class="facts">${p.owner === null ? fact(p.colonists, 'Natives') : fact(known(p.colonists), 'Colonists') + fact(known(p.defense), 'Defense') + fact(known(p.mines), 'Mines')}</div>${rich}
    <p>${p.owner === null ? p.colonists ? `Natives live here. Land more than ${Math.floor(p.colonists / 2)} colonists to win them over. A planet counts for victory from ${MIN_COLONY} colonists.` : `Nobody lives here. Land colonists to claim it. It counts for victory from ${MIN_COLONY} colonists.` : allied(view, ME, p.owner) ? 'Your ally lives here. Your ships can refuel.' : 'To conquer it, shoot down the defense with warships, then land colonists. You need more than half as many as live there, and extra for each defense level left.'}</p>${ships}`;
  const build = (kind: BuildKind, label: string, level: number, max: number) => {
    const c = buildCost(kind, level), full = level >= max;
    return `<button class="item" data-a="build:${p.id}:${kind}" ${full || !canPay(p, c) ? 'disabled' : ''}><span>${label}<small>${full ? 'Done' : price(c)}</small></span><b>${kind === 'shipyard' ? '' : `${level}/${max}`}</b></button>`;
  };
  const yard = p.shipyard ? `<h3>Shipyard</h3>${p.building ? `<p>${SHIPS[p.building.ship].label} launches at the end of this turn.</p>` : `<div class="list">${SHIP_TYPES.map(t => {
    const c = shipCost({ ship: t, engine: 'standard', weapon: 'laser' });
    return `<button class="item" data-a="design:${p.id}:${t}"><span>${SHIPS[t].label}<small>${SHIPS[t].blurb}</small><small>from ${price(c)}</small></span><span aria-hidden="true">›</span></button>`;
  }).join('')}</div>`}` : '';
  const war = mine.filter(x => SHIPS[x.type].attack > 0 && x.type !== 'scout');
  return `${head}<div class="facts">${metalFacts(p.metals)}${fact(Math.floor(p.fuel), 'Fuel')}${fact(p.colonists, 'Colonists')}${fact(p.defense, 'Defense')}</div>${rich}<p class="soft">Taxes: ${income(p)} credits per turn. Fewer colonists pay less.</p>${ships}
  ${war.length > 1 ? `<button data-a="fleet:${p.id}">Send all ${war.length} warships</button>` : ''}
  <h3>Build</h3><div class="list">${build('mine', 'Mine', p.mines, MAX_MINES)}${build('defense', 'Defense', p.defense, MAX_DEFENSE)}${p.shipyard ? '' : build('shipyard', 'Shipyard', 0, 1)}</div>${yard}`;
}
const parts = (x: Ship) => `${ENGINES[x.engine].label} engine${SHIPS[x.type].attack ? `, ${WEAPONS[x.weapon].label}. ${WEAPONS[x.weapon].blurb}` : ''}`;
/** Tells the player what to expect at an enemy or native planet. */
function forecast(x: Ship, p: Planet): string {
  if (p.uncle || (p.owner !== null && allied(view, ME, p.owner))) return '';
  const out: string[] = [], unknown = p.colonists < 0;
  if (unknown) out.push('We cannot see this planet well. Send a Scout first to learn its defense.');
  else {
    if (p.defense > 0) out.push(`Defense level ${p.defense} will shoot at your ships${SHIPS[x.type].attack ? '' : ', and this one has no guns'}.`);
    if (x.colonists) {
      const all = view.ships.filter(y => y.owner === ME && y.land && (y.dest === p.id || (y.at === p.id && y.dest === null))).reduce((n, y) => n + y.colonists, 0) || x.colonists, need = troopsNeeded(p);
      if (p.colonists > 0) out.push(all >= need ? `${all} colonists should be enough to take it (needs ${need}).` : `Not enough colonists: you send ${all}, it takes ${need}.`);
    }
  }
  return out.length ? `<p class="note">${out.join(' ')}</p>` : '';
}
function shipPanel(x: Ship): string {
  const c = SHIPS[x.type], p = x.at === null ? undefined : planetById(view, x.at), to = x.dest === null ? undefined : planetById(view, x.dest);
  const head = `<div><h2>${esc(x.name)}</h2>${owner(x.owner)}</div>`;
  const hull = fact(`${Math.ceil(x.hp)}/${c.hull}`, 'Hull') + fact(c.attack, 'Attack');
  if (x.owner !== ME) return `${head}<div class="facts">${hull}${fact(Math.round(speedOf(x)), 'Speed')}</div><p class="soft">${parts(x)}</p>`;
  const free = c.cargo - cargoUsed(x), home = p?.owner === ME ? p : undefined;
  const cargo = (what: 'colonists' | Metal) => {
    const has = what === 'colonists' ? x.colonists : x.metals[what], stock = !home ? 0 : what === 'colonists' ? home.colonists - 10 : home.metals[what];
    const max = Math.max(0, Math.min(free, stock)), b = (n: number, t: string) => `<button class="${t.toLowerCase()}" data-a="cargo:${x.id}:${what}:${n}" ${n === 0 ? 'disabled' : ''}>${t}</button>`;
    return `<div><p>${what[0].toUpperCase() + what.slice(1)}: ${has}${home ? ` <span class="soft">(${Math.max(0, stock)} here)</span>` : ''}</p>${home ? `<div class="row">${b(Math.min(max, 20), '+20')}${b(max, 'Fill')}${b(-has, 'Unload')}</div>` : ''}</div>`;
  };
  return `${head}<div class="facts">${hull}${fact(`${Math.floor(x.fuel)}/${c.tank}`, 'Fuel')}${fact(`${cargoUsed(x)}/${c.cargo}`, 'Cargo')}${fact(Math.round(speedOf(x)), 'Speed')}</div><p class="soft">${parts(x)}</p>
  ${to ? `<p>Flying to <b>${esc(to.name)}</b>, arrives in ${turnsNeeded(x, to)} turn${turnsNeeded(x, to) === 1 ? '' : 's'}.</p>${to.uncle || !x.colonists ? '' : `<label class="row"><input type="checkbox" id="land" data-a="land:${x.id}" ${x.land ? 'checked' : ''}> Land colonists on arrival</label>`}` : `<p>${p ? `In orbit of <b>${esc(p.name)}</b>` : 'Drifting in space'}</p>`}
  ${to ? forecast(x, to) : p ? forecast(x, p) : ''}
  <button class="hot" data-a="aim:${x.id}">${to ? 'Change destination' : 'Send somewhere'}</button>
  ${to ? `<button data-a="stop:${x.id}">Stop</button>` : ''}
  ${p && !p.uncle && p.owner !== ME && x.colonists && !to ? `<button data-a="landhere:${x.id}" ${x.land ? 'disabled' : ''}>${x.land ? 'Landing this turn' : 'Land colonists here'}</button>` : ''}
  ${p?.uncle ? `<button data-a="visit:${p.uncle}">Talk to ${esc(UNCLES[p.uncle].name)}</button>` : ''}
  <h3>Cargo</h3>${home || cargoUsed(x) ? (['colonists', ...METALS] as const).map(cargo).join('') : '<p>Empty</p>'}${home ? '' : '<p class="soft">Load and unload at your own planets.</p>'}`;
}

/* ---------- pop-ups ---------- */
function popup(...html: string[]) { queue.push(...html); if (!dlg.open) next(); }
function next() {
  const html = queue.shift();
  if (html === undefined) { if (dlg.open) dlg.close(); return; }
  dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
}
dlg.addEventListener('cancel', e => { e.preventDefault(); next(); });
const okBtn = (t = 'Close') => `<button class="hot" data-a="next">${t}</button>`;
const line = (u: UncleId) => { const g = UNCLES[u].greetings; return g[(view.turn + u.length) % g.length]; };
function uncleSays(u: UncleId, text: string, extra = '', button = 'Okay') {
  return `<div class="uncle">${portrait(u)}<div class="pad"><h2>${esc(UNCLES[u].name)}</h2><p class="say">${esc(text)}</p>${extra}${okBtn(button)}</div></div>`;
}
function visitHtml(u: UncleId, text = line(u)): string {
  const def = UNCLES[u], active = view.quests.find(q => q.uncle === u);
  const reward = (i: number) => { const r = def.quests[i].reward; return [r.credits && `${r.credits} credits`, r.ship && `a ${SHIPS[r.ship].label}`].filter(Boolean).join(' and '); };
  const i = active ? active.quest : def.quests.findIndex((_, k) => !view.completed[ME].includes(`${u}:${k}`));
  if (i < 0) return uncleSays(u, text, '<p>You finished all his quests.</p>');
  const q = def.quests[i];
  const can = q.need.resource === 'credits' ? view.players[ME].credits >= q.need.amount : visiting(view, ME, u).reduce((n, x) => n + x.metals[q.need.resource as Metal], 0) >= q.need.amount;
  return uncleSays(u, text, `<div class="quest"><h3>${esc(q.title)}</h3><p>${esc(q.brief)}</p><p class="soft">Bring ${q.need.amount} ${q.need.resource}. Reward: ${reward(i)}. ${active ? `${active.deadline - view.turn} turns left.` : `You get ${q.turns} turns.`}</p>
  ${active ? `<button data-a="deliver:${u}" ${can ? '' : 'disabled'}>${can ? 'Hand it over' : `You still need ${q.need.resource === 'credits' ? 'more credits' : `${q.need.resource} in your cargo hold`}`}</button>` : `<button data-a="accept:${u}:${i}">Accept quest</button>`}</div>`, 'Leave');
}
function help() {
  popup(`<div class="pad"><h2>How to win</h2><p>Own ${winTarget(view)} planets with at least ${MIN_COLONY} colonists each, and hold them for ${HOLD} turns, ${view.teams ? `together with your partner ${esc(view.players[partner(ME)].name)}` : `alone or with one ally (then you need ${winTarget(view, 2)})`}. If nobody manages it by turn ${TURN_LIMIT}, the biggest empire wins.</p>
  <p><b>Everyone moves at the same time.</b> Give all your orders, then press End turn.</p>
  <p><b>Colonists</b> claim planets and pay taxes. <b>Mines</b> dig fuel and three metals. Iron makes hulls and buildings, titanium makes weapons, cobalt makes engines.</p>
  <p>Most planets are only rich in one metal, so haul what you need to your shipyard with a Freighter.</p>
  <p><b>The uncles</b> live near the middle. Send a ship to visit them for quests. They will also bother you now and then.</p>${okBtn('Start')}</div>`);
}
function designHtml(planet: number): string {
  const p = planetById(view, planet)!, d = design!, h = SHIPS[d.ship], c = shipCost(d), test = { type: d.ship, engine: d.engine, weapon: d.weapon } as Ship;
  const choice = (kind: 'engine' | 'weapon', id: string, label: string, blurb: string) => `<button class="item ${d[kind] === id ? 'on' : ''}" aria-pressed="${d[kind] === id}" data-a="part:${planet}:${kind}:${id}"><span>${label}<small>${blurb}</small></span></button>`;
  const lack = c.credits > view.players[ME].credits ? 'credits' : METALS.find(m => p.metals[m] < c[m]);
  return `<div class="pad"><h2>${h.label}</h2><p>${h.blurb}</p><div class="facts">${fact(h.hull, 'Hull')}${fact(h.attack, 'Attack')}${fact(h.cargo, 'Cargo')}${fact(Math.round(speedOf(test)), 'Speed')}${fact(Math.floor(h.tank * 10 / burnOf(test)), 'Range')}</div>
  <h3>Engine</h3><div class="list">${(Object.keys(ENGINES) as EngineType[]).map(e => choice('engine', e, ENGINES[e].label, ENGINES[e].blurb)).join('')}</div>
  ${h.attack ? `<h3>Weapon</h3><div class="list">${(Object.keys(WEAPONS) as WeaponType[]).map(w => choice('weapon', w, WEAPONS[w].label, WEAPONS[w].blurb)).join('')}</div>` : ''}
  <p>Price: ${price(c)}</p><button class="hot" data-a="yard:${planet}" ${lack ? 'disabled' : ''}>${lack ? `Not enough ${lack}` : 'Build it'}</button><button data-a="next">Back</button></div>`;
}
function playersPop() {
  const target = view.players.map(p => {
    const mine = view.pledges[ME].includes(p.id), theirs = view.pledges[p.id].includes(ME);
    const label = mine && theirs ? 'End alliance' : theirs ? 'Accept alliance' : mine ? 'Withdraw offer' : 'Offer alliance';
    return `<div class="row" style="justify-content:space-between"><div>${owner(p.id)}<p class="soft">${p.alive ? `${view.scores[p.id]} planets that count${mine && theirs ? ', your ally' : ''}` : 'Wiped out'}</p></div>${p.id === ME || !p.alive || view.teams ? '' : `<button data-a="pledge:${p.id}:${mine ? 0 : 1}">${label}</button>`}</div>`;
  });
  return `<div class="pad"><h2>Rivals</h2>${target.join('')}<p class="soft">${view.teams ? 'Teams of two are fixed in this game. Partners win together.' : `You can have one ally, from turn ${ALLIES_FROM}.`} Allies share the victory, do not shoot each other and can refuel at each other's planets.</p>${okBtn()}</div>`;
}

/* ---------- online ---------- */
let pollTimer = 0, sendTimer = 0;
const unread = () => net ? net.chat.filter(m => m.id > net!.read && m.seat !== ME).length : 0;
function netLine(): string {
  if (!net || view.winners) return '';
  const people = net.info.seats.filter(s => s.human && view.players[s.seat].alive), wait = people.filter(s => s.seat === ME ? !net!.ready : !s.ready);
  return `<p class="wait">${net.ready ? `You are ready. Waiting for ${esc(wait.map(s => s.name).join(', '))}.` : `Your move. ${people.length - wait.length} of ${people.length} ready.`} The turn ends in ${timeLeft(net.info.game.deadline - net.info.now)} at the latest.</p>`;
}
async function openOnline(id: string) {
  stopPolling(); clearTimeout(pollTimer);
  try {
    const info = await api<GameInfo>('get', { game: id });
    net = { id, info, ready: info.seats[info.me].ready, chat: info.chat, read: Number(remember('read' + id)) || 0, busy: false };
    ME = info.me; lesson = null;
    begin({ base: info.view!, orders: info.orders! });
    // Show the paper when a turn has passed since the last visit.
    const last = Number(remember('turn' + id)) || 1;
    if (info.game.turn > last) report(new Set()); else if (info.game.turn === 1) help();
    remember('turn' + id, info.game.turn);
    poll();
  } catch (e) { net = null; toast((e as Error).message); void online(openOnline); }
}
function remember(key: string, value?: number): string {
  try { if (value !== undefined) localStorage.setItem('uncles-' + key, String(value)); return localStorage.getItem('uncles-' + key) ?? ''; } catch { return ''; }
}
function poll() {
  clearTimeout(pollTimer);
  pollTimer = window.setTimeout(async () => { if (document.visibilityState === 'visible') await sync(); if (net) poll(); }, 6000);
}
document.addEventListener('visibilitychange', () => { if (net && document.visibilityState === 'visible') void sync(); });
/** Asks the server what is new: ready players, chat, or a whole new turn. */
async function sync() {
  const n = net; if (!n || n.busy) return;
  n.busy = true;
  try {
    const info = await api<GameInfo>('get', { game: n.id, turn: base!.turn, since: n.chat.at(-1)?.id ?? 0 });
    if (net !== n) return;
    const changed = info.chat.length > 0 || JSON.stringify(info.seats) !== JSON.stringify(n.info.seats);
    n.info = info; n.chat.push(...info.chat);
    if (info.view) {
      const before = visits();
      clearTimeout(sendTimer); sendTimer = 0;
      base = info.view; orders = info.orders!; n.ready = info.seats[ME].ready; aiming = []; rebuild();
      remember('turn' + n.id, info.game.turn); dropSelection(); render(); report(before);
    } else if (changed || info.game.deadline - info.now < 3_600_000) header();
    if (info.chat.length && $('#chatlog')) dlg.innerHTML = chatHtml();
  } catch (e) { if (e instanceof ApiError && (e.status === 401 || e.status === 404) && net === n) { toast(e.message); net = null; void online(openOnline); } } finally { n.busy = false; }
}
/** Sends my orders shortly after the last change. Changing something takes back "ready". */
function send(ready = false) {
  const n = net; if (!n || view.winners) return;
  n.ready = ready; clearTimeout(sendTimer);
  const turn = base!.turn;
  sendTimer = window.setTimeout(async () => {
    sendTimer = 0;
    try { await api('orders', { game: n.id, turn, orders, ready }); if (net === n) await sync(); }
    catch (e) { if (net !== n) return; n.ready = false; header(); toast((e as Error).message); if ((e as ApiError).status === 409) void sync(); }
  }, ready ? 0 : 700);
}
function chatHtml(): string {
  const ally = view.players.some(p => p.id !== ME && allied(view, ME, p.id));
  net!.read = net!.chat.at(-1)?.id ?? 0; remember('read' + net!.id, net!.read);
  const typed = document.querySelector<HTMLInputElement>('#say')?.value ?? '', secret = document.querySelector<HTMLInputElement>('#secret')?.checked ?? false;
  return `<div class="pad"><h2>Chat</h2><div id="chatlog" class="quest">${net!.chat.slice(-60).map(m => `<p><b style="color:${view.players[m.seat].color}">${esc(m.name)}${m.secret ? ' (team only)' : ''}:</b> ${esc(m.body)}</p>`).join('') || '<p class="soft">Nobody has said anything yet.</p>'}</div>
  <form id="chatf"><input id="say" name="say" maxlength="500" autocomplete="off" aria-label="Message" value="${esc(typed)}">${ally ? `<label class="row"><input type="checkbox" id="secret" ${secret ? 'checked' : ''}> Only for my ally</label>` : ''}<button class="hot">Send</button></form><button data-a="next">Close</button></div>`;
}
document.addEventListener('submit', async e => {
  if ((e.target as Element).id !== 'chatf' || !net) return;
  e.preventDefault();
  const input = $<HTMLInputElement>('#say'), body = input.value.trim(); if (!body) return;
  input.value = '';
  try { await api('say', { game: net.id, body, secret: !!document.querySelector<HTMLInputElement>('#secret')?.checked }); await sync(); header(); document.querySelector<HTMLInputElement>('#say')?.focus(); }
  catch (x) { input.value = body; toast((x as Error).message); }
});

const visits = () => new Set(view.ships.filter(x => x.owner === ME && x.at !== null && planetById(view, x.at)!.uncle).map(x => `${x.id}:${x.at}`));
function dropSelection() { if (sel && !(sel.kind === 'ship' ? shipById(view, sel.id) : planetById(view, sel.id))) sel = null; }
function endTurn() {
  if (net) { aiming = []; send(!net.ready); render(); return; }
  const before = visits(), full = base!;
  base = resolveTurn(full, full.players.map(p => p.id === ME ? orders : p.alive ? botOrders(viewFor(full, p.id), p.id) : []));
  orders = []; aiming = []; rebuild(); save(); dropSelection();
  render(); report(before);
}
/** Newspaper, uncle visits and the final result. */
function report(before: Set<string>) {
  const big = ['conquest', 'victory', 'diplomacy'], news = [...view.news].sort((a, b) => Number(big.includes(b.kind)) - Number(big.includes(a.kind)));
  popup(`<div class="paper pad"><h2>The Stefan Times</h2><p class="date"><span>Turn ${view.turn}</span><span>Price: one glass of red</span></p><ul>${news.map(n => `<li class="${big.includes(n.kind) ? 'big' : ''}">${esc(n.text)}</li>`).join('') || '<li>No news today.</li>'}</ul>${view.quests.length ? `<p><b>Open quests:</b> ${view.quests.map(q => `${esc(UNCLES[q.uncle].name)}, ${esc(UNCLES[q.uncle].quests[q.quest].title)} (${q.deadline - view.turn} turns left)`).join('; ')}</p>` : ''}${okBtn('Continue')}</div>`);
  for (const n of view.news) if (n.uncle) popup(uncleSays(n.uncle, n.text));
  const met = new Set(view.ships.filter(x => x.owner === ME && x.at !== null && !before.has(`${x.id}:${x.at}`)).map(x => planetById(view, x.at!)!.uncle).filter(Boolean) as UncleId[]);
  for (const u of met) popup(visitHtml(u));
  if (view.winners || (!view.players[ME].alive && (!net || view.news.some(n => n.text.startsWith(view.players[ME].name + ' has been wiped'))))) {
    const won = view.winners?.includes(ME);
    popup(`<div class="pad"><h2>${won ? 'You won the galaxy!' : view.winners ? 'You lost this one' : 'You have been wiped out'}</h2><p>${view.winners ? esc(view.winners.map(i => view.players[i].name).join(' and ')) + ` won after ${view.turn - 1} turns.` : 'The uncles raise a glass to you.'}</p><button class="hot" data-a="${net ? 'online' : 'restart'}">${net ? 'Back to my games' : 'New game'}</button><button data-a="next">Look at the map</button></div>`);
  }
}

/* ---------- input ---------- */
function sendTo(p: Planet) {
  let ok = 0;
  for (const id of aiming) {
    const x = shipById(view, id)!;
    if (give({ t: 'move', ship: id, dest: p.id, land: x.colonists > 0 && !p.uncle && p.owner !== ME })) ok++;
  }
  if (ok) { sel = aiming.length === 1 ? { kind: 'ship', id: aiming[0] } : sel; aiming = []; }
  render();
}
function act(a: string) {
  const [cmd, x, y, z] = a.split(':'), id = Number(x);
  switch (cmd) {
    case 'resume': { const s = load(); if (s) begin(s); return; }
    case 'online': queue = []; if (dlg.open) dlg.close(); base = null; net = null; clearTimeout(pollTimer); void online(openOnline); return;
    case 'chat': popup(chatHtml()); header(); return;
    case 'learn': return start(1, false, TUTORIAL_SEED, 0);
    case 'learned': lesson = lesson === STEPS.length - 1 ? null : lesson! + 1; save(); break;
    case 'quit': lesson = null; save(); break;
    case 'restart': queue = []; dlg.close(); return startScreen();
    case 'next': return next();
    case 'menu': return popup(`<div class="pad"><h2>Menu</h2><p class="soft">${net ? `${esc(net.info.game.name)}. Your orders are saved as you play.` : 'Your game saves itself in this browser.'}</p>${net ? '<button data-a="online">My games</button>' : ''}<button data-a="help">Rules</button><button data-a="restart">Back to start screen</button>${okBtn('Keep playing')}</div>`);
    case 'help': help(); return next();
    case 'players': return popup(playersPop());
    case 'pledge': give({ t: 'pledge', to: id, on: y === '1' }); dlg.innerHTML = playersPop(); break;
    case 'visit': return popup(visitHtml(x as UncleId));
    case 'accept': if (give({ t: 'acceptQuest', uncle: x as UncleId, quest: Number(y) })) dlg.innerHTML = visitHtml(x as UncleId); break;
    case 'deliver': {
      const q = view.quests.find(q => q.uncle === x);
      if (q && give({ t: 'deliverQuest', uncle: x as UncleId })) dlg.innerHTML = visitHtml(x as UncleId, UNCLES[x as UncleId].quests[q.quest].done);
      break;
    }
    case 'end': return endTurn();
    case 'undo': orders.pop(); aiming = []; rebuild(); save(); if (sel?.kind === 'ship' && !shipById(view, sel.id)) sel = null; break;
    case 'cancel': aiming = []; break;
    case 'zoom': cam.z = clampZ(cam.z * id); return drawCam();
    case 'fit': { const m = $('#map'); cam = { x: 600, y: 400, z: Math.min(m.clientWidth / 1200, m.clientHeight / 800) }; return drawCam(); }
    case 'ship': sel = { kind: 'ship', id }; aiming = []; break;
    case 'aim': aiming = [id]; break;
    case 'fleet': aiming = view.ships.filter(s => s.at === id && s.owner === ME && SHIPS[s.type].attack > 0 && s.type !== 'scout').map(s => s.id); break;
    case 'stop': give({ t: 'move', ship: id, dest: null }); break;
    case 'land': { const s = shipById(view, id)!; give({ t: 'move', ship: id, dest: s.dest, land: !s.land }); break; }
    case 'landhere': give({ t: 'move', ship: id, dest: shipById(view, id)!.at, land: true }); break;
    case 'cargo': give({ t: 'transfer', ship: id, metals: y === 'colonists' ? {} : { [y]: Number(z) }, colonists: y === 'colonists' ? Number(z) : 0 }); break;
    case 'build': give({ t: 'build', planet: id, kind: y as BuildKind }); break;
    case 'design': design = { ship: y as ShipType, engine: 'standard', weapon: 'laser' }; return popup(designHtml(id));
    case 'part': design = { ...design!, [y]: z }; dlg.innerHTML = designHtml(id); return;
    case 'yard': if (give({ t: 'ship', planet: id, ...design! })) next(); break;
  }
  if (base) { const side = $('aside').scrollTop; render(); $('aside').scrollTop = ['ship', 'aim'].includes(cmd) ? 0 : side; blinkEl?.scrollIntoView({ block: 'nearest' }); blinkEl = null; }
}
document.addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('[data-a]'); if (b && !(b as HTMLButtonElement).disabled) act(b.dataset.a!); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && aiming.length && !dlg.open) act('cancel'); });
addEventListener('resize', () => { const sky = document.querySelector<HTMLCanvasElement>('#sky'); if (sky) paintTitle(sky); else if (base && document.querySelector('#map')) drawCam(); });

const clampZ = (z: number) => Math.max(0.25, Math.min(4, z));
/** Drag to pan, wheel or pinch to zoom, tap to select. */
function mapInput() {
  const m = $<SVGSVGElement>('#map'), touch = new Map<number, { x: number; y: number }>();
  let moved = 0, pinched = false;
  const world = (cx: number, cy: number) => { const r = m.getBoundingClientRect(); return { x: cam.x + (cx - r.left - r.width / 2) / cam.z, y: cam.y + (cy - r.top - r.height / 2) / cam.z }; };
  const zoomAt = (f: number, cx: number, cy: number) => { const a = world(cx, cy); cam.z = clampZ(cam.z * f); const b = world(cx, cy); cam.x += a.x - b.x; cam.y += a.y - b.y; drawCam(); };
  m.addEventListener('pointerdown', e => { if (!touch.size) { moved = 0; pinched = false; } touch.set(e.pointerId, { x: e.clientX, y: e.clientY }); m.setPointerCapture(e.pointerId); });
  m.addEventListener('pointermove', e => {
    const old = touch.get(e.pointerId); if (!old) return;
    const other = [...touch].find(t => t[0] !== e.pointerId)?.[1], now = { x: e.clientX, y: e.clientY };
    if (other) { pinched = true; zoomAt(dist(now, other) / Math.max(1, dist(old, other)), (now.x + other.x) / 2, (now.y + other.y) / 2); }
    else { moved += dist(old, now); cam.x -= (now.x - old.x) / cam.z; cam.y -= (now.y - old.y) / cam.z; drawCam(); }
    touch.set(e.pointerId, now);
  });
  m.addEventListener('pointerup', e => { const tap = touch.has(e.pointerId) && touch.size === 1 && moved < 8 && !pinched; touch.delete(e.pointerId); if (tap) tapMap(world(e.clientX, e.clientY)); });
  m.addEventListener('pointercancel', e => touch.delete(e.pointerId));
  m.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
}
function tapMap(at: { x: number; y: number }) {
  const reach = Math.max(26, 24 / cam.z), near = <T extends { x: number; y: number }>(l: T[]) => l.filter(o => dist(o, at) < reach).sort((a, b) => dist(a, at) - dist(b, at))[0];
  const p = near(view.planets), x = near(view.ships.filter(s => s.at === null));
  if (aiming.length) { if (p) sendTo(p); return; }
  sel = x && (!p || dist(x, at) < dist(p, at)) ? { kind: 'ship', id: x.id } : p ? { kind: 'planet', id: p.id } : null;
  render(); $('aside').scrollTop = 0; blinkEl?.scrollIntoView({ block: 'nearest' }); blinkEl = null;
}
addEventListener('hashchange', () => { if (invited()) act('online'); });
const saved = !ONLINE && hot?.data?.base?.version === 3 ? hot.data as Saved : null;
if (invited()) void online(openOnline); else if (saved) begin(saved); else startScreen();
