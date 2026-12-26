import './style.css';
import { UNCLES } from '../content/uncles.ts';
import { botOrders } from '../engine/ai.ts';
import { buildCost, MAX_DEFENSE, MAX_MINES, SHIP_TYPES, SHIPS, TURN_LIMIT } from '../engine/data.ts';
import { allied, applyOrder, cargoUsed, dist, income, newGame, planetById, planetCount, resolveTurn, shipById, turnsNeeded, viewFor, visiting, winTarget } from '../engine/engine.ts';
import type { BuildKind, GameState, Order, Planet, Ship, ShipType, UncleId } from '../engine/types.ts';
import { drawMap } from './map.ts';
import { PORTRAITS } from './portraits.ts';
import { paintTitle } from './sprites.ts';
import { STEPS, TUTORIAL_SEED } from './tutorial.ts';

const ME = 0; // The human always sits in seat 0 until online play arrives.
const SAVE = 'uncles-galaxy-v1';
const BOTS = ['Admiral Noodle', 'Baroness Volt', 'The Beige Empire', 'Captain Rhubarb', 'Grumpf & Sons'];
const $ = <T extends Element = HTMLElement>(q: string) => document.querySelector<T>(q)!;
const esc = (x: unknown) => String(x).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

let base: GameState | null = null; // Truth at the start of the turn.
let view: GameState;               // What I see, with this turn's orders already applied.
let orders: Order[] = [];
let sel: { kind: 'planet' | 'ship'; id: number } | null = null;
let aiming: number[] = [];         // Ships waiting for a destination.
let cam = { x: 600, y: 400, z: 1 };
let queue: string[] = [];
const dlg = $<HTMLDialogElement>('#dlg');

let lesson: number | null = null;   // Current tutorial step.
const portrait = (u: UncleId, cls = '') => `<img class="px ${cls}" src="${PORTRAITS[u]}" alt="${esc(UNCLES[u].name)}">`;

interface Saved { base: GameState; orders: Order[]; lesson?: number | null }
const hot = (window as any).claude?.hot;
function load(): Saved | null {
  if (hot?.data?.base) return hot.data;
  try { const s = JSON.parse(localStorage.getItem(SAVE) ?? 'null'); return s?.base?.version === 1 ? s : null; } catch { return null; }
}
function save() { try { localStorage.setItem(SAVE, JSON.stringify({ base, orders, lesson })); } catch { /* storage can be blocked */ } }
hot?.snapshot?.(() => base ? { base, orders, lesson } : {});

function toast(text: string) {
  const t = $('#toast'); t.textContent = text; t.classList.add('on');
  clearTimeout((toast as any).t); (toast as any).t = setTimeout(() => t.classList.remove('on'), 2600);
}
function rebuild() {
  view = viewFor(base!, ME);
  orders = orders.filter(o => applyOrder(view, ME, o) === null);
}
function give(o: Order): boolean {
  const err = applyOrder(view, ME, o);
  if (err) { toast(err); return false; }
  orders.push(o); save(); return true;
}

/* ---------- start screen ---------- */
function startScreen() {
  base = null; lesson = null;
  $('#app').innerHTML = `<main class="start"><canvas id="sky" aria-hidden="true"></canvas><div class="box">
  <h1>Uncles of the galaxy</h1>
  <div class="trio">${(Object.keys(UNCLES) as UncleId[]).map(u => `<figure>${portrait(u)}<figcaption>${esc(UNCLES[u].name)}</figcaption></figure>`).join('')}</div>
  <form id="new"><label>Your name<input id="pname" maxlength="20" value="Commander" required></label>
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
function render() {
  const me = view.players[ME], mine = view.planets.filter(p => p.owner === ME);
  const ctx = { view, orders, sel, aiming };
  while (lesson !== null && STEPS[lesson]?.done?.(ctx)) { lesson++; save(); }
  const step = lesson === null ? null : STEPS[lesson];
  hint = step?.planet?.(ctx) ?? null;
  const goal = hint;
  $('#coach').innerHTML = step ? `<div class="coach">${portrait('florian')}<div><p>${step.text}</p><div class="row">${step.done ? '' : `<button class="hot" data-a="learned">${lesson === STEPS.length - 1 ? 'Finish' : 'Next'}</button>`}<span class="soft">Step ${lesson! + 1} of ${STEPS.length}</span>${lesson === STEPS.length - 1 ? '' : '<button class="plain" data-a="quit">Skip tutorial</button>'}</div></div></div>` : '';
  $('header').innerHTML = `<div class="stat"><b>${view.turn} / ${TURN_LIMIT}</b><span>Turn</span></div>
  <div class="stat"><b>${me.credits}</b><span>Credits (+${mine.reduce((n, p) => n + income(p), 0)})</span></div>
  <div class="stat"><b>${view.planets.filter(p => p.owner !== null && (view.teams ? p.owner < 2 : p.owner === ME)).length} / ${winTarget(view)}</b><span>${view.teams ? 'Team planets' : 'Planets to win'}</span></div>
  <div class="go"><button data-a="players">Rivals</button><button data-a="menu">Menu</button><button data-a="undo" ${orders.length ? '' : 'disabled'}>Undo</button><button class="hot" data-a="end" ${view.winners ? 'disabled' : ''}>End turn</button></div>`;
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
const known = (n: number) => n < 0 ? '?' : Math.floor(n);
const owner = (id: number | null) => id === null ? '<span class="soft">Unclaimed</span>' : `<span><i class="dot" style="background:${view.players[id].color}"></i>${esc(view.players[id].name)}</span>`;
function shipRow(x: Ship) {
  const load = [x.colonists && `${x.colonists} colonists`, x.minerals && `${x.minerals} minerals`].filter(Boolean).join(', ');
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
  const rich = `<p class="soft">Each mine digs ${p.mineralRate} minerals and ${p.fuelRate} fuel per turn.</p>`;
  if (p.owner !== ME) return `${head}<div class="facts">${p.owner === null ? '' : fact(known(p.colonists), 'Colonists') + fact(known(p.defense), 'Defense') + fact(known(p.mines), 'Mines')}</div>${rich}
    <p>${p.owner === null ? 'Send a ship with colonists to claim it. Even 10 are enough.' : allied(view, ME, p.owner) ? 'Your ally lives here. Your ships can refuel.' : 'To conquer it, shoot down the defense with warships, then land colonists. You need more than half as many as live there, and extra for each defense level left.'}</p>${ships}`;
  const build = (kind: BuildKind, label: string, level: number, max: number) => {
    const c = buildCost(kind, level), full = level >= max;
    return `<button class="item" data-a="build:${p.id}:${kind}" ${full || view.players[ME].credits < c.credits || p.minerals < c.minerals ? 'disabled' : ''}><span>${label}<small>${full ? 'Done' : `${c.credits} credits, ${c.minerals} minerals`}</small></span><b>${kind === 'shipyard' ? '' : `${level}/${max}`}</b></button>`;
  };
  const yard = p.shipyard ? `<h3>Shipyard</h3>${p.building ? `<p>${SHIPS[p.building].label} launches at the end of this turn.</p>` : `<div class="list">${SHIP_TYPES.map(t => {
    const c = SHIPS[t];
    return `<button class="item" data-a="yard:${p.id}:${t}" ${view.players[ME].credits < c.credits || p.minerals < c.minerals ? 'disabled' : ''}><span>${c.label}<small>${c.blurb}</small><small>${c.credits} credits, ${c.minerals} minerals</small></span></button>`;
  }).join('')}</div>`}` : '';
  const war = mine.filter(x => SHIPS[x.type].attack > 0 && x.type !== 'scout');
  return `${head}<div class="facts">${fact(p.minerals, 'Minerals')}${fact(Math.floor(p.fuel), 'Fuel')}${fact(p.colonists, 'Colonists')}</div>${rich}${ships}
  ${war.length > 1 ? `<button data-a="fleet:${p.id}">Send all ${war.length} warships</button>` : ''}
  <h3>Build</h3><div class="list">${build('mine', 'Mine', p.mines, MAX_MINES)}${build('defense', 'Defense', p.defense, MAX_DEFENSE)}${p.shipyard ? '' : build('shipyard', 'Shipyard', 0, 1)}</div>${yard}`;
}
function shipPanel(x: Ship): string {
  const c = SHIPS[x.type], p = x.at === null ? undefined : planetById(view, x.at), to = x.dest === null ? undefined : planetById(view, x.dest);
  const head = `<div><h2>${esc(x.name)}</h2>${owner(x.owner)}</div>`;
  const hull = fact(`${Math.ceil(x.hp)}/${c.hull}`, 'Hull') + fact(c.attack, 'Attack');
  if (x.owner !== ME) return `${head}<div class="facts">${hull}${fact(c.speed, 'Speed')}</div>`;
  const free = c.cargo - cargoUsed(x), home = p?.owner === ME ? p : undefined;
  const cargo = (what: 'colonists' | 'minerals', label: string) => {
    const have = home ? home[what] - (what === 'colonists' ? 10 : 0) : 0, max = Math.min(free, have), some = Math.min(max, 50);
    const b = (n: number, t: string) => `<button class="${t.toLowerCase()}" data-a="cargo:${x.id}:${what}:${n}" ${n === 0 ? 'disabled' : ''}>${t}</button>`;
    return `<div><p>${label}: <b>${x[what]}</b></p>${home ? `<div class="row">${b(Math.max(0, some), '+50')}${b(Math.max(0, max), 'Fill')}${b(-x[what], 'Unload')}</div>` : ''}</div>`;
  };
  return `${head}<div class="facts">${hull}${fact(`${Math.floor(x.fuel)}/${c.tank}`, 'Fuel')}${fact(`${cargoUsed(x)}/${c.cargo}`, 'Cargo')}${fact(c.speed, 'Speed')}</div>
  ${to ? `<p>Flying to <b>${esc(to.name)}</b>, arrives in ${turnsNeeded(x, to)} turn${turnsNeeded(x, to) === 1 ? '' : 's'}.</p>${to.uncle || !x.colonists ? '' : `<label class="row"><input type="checkbox" id="land" data-a="land:${x.id}" ${x.land ? 'checked' : ''}> Land colonists on arrival</label>`}` : `<p>${p ? `In orbit of <b>${esc(p.name)}</b>` : 'Drifting in space'}</p>`}
  <button class="hot" data-a="aim:${x.id}">${to ? 'Change destination' : 'Send somewhere'}</button>
  ${to ? `<button data-a="stop:${x.id}">Stop</button>` : ''}
  ${p && !p.uncle && p.owner !== ME && x.colonists && !to ? `<button data-a="landhere:${x.id}" ${x.land ? 'disabled' : ''}>${x.land ? 'Landing this turn' : 'Land colonists here'}</button>` : ''}
  ${p?.uncle ? `<button data-a="visit:${p.uncle}">Talk to ${esc(UNCLES[p.uncle].name)}</button>` : ''}
  <h3>Cargo</h3>${cargo('colonists', 'Colonists')}${cargo('minerals', 'Minerals')}${home ? '' : '<p class="soft">Load and unload at your own planets.</p>'}`;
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
  const can = q.need.resource === 'credits' ? view.players[ME].credits >= q.need.amount : visiting(view, ME, u).reduce((n, x) => n + x.minerals, 0) >= q.need.amount;
  return uncleSays(u, text, `<div class="quest"><h3>${esc(q.title)}</h3><p>${esc(q.brief)}</p><p class="soft">Bring ${q.need.amount} ${q.need.resource}. Reward: ${reward(i)}. ${active ? `${active.deadline - view.turn} turns left.` : `You get ${q.turns} turns.`}</p>
  ${active ? `<button data-a="deliver:${u}" ${can ? '' : 'disabled'}>${can ? 'Hand it over' : `You still need ${q.need.resource === 'credits' ? 'more credits' : 'minerals in your cargo hold'}`}</button>` : `<button data-a="accept:${u}:${i}">Accept quest</button>`}</div>`, 'Leave');
}
function help() {
  popup(`<div class="pad"><h2>How to win</h2><p>Own ${winTarget(view)} planets, ${view.teams ? `together with your partner ${esc(view.players[1].name)}` : 'alone or together with one ally'}. If nobody manages it by turn ${TURN_LIMIT}, the biggest empire wins.</p>
  <p><b>Everyone moves at the same time.</b> Give all your orders, then press End turn.</p>
  <p><b>Colonists</b> claim planets and pay taxes. <b>Mines</b> dig minerals and fuel. <b>Minerals and credits</b> buy ships.</p>
  <p><b>The uncles</b> live near the middle. Send a ship to visit them for quests. They will also bother you now and then.</p>${okBtn('Start')}</div>`);
}
function playersPop() {
  const target = view.players.map(p => {
    const mine = view.pledges[ME].includes(p.id), theirs = view.pledges[p.id].includes(ME);
    const label = mine && theirs ? 'End alliance' : theirs ? 'Accept alliance' : mine ? 'Withdraw offer' : 'Offer alliance';
    return `<div class="row" style="justify-content:space-between"><div>${owner(p.id)}<p class="soft">${p.alive ? `${planetCount(view, p.id)} planets${mine && theirs ? ', your ally' : ''}` : 'Wiped out'}</p></div>${p.id === ME || !p.alive || view.teams ? '' : `<button data-a="pledge:${p.id}:${mine ? 0 : 1}">${label}</button>`}</div>`;
  });
  return `<div class="pad"><h2>Rivals</h2>${target.join('')}<p class="soft">${view.teams ? 'Teams of two are fixed in this game. Partners win together.' : 'You can have one ally.'} Allies share the victory, do not shoot each other and can refuel at each other's planets.</p>${okBtn()}</div>`;
}

function endTurn() {
  const before = new Set(view.ships.filter(x => x.owner === ME && x.at !== null && planetById(view, x.at)!.uncle).map(x => `${x.id}:${x.at}`));
  const full = base!;
  base = resolveTurn(full, full.players.map(p => p.id === ME ? orders : p.alive ? botOrders(viewFor(full, p.id), p.id) : []));
  orders = []; aiming = []; rebuild(); save();
  if (sel && !(sel.kind === 'ship' ? shipById(view, sel.id) : planetById(view, sel.id))) sel = null;
  render();
  const big = ['conquest', 'victory', 'diplomacy'], news = [...view.news].sort((a, b) => Number(big.includes(b.kind)) - Number(big.includes(a.kind)));
  popup(`<div class="paper pad"><h2>The Stefan Times</h2><p class="date"><span>Turn ${view.turn}</span><span>Price: one glass of red</span></p><ul>${news.map(n => `<li class="${big.includes(n.kind) ? 'big' : ''}">${esc(n.text)}</li>`).join('') || '<li>No news today.</li>'}</ul>${okBtn('Continue')}</div>`);
  for (const n of view.news) if (n.uncle) popup(uncleSays(n.uncle, n.text));
  const met = new Set(view.ships.filter(x => x.owner === ME && x.at !== null && !before.has(`${x.id}:${x.at}`)).map(x => planetById(view, x.at!)!.uncle).filter(Boolean) as UncleId[]);
  for (const u of met) popup(visitHtml(u));
  if (view.winners || !view.players[ME].alive) {
    const won = view.winners?.includes(ME);
    popup(`<div class="pad"><h2>${won ? 'You won the galaxy!' : view.winners ? 'You lost this one' : 'You have been wiped out'}</h2><p>${view.winners ? esc(view.winners.map(i => view.players[i].name).join(' and ')) + ` won after ${view.turn - 1} turns.` : 'The uncles raise a glass to you.'}</p><button class="hot" data-a="restart">New game</button><button data-a="next">Look at the map</button></div>`);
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
    case 'learn': return start(1, false, TUTORIAL_SEED, 0);
    case 'learned': lesson = lesson === STEPS.length - 1 ? null : lesson! + 1; save(); break;
    case 'quit': lesson = null; save(); break;
    case 'restart': queue = []; dlg.close(); return startScreen();
    case 'next': return next();
    case 'menu': return popup(`<div class="pad"><h2>Menu</h2><p class="soft">Your game saves itself in this browser.</p><button data-a="help">Rules</button><button data-a="restart">Back to start screen</button>${okBtn('Keep playing')}</div>`);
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
    case 'cargo': give({ t: 'transfer', ship: id, minerals: y === 'minerals' ? Number(z) : 0, colonists: y === 'colonists' ? Number(z) : 0 }); break;
    case 'build': give({ t: 'build', planet: id, kind: y as BuildKind }); break;
    case 'yard': give({ t: 'ship', planet: id, ship: y as ShipType }); break;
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
const saved = hot?.data?.base ? hot.data as Saved : null;
if (saved) begin(saved); else startScreen();
