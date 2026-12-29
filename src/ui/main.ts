import './style.css';
import { BABSI, CAST } from '../content/babsi.ts';
import { GAME } from '../content/name.ts';
import { UNCLES } from '../content/uncles.ts';
import { HELPER_IDS, HELPERS } from '../content/helpers.ts';
import { isCalm } from '../engine/boss.ts';
import { BIGP } from '../content/bigp.ts';
import { foresee } from '../engine/seer.ts';
import type { Vision } from '../engine/seer.ts';
import { botOrders } from '../engine/ai.ts';
import { ALLIES_FROM, BOSS_FROM, BOSS_HEAL, buildCost, burnOf, DINNER_TURNS, dinnerCost, ENGINES, FREE_TIPS, HOLD, MAX_DEFENSE, MAX_MINES, METALS, metalSum, MIN_COLONY, SEER_REST, SHIP_TYPES, shipCost, SHIPS, speedOf, TURN_LIMIT, WEAPONS } from '../engine/data.ts';
import type { Cost } from '../engine/data.ts';
import { allied, applyOrder, cargoUsed, dist, fuelNeeded, helping, income, newGame, teamOf, planetById, resolveTurn, restsUntil, seerPrice, seerRests, shipById, sideOf, taxes, turnsNeeded, troopsNeeded, viewFor, visiting, winTarget } from '../engine/engine.ts';
import type { BuildKind, CastId, Design, EngineType, GameState, HelperId, Metal, Order, Planet, Ship, ShipType, UncleId, WeaponType } from '../engine/types.ts';
import { $, esc } from './html.ts';
import { lang, langSwitch, setLang, T, tr } from './lang.ts';
import type { Lang } from '../content/i18n.ts';
import { drawMap } from './map.ts';
import { api, ApiError, bellHtml, invited, ONLINE, online, redrawOnline, stopPolling, timeLeft } from './online.ts';
import type { Chat, GameInfo } from './online.ts';
import { PORTRAITS } from './portraits.ts';
import { paperHtml, turnLeaf } from './paper.ts';
import { helperSprite } from './scenes.ts';
import { helperName, setNames } from './names.ts';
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
const portrait = (u: CastId, cls = '') => `<img class="px ${cls}" src="${PORTRAITS[u]}" alt="${esc(tr(CAST[u].name))}">`;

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
  if (err) { toast(tr(err)); return false; }
  orders.push(o); save(); return true;
}

/* ---------- start screen ---------- */
function startScreen() {
  base = null; lesson = null; net = null; ME = 0; stopPolling(); clearTimeout(pollTimer);
  $('#app').innerHTML = `<main class="start"><canvas id="sky" aria-hidden="true"></canvas><div class="box">
  <div class="half">${langSwitch()}<h1>${GAME}</h1>
  <div class="trio">${(Object.keys(CAST) as CastId[]).map(u => `<figure>${portrait(u)}<figcaption>${esc(tr(CAST[u].name))}</figcaption></figure>`).join('')}</div></div><div class="half">
  <form>${ONLINE ? `<button type="button" class="hot" data-a="online">${T`Play online with family`}</button>` : ''}${load() ? `<button type="button" data-a="resume">${T`Continue saved game`}</button>` : ''}<button type="button" data-a="learn">${T`Tutorial (5 minutes)`}</button></form>
  <details class="alone" ${ONLINE && small() ? '' : 'open'}><summary>${T`Practice alone`}</summary><form id="new"><label>${T`Your name`}<input id="pname" maxlength="20" value="Commander" required></label>
  <label>${T`Game`}<select id="mode"><option value="1">${T`You against 1 computer`}</option><option value="3" selected>${T`You against 3 computers`}</option><option value="5">${T`You against 5 computers`}</option><option value="t3">${T`Teams of two, 4 players`}</option><option value="t5">${T`Teams of two, 6 players`}</option><option value="T5">${T`Teams of three, 6 players`}</option></select></label>
  <button class="hot">${T`Start game`}</button></form></details></div></div></main>`;
  const sky = $<HTMLCanvasElement>('#sky'); paintTitle(sky); fit.disconnect(); fit.observe(sky);
  $('#new').addEventListener('submit', e => {
    e.preventDefault();
    const mode = $<HTMLSelectElement>('#mode').value, teams = /t/i.test(mode);
    start(Number(teams ? mode[1] : mode), teams ? mode[0] === 'T' ? 3 : 2 : 0, Date.now() % 2 ** 31, learned() ? null : 0);
    if (learned()) help();
  });
}
function start(bots: number, team: 0 | 2 | 3, seed: number, step: number | null = null) {
  stopPolling();
  const name = document.querySelector<HTMLInputElement>('#pname')?.value.trim() || 'Commander';
  begin({ base: newGame({ seed, teams: team > 0, teamSize: team || 2, players: [{ name, isBot: false }, ...BOTS.slice(0, bots).map(name => ({ name, isBot: true }))] }), orders: [], lesson: step });
}
/** The first game ever comes with the guide, whatever kind of game it is. */
const learned = () => remember('learned') !== '';
function begin(s: Saved) {
  base = s.base; orders = s.orders; lesson = s.lesson ?? null; rebuild(); if (!net) save();
  const home = view.planets.find(p => p.owner === ME);
  sel = null; aiming = [];
  $('#app').innerHTML = `<main class="game"><header></header><div id="coach"></div><div class="mapbox"><svg id="map" role="img" aria-label="${T`Star map`}"></svg><div id="banner"></div>
  <div class="zoom"><button data-a="zoom:1.35" aria-label="${T`Zoom in`}">+</button><button data-a="zoom:0.74" aria-label="${T`Zoom out`}">−</button><button data-a="fit" aria-label="${T`Show whole map`}">⤢</button></div><div id="boss"></div></div><aside><div class="grip"></div><div class="side"></div></aside></main>`;
  coachSmall = false; focusKey = ''; setSheet(0); gripInput(); mapInput(); fit.disconnect(); fit.observe($('.mapbox'));
  const box = $('.mapbox').getBoundingClientRect();
  cam = { x: home?.x ?? 600, y: home?.y ?? 400, z: Math.min(box.width, box.height) / 420 };
  render();
}

/* ---------- phone layout ---------- */
/** Phones and small tablets: the side panel becomes a sheet that slides up from the bottom. The same rule stands in style.css. */
const phone = matchMedia('(max-width:820px),(max-height:500px)');
function small() { return phone.matches; }
let sheet: 0 | 1 | 2 = 0;           // Closed, half, full.
let coachSmall = false, focusKey = '';
function setSheet(n: number) { sheet = Math.max(0, Math.min(2, n)) as 0 | 1 | 2; const g = document.querySelector<HTMLElement>('.game'); if (g) { g.dataset.sheet = String(sheet); grip(); } }
function grip() {
  const x = sel?.kind === 'ship' ? shipById(view, sel.id) : undefined, p = sel?.kind === 'planet' ? planetById(view, sel.id) : undefined;
  const title = x ? tr(x.name) : p ? p.uncle ? tr(UNCLES[p.uncle].name) : p.name : view.turn <= FREE_TIPS && !net?.ready ? T`Tips and fleet` : T`Your fleet`;
  $('.grip').innerHTML = `${x || p ? `<button data-a="back" aria-label="${T`Your fleet`}">‹</button>` : ''}<button class="name" data-a="sheet" aria-expanded="${sheet > 0}"><i></i>${esc(title)}</button>${sheet < 2 ? `<button data-a="sheet:1" aria-label="${T`Bigger`}">▲</button>` : ''}${sheet > 0 ? `<button data-a="sheet:-1" aria-label="${T`Smaller`}">▼</button>` : ''}`;
}
/** Swipe the handle up or down. */
function gripInput() {
  let from: number | null = null;
  const g = $('.grip');
  g.addEventListener('pointerdown', e => { from = e.clientY; });
  g.addEventListener('pointermove', e => {
    if (from === null || Math.abs(e.clientY - from) < 28) return;
    const up = e.clientY < from; from = null; swiped = Date.now(); setSheet(sheet + (up ? 1 : -1)); keepInView();
  });
  for (const t of ['pointerup', 'pointercancel']) g.addEventListener(t, () => { from = null; });
}
let swiped = 0;
/** The map gets smaller when the sheet opens. What I picked has to stay on it. */
function keepInView() {
  const o = !small() || !sel ? undefined : sel.kind === 'ship' ? shipById(view, sel.id) : planetById(view, sel.id); if (!o) return;
  const m = $('#map'), w = m.clientWidth / 2, h = m.clientHeight / 2; if (h < 30) return;
  const pan = (at: number, c: number, room: number) => { const d = (at - c) * cam.z; return Math.abs(d) > room ? c + (d - Math.sign(d) * room) / cam.z : c; };
  cam.x = pan(o.x, cam.x, Math.max(0, w - 70)); cam.y = pan(o.y, cam.y, Math.max(0, h - 50)); drawCam();
}
/** Redraws when the space really has changed, which phones report late. */
const fit = new ResizeObserver(() => { const sky = document.querySelector<HTMLCanvasElement>('#sky'); if (sky) paintTitle(sky); else if (base && document.querySelector('#map')) drawCam(); });

/* ---------- drawing ---------- */
function header() {
  const me = view.players[ME];
  $('header').innerHTML = `<div class="stats"><div class="stat"><b>${view.turn} / ${TURN_LIMIT}</b><span>${T`Turn`}</span></div>
  <div class="stat"><b>${me.credits}</b><span>${T`Credits (+${taxes(view, ME)})`}</span></div>
  <div class="stat"><b>${sideOf(view, ME).reduce((n, id) => n + view.scores[id], 0)} / ${winTarget(view, sideOf(view, ME).length)}</b><span>${view.teams ? T`Team planets` : T`Planets to win`}</span></div></div>
  <div class="go">${view.turn <= FREE_TIPS ? `<button data-a="ideas">${T`What now?`}</button>` : `<button data-a="bigp" ${view.winners || !view.players[ME].alive ? 'disabled' : ''}>Big P</button>`}<button data-a="players">${T`Rivals`}</button><button data-a="menu">${T`Menu`}</button><button data-a="undo" ${orders.length ? '' : 'disabled'}>${T`Undo`}</button>${net ? `<button data-a="chat">Chat${unread() ? ` (${unread()})` : ''}</button>` : ''}<button class="hot" data-a="end" ${view.winners || !view.players[ME].alive ? 'disabled' : ''}>${net?.ready ? T`Not ready yet` : T`End turn`}</button></div>${netLine()}`;
  const b = view.boss;
  $('#boss').innerHTML = b ? `<button data-a="babsi" aria-label="${T`Dr. Babsi is here`}">${portrait('babsi')}<i style="width:${Math.max(3, b.hp / b.max * 100)}%"></i></button>` : '';
}
function render() {
  const at = sel?.kind === 'planet' ? planetById(view, sel.id) : undefined;
  if (at?.uncle) discover('uncle'); else if (at?.owner === ME) discover('home'); else if (sel?.kind === 'ship' && shipById(view, sel.id)?.owner === ME) discover('ship');
  const ctx = { view, orders, sel, aiming, me: ME };
  while (lesson !== null && STEPS[lesson]?.done?.(ctx)) { lesson++; if (!net) save(); }
  const step = lesson === null ? null : STEPS[lesson];
  hint = step?.planet?.(ctx) ?? null;
  const goal = hint;
  const count = `<span class="soft">${T`Step ${lesson! + 1} of ${STEPS.length}`}</span>`, last = lesson === STEPS.length - 1;
  $('#coach').innerHTML = !step ? '' : coachSmall && small() ? `<button class="coach min" data-a="coach"><span>Captain Flo</span>${count}<span aria-hidden="true">▼</span></button>`
    : `<div class="coach">${portrait('florian')}<div><p>${tr(step.text)}</p><div class="row">${step.done ? '' : `<button class="hot" data-a="learned">${last ? T`Finish` : T`Next`}</button>`}${count}${last ? '' : `<button class="plain" data-a="quit">${T`Skip tutorial`}</button>`}<button class="fold" data-a="coach" aria-label="${T`Smaller`}">▲</button></div></div></div>`;
  header();
  $('.side').innerHTML = panel(); grip();
  const first = aiming.length ? shipById(view, aiming[0]) : null;
  $('#banner').innerHTML = first ? `<div class="banner"><span>${aiming.length > 1 ? T`Tap a planet to send ${aiming.length} ships.` : T`Tap a planet to send ${esc(tr(first.name))}.`}</span><button data-a="cancel">${T`Cancel`}</button></div>` : '';
  const target = step?.at?.(ctx), el = target ? document.querySelector<HTMLElement>(target) : null, key = `${lesson}:${goal}:${target}`;
  // The guide opens or closes the sheet once for every new thing to tap.
  if (step && key !== focusKey) { focusKey = key; if (goal !== null) setSheet(0); else if (el?.closest('aside')) setSheet(Math.max(1, sheet)); }
  if (el) { el.classList.add('blink'); if (el.closest('aside')) blinkEl = el; }
  if (goal !== null) showPlanet(planetById(view, goal)!);
  drawCam(); paint();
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
  m.classList.toggle('far', cam.z < 0.45); m.classList.toggle('mid', cam.z < 0.8);
  m.setAttribute('viewBox', `${cam.x - w / 2} ${cam.y - h / 2} ${w} ${h}`);
}
const fact = (v: unknown, l: string) => `<div><b>${v}</b><span>${l}</span></div>`;
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const metalFacts = (m: Record<Metal, number>) => METALS.map(k => fact(m[k], cap(tr(k)))).join('');
const price = (c: Cost) => [T`${c.credits} credits`, ...METALS.filter(m => c[m]).map(m => `${c[m]} ${tr(m)}`)].join(', ');
const canPay = (p: Planet, c: Cost) => view.players[ME].credits >= c.credits && METALS.every(m => p.metals[m] >= c[m]);
const known = (n: number) => n < 0 ? '?' : Math.floor(n);
const owner = (id: number | null) => id === null ? `<span class="soft">${T`Unclaimed`}</span>` : `<span><i class="dot" style="background:${view.players[id].color}"></i>${esc(view.players[id].name)}</span>`;
function shipRow(x: Ship) {
  const load = [x.colonists && T`${x.colonists} colonists`, ...METALS.map(m => x.metals[m] && `${x.metals[m]} ${tr(m)}`)].filter(Boolean).join(', ');
  const to = x.dest === null ? '' : T`to ${planetById(view, x.dest)!.name}`;
  return `<button class="item" data-a="ship:${x.id}"><span><i class="dot" style="background:${view.players[x.owner].color}"></i>${esc(tr(x.name))}<small>${esc([to, load].filter(Boolean).join(' / ') || (x.owner === ME ? T`Waiting for orders` : view.players[x.owner].name))}</small></span><span aria-hidden="true">›</span></button>`;
}
function panel(): string {
  if (sel?.kind === 'ship') { const x = shipById(view, sel.id); if (x) return shipPanel(x); }
  if (sel?.kind === 'planet') { const p = planetById(view, sel.id); if (p) return planetPanel(p); }
  const fleet = view.ships.filter(x => x.owner === ME);
  return `${ideas()}<h2>${T`Your fleet`}</h2><div class="list">${fleet.map(shipRow).join('') || `<p class="soft">${T`No ships yet. Build one at a shipyard.`}</p>`}</div>`;
}
/** Nearest free planet this ship can settle from where it is, and how many colonists it would take along. */
function settleGoal(x: Ship): { to: Planet; load: number } | null {
  const from = x.at === null ? undefined : planetById(view, x.at);
  if (from?.owner !== ME || x.dest !== null || cargoUsed(x)) return null;
  const load = Math.min(SHIPS[x.type].cargo, 150, from.colonists - 200); if (load < MIN_COLONY) return null;
  const taken = view.ships.filter(y => y.owner === ME && y.land).map(y => y.dest);
  const to = view.planets.filter(p => p.owner === null && !p.uncle && !taken.includes(p.id) && load >= troopsNeeded(p) + 20 && fuelNeeded(x, p) <= x.fuel).sort((a, b) => dist(x, a) - dist(x, b))[0];
  return to ? { to, load } : null;
}
/** Things to discover before the first good moves are listed. Once somebody has seen them all, they never come back. */
const PLACES = ['home', 'ship', 'yard', 'uncle', 'rivals'] as const;
const places = () => Number(remember('explored')) || 0;
const exploring = () => lesson === null && view.turn === 1 && !view.winners && places() !== 31;
function discover(what: typeof PLACES[number]) {
  if (!exploring()) return;
  const seen = places() | 1 << PLACES.indexOf(what); remember('explored', seen);
  if (seen === 31) toast(T`Well explored! Now you find tips under What now?`);
}
function exploreHtml(): string {
  const home = view.planets.find(p => p.owner === ME && p.shipyard), cargo = view.ships.find(x => x.owner === ME && x.type === 'freighter'), uncle = home && view.planets.filter(p => p.uncle).sort((a, b) => dist(a, home) - dist(b, home))[0];
  const rows: [string, string, string][] = [
    [`planet:${home?.id}`, T`Your home planet`, T`What does it have, and what could you build there?`],
    [`ship:${cargo?.id}`, T`A Freighter`, T`How much fits in, and how far does it fly?`],
    [`design:${home?.id}:frigate`, T`The shipyard`, T`Look at a Frigate and its weapons. You do not have to buy it.`],
    [`planet:${uncle?.id}`, T`An uncle`, T`What does he want, and who works for him?`],
    ['players', T`Your rivals`, T`Who is in the game, and who is on your side?`]];
  return `<h2>${T`Look around first`}</h2><p class="soft">${T`There is no hurry in the first turn. When you have seen all five, tips for good moves appear here.`}</p><div class="list">${rows.map(([a, t, d], i) => `<button class="item idea" data-a="${a}"><span>${places() >> i & 1 ? '☑' : '☐'} ${t}<small>${d}</small></span><span aria-hidden="true">›</span></button>`).join('')}</div>`;
}
/** A short to-do list for this turn. Tapping an entry leads there. */
function ideas(): string {
  if (view.winners || !view.players[ME].alive || net?.ready) return '';
  if (exploring()) return exploreHtml();
  if (view.turn > FREE_TIPS && !asked()) return seerRests(view, ME) ? '' : `<button class="item idea seer" data-a="bigp">${portrait('bigp')}<span>${T`Stuck? Ask Big P`}<small>${T`The fortune teller sells good moves and the plans of your rivals.`}</small></span><span aria-hidden="true">›</span></button>`;
  const mine = view.planets.filter(p => p.owner === ME), out: [string, string, string][] = [], b = view.boss;
  const enemies = view.ships.filter(x => !allied(view, ME, x.owner) && x.type !== 'scout' && SHIPS[x.type].attack > 0);
  const weakest = mine.filter(p => p.defense < 4 && canPay(p, buildCost('defense', p.defense)) && enemies.some(x => dist(x, p) < 200)).sort((a, c) => a.defense - c.defense)[0];
  if (weakest) out.push([`planet:${weakest.id}`, T`Protect ${esc(weakest.name)}`, T`Foreign warships are close, and the defense is weak. Build some defense.`]);
  const settler = view.ships.filter(x => x.owner === ME && x.type === 'freighter').map(x => ({ x, goal: settleGoal(x) })).find(q => q.goal);
  if (b?.target != null && allied(view, ME, planetById(view, b.target)!.owner ?? -1) && !isCalm(view, ME)) out.push(['babsi', T`Dr. Babsi is coming to you!`, T`Promise her dinner, or get your warships ready.`]);
  if (settler) out.push([`ship:${settler.x.id}`, T`Settle ${esc(settler.goal!.to.name)}`, T`${esc(tr(settler.x.name))} could take ${settler.goal!.load} colonists there. Have a look at the ship and decide.`]);
  const yard = mine.find(p => p.shipyard && !p.building && canPay(p, shipCost({ ship: 'freighter', engine: 'standard', weapon: 'laser' })));
  if (yard) out.push([`planet:${yard.id}`, T`Build a ship`, T`The shipyard on ${esc(yard.name)} is free. Freighters settle planets, frigates protect them.`]);
  const dig = mine.filter(p => p.mines < 8 && canPay(p, buildCost('mine', p.mines))).sort((a, c) => a.mines - c.mines)[0];
  if (dig) out.push([`planet:${dig.id}`, T`Build a mine on ${esc(dig.name)}`, T`Mines bring metal and fuel every turn.`]);
  const talk = view.planets.find(p => p.uncle && !view.quests.some(q => q.uncle === p.uncle) && visiting(view, ME, p.uncle).length);
  if (talk) out.push([`visit:${talk.uncle}`, T`Talk to ${esc(tr(UNCLES[talk.uncle!].name))}`, T`He has quests, and helpers you can hire.`]);
  const scout = view.ships.find(x => x.owner === ME && x.type === 'scout' && x.dest === null && x.at !== null && !planetById(view, x.at)!.uncle);
  if (scout && !talk) out.push([`ship:${scout.id}`, T`Visit an uncle`, T`Send your Scout to one of the portraits on the map. Uncles have quests and helpers.`]);
  const weak = view.planets.filter(p => p.owner !== null && !allied(view, ME, p.owner) && p.defense >= 0 && p.defense < 3 && p.colonists >= 0).sort((a, c) => a.colonists - c.colonists)[0];
  if (weak && view.turn > 5) out.push([`planet:${weak.id}`, T`Attack ${esc(weak.name)}`, T`It belongs to ${esc(view.players[weak.owner!].name)} and is weakly defended.`]);
  return `<h2>${T`What now?`}</h2>${out.length ? `<div class="list">${out.slice(0, 5).map(([a, t, d]) => `<button class="item idea" data-a="${a}"><span>${t}<small>${d}</small></span><span aria-hidden="true">›</span></button>`).join('')}</div>` : ''}<p class="soft">${out.length ? T`When you are done, press End turn.` : T`Everything is busy. Press End turn.`}</p>`;
}
/** Has Big P been paid this turn? For good moves, or for the plans of one rival. */
const asked = (rival?: number) => orders.some(o => o.t === 'seer' && o.rival === rival);
/** The fortune teller and his price list. A vision replaces his greeting. */
function bigpHtml(text = BIGP.greetings[view.turn % BIGP.greetings.length], vision = ''): string {
  const metal = Math.max(0, ...view.planets.filter(p => p.owner === ME).map(p => metalSum(p.metals)));
  const rest = seerRests(view, ME), nap = `<p class="soft">${T`Big P is resting until turn ${rest}`}</p>`;
  const pay = (kind: 'tips' | 'rival', id = '') => rest ? '' : `<div class="row pay">${(['credits', 'metal'] as const).map(w => `<button data-a="ask:${w}:${id}" ${(w === 'credits' ? view.players[ME].credits : metal) < seerPrice(view, ME, kind)[w] ? 'disabled' : ''}>${w === 'credits' ? T`${seerPrice(view, ME, kind).credits} credits` : T`${seerPrice(view, ME, kind).metal} tons of metal`}</button>`).join('')}</div>`;
  const rivals = view.players.filter(p => p.alive && !allied(view, ME, p.id));
  return uncleSays('bigp', text, `${vision}${rest ? nap : ''}<div class="quest"><h3>${T`Good moves for this turn`}</h3><p class="soft">${T`A list of what you should do now. One tap leads you there.`}</p>${view.turn <= FREE_TIPS ? `<p>${T`Still free. Press What now?`}</p>` : asked() ? `<button data-a="ideas">${T`Show the list`}</button>` : pay('tips')}</div>
  <div class="quest"><h3>${T`What is a rival planning?`}</h3><p class="soft">${T`Where ships fly, where colonists land, and what is being built. The ball is foggy: about one in four statements is only half true.`}</p>${rivals.map(p => asked(p.id) ? `<p>${owner(p.id)}</p><button data-a="vision:${p.id}">${T`Look again`}</button>` : rest ? '' : `<p>${owner(p.id)}</p>${pay('rival', String(p.id))}`).join('')}</div>
  <p class="soft">${T`Every purchase makes him more expensive. Then he rests for ${SEER_REST} turns.`}</p>`, T`Leave`);
}
/** Looks into the ball. Online the server knows the plans, so it has to hear about the payment first. */
async function look(rival: number) {
  let vision: Vision[];
  const n = net, turn = base!.turn;
  try {
    if (n) {
      clearTimeout(sendTimer); sendTimer = 0;
      await api('orders', { game: n.id, turn, orders, ready: false });
      vision = (await api<{ vision: Vision[] }>('seer', { game: n.id, turn, rival })).vision;
      if (net !== n || base!.turn !== turn) return;
    } else vision = foresee(base!, ME, rival, botOrders(viewFor(base!, rival), rival));
  } catch (e) { toast((e as Error).message); return; }
  const name = esc(view.players[rival].name);
  show(bigpHtml(undefined, `<div class="quest ball"><h3>${T`The plans of ${name}`}</h3>${vision.map(v => `<p class="${v.danger ? 'danger' : ''}">${v.danger ? T`<b>Aimed at you!</b> ` : ''}${esc(tr(v.text))}</p>`).join('') || `<p>${T`I see fog, and somebody who has not decided yet.`}</p>`}</div>`));
  dlg.scrollTop = 0; render();
}
/** His two helpers, with price or resting time. */
function helpersHtml(u: UncleId): string {
  const here = visiting(view, ME, u).length > 0;
  return `<h3>${T`Helpers for hire`}</h3><div class="list">${HELPER_IDS.filter(id => HELPERS[id].uncle === u).map(id => {
    const h = HELPERS[id], rest = restsUntil(view, id, ME), busy = helping(view, id, ME) && (id === 'scoop' || id === 'inky');
    return `<button class="item helper" data-a="hire:${id}" ${!here || rest || view.players[ME].credits < h.cost ? 'disabled' : ''}><img class="px" src="${helperSprite(id, h.color)}" alt=""><span>${esc(helperName(id))}<small>${tr(h.skill)}</small>${rest ? `<small>"${tr(h.line)}"</small>` : ''}<small>${rest ? busy ? T`Working for you. Back in turn ${rest}.` : T`Resting until turn ${rest}` : T`${h.cost} credits`}</small></span></button>`;
  }).join('')}</div>${here ? '' : `<p class="soft">${T`You can hire them when one of your ships is here.`}</p>`}`;
}
function planetPanel(p: Planet): string {
  const orbit = view.ships.filter(x => x.at === p.id), mine = orbit.filter(x => x.owner === ME);
  const ships = orbit.length ? `<h3>${T`In orbit`}</h3><div class="list">${orbit.map(shipRow).join('')}</div>` : '';
  if (p.uncle) {
    const u = UNCLES[p.uncle], q = view.quests.find(q => q.uncle === p.uncle)?.quest ?? u.quests.findIndex((_, k) => !view.completed[ME].includes(`${u.id}:${k}`));
    return `<div class="row face">${portrait(p.uncle)}<div><h2>${esc(tr(u.name))}</h2><p class="soft">${esc(tr(u.title))}</p><p class="soft">${esc(p.name)}</p></div></div>
    <p>${esc(tr(line(p.uncle)))}</p>${mine.length ? `<button class="hot" data-a="visit:${p.uncle}">${T`Talk to ${esc(tr(u.name))}`}</button>` : ''}
    ${q >= 0 ? `<div class="quest"><h3>${esc(tr(u.quests[q].title))}</h3><p>${esc(tr(u.quests[q].brief))}</p>${mine.length ? '' : `<p class="soft">${T`Send any ship here to accept. It is refueled for free.`}</p>`}</div>` : ''}${helpersHtml(p.uncle)}${ships}`;
  }
  const head = `<div><h2>${esc(p.name)}</h2>${owner(p.owner)}</div>`;
  const rich = `<p class="soft">${T`Each mine digs ${METALS.filter(m => p.rates[m]).map(m => `${p.rates[m]} ${tr(m)}`).join(', ')} and ${p.fuelRate} fuel per turn.`}</p>`;
  if (p.owner !== ME) return `${head}<div class="facts">${p.owner === null ? fact(p.colonists, T`Natives`) : fact(known(p.colonists), T`Colonists`) + fact(known(p.defense), T`Defense`) + fact(known(p.mines), T`Mines`)}</div>${rich}
    <p>${p.owner === null ? p.colonists ? T`Natives live here. Land more than ${Math.floor(p.colonists / 2)} colonists to win them over. A planet counts for victory from ${MIN_COLONY} colonists.` : T`Nobody lives here. Land colonists to claim it. It counts for victory from ${MIN_COLONY} colonists.` : allied(view, ME, p.owner) ? T`Your ally lives here. Your ships can refuel.` : T`To conquer it, shoot down the defense with warships, then land colonists. You need more than half as many as live there, and extra for each defense level left.`}</p>${ships}`;
  const build = (kind: BuildKind, label: string, level: number, max: number) => {
    const c = buildCost(kind, level), full = level >= max;
    return `<button class="item" data-a="build:${p.id}:${kind}" ${full || !canPay(p, c) ? 'disabled' : ''}><span>${label}<small>${full ? T`Done` : price(c)}</small></span><b>${kind === 'shipyard' ? '' : `${level}/${max}`}</b></button>`;
  };
  const yard = p.shipyard ? `<h3>${T`Shipyard`}</h3>${p.building ? `<p>${T`${tr(SHIPS[p.building.ship].label)} launches at the end of this turn.`}</p>` : `<div class="list">${SHIP_TYPES.map(t => {
    const c = shipCost({ ship: t, engine: 'standard', weapon: 'laser' });
    return `<button class="item" data-a="design:${p.id}:${t}"><span>${tr(SHIPS[t].label)}<small>${tr(SHIPS[t].blurb)}</small><small>${T`from ${price(c)}`}</small></span><span aria-hidden="true">›</span></button>`;
  }).join('')}</div>`}` : '';
  const war = mine.filter(x => SHIPS[x.type].attack > 0 && x.type !== 'scout');
  return `${head}<div class="facts">${metalFacts(p.metals)}${fact(Math.floor(p.fuel), T`Fuel`)}${fact(p.colonists, T`Colonists`)}${fact(p.defense, T`Defense`)}</div>${rich}<p class="soft">${T`Taxes: ${income(p)} credits per turn. Fewer colonists pay less.`}</p>${ships}
  ${war.length > 1 ? `<button data-a="fleet:${p.id}">${T`Send all ${war.length} warships`}</button>` : ''}
  <h3>${T`Build`}</h3><div class="list">${build('mine', T`Mine`, p.mines, MAX_MINES)}${build('defense', T`Defense`, p.defense, MAX_DEFENSE)}${p.shipyard ? '' : build('shipyard', T`Shipyard`, 0, 1)}</div>${yard}`;
}
const parts = (x: Ship) => T`Engine: ${tr(ENGINES[x.engine].label)}` + (SHIPS[x.type].attack ? `, ${tr(WEAPONS[x.weapon].label)}. ${tr(WEAPONS[x.weapon].blurb)}` : '');
/** Tells the player what to expect at an enemy or native planet. */
function forecast(x: Ship, p: Planet): string {
  if (p.uncle || (p.owner !== null && allied(view, ME, p.owner))) return '';
  const out: string[] = [], unknown = p.colonists < 0;
  if (unknown) out.push(T`We cannot see this planet well. Send a Scout first to learn its defense.`);
  else {
    if (p.defense > 0) out.push(SHIPS[x.type].attack ? T`Defense level ${p.defense} will shoot at your ships.` : T`Defense level ${p.defense} will shoot at your ships, and this one has no guns.`);
    if (x.colonists) {
      const all = view.ships.filter(y => y.owner === ME && y.land && (y.dest === p.id || (y.at === p.id && y.dest === null))).reduce((n, y) => n + y.colonists, 0) || x.colonists, need = troopsNeeded(p);
      if (p.colonists > 0) out.push(all >= need ? T`${all} colonists should be enough to take it (needs ${need}).` : T`Not enough colonists: you send ${all}, it takes ${need}.`);
    }
  }
  return out.length ? `<p class="note">${out.join(' ')}</p>` : '';
}
function shipPanel(x: Ship): string {
  const c = SHIPS[x.type], p = x.at === null ? undefined : planetById(view, x.at), to = x.dest === null ? undefined : planetById(view, x.dest);
  const head = `<div><h2>${esc(tr(x.name))}</h2>${owner(x.owner)}</div>`;
  const hull = fact(`${Math.ceil(x.hp)}/${c.hull}`, T`Hull`) + fact(c.attack, T`Attack`);
  if (x.owner !== ME) return `${head}<div class="facts">${hull}${fact(Math.round(speedOf(x)), T`Speed`)}</div><p class="soft">${parts(x)}</p>`;
  const goal = settleGoal(x), free = c.cargo - cargoUsed(x), home = p?.owner === ME ? p : undefined;
  const cargo = (what: 'colonists' | Metal) => {
    const has = what === 'colonists' ? x.colonists : x.metals[what], stock = !home ? 0 : what === 'colonists' ? home.colonists - 10 : home.metals[what];
    const max = Math.max(0, Math.min(free, stock)), b = (n: number, t: string, cls = '') => `<button class="${cls}" data-a="cargo:${x.id}:${what}:${n}" ${n === 0 ? 'disabled' : ''}>${t}</button>`;
    return `<div><p>${what === 'colonists' ? T`Colonists` : cap(tr(what))}: ${has}${home ? ` <span class="soft">${T`(${Math.max(0, stock)} here)`}</span>` : ''}</p>${home ? `<div class="row">${b(Math.min(max, 20), '+20')}${b(max, T`Fill`, 'fill')}${b(-has, T`Unload`)}</div>` : ''}</div>`;
  };
  return `${head}<div class="facts">${hull}${fact(`${Math.floor(x.fuel)}/${c.tank}`, T`Fuel`)}${fact(`${cargoUsed(x)}/${c.cargo}`, T`Cargo`)}${fact(Math.round(speedOf(x)), T`Speed`)}</div><p class="soft">${parts(x)}</p>
  ${to ? `<p>${turnsNeeded(x, to) === 1 ? T`Flying to <b>${esc(to.name)}</b>, arrives next turn.` : T`Flying to <b>${esc(to.name)}</b>, arrives in ${turnsNeeded(x, to)} turns.`}</p>${to.uncle || !x.colonists ? '' : `<label class="row"><input type="checkbox" id="land" data-a="land:${x.id}" ${x.land ? 'checked' : ''}> ${T`Land colonists on arrival`}</label>`}` : `<p>${p ? T`In orbit of <b>${esc(p.name)}</b>` : T`Drifting in space`}</p>`}
  ${to ? forecast(x, to) : p ? forecast(x, p) : ''}
  ${goal ? `<button class="hot" data-a="settle:${x.id}">${T`Settle ${esc(goal.to.name)} with ${goal.load} colonists`}</button>` : ''}
  <button class="hot" data-a="aim:${x.id}">${to ? T`Change destination` : T`Send somewhere`}</button>
  ${to ? `<button data-a="stop:${x.id}">${T`Stop`}</button>` : ''}
  ${p && !p.uncle && p.owner !== ME && x.colonists && !to ? `<button data-a="landhere:${x.id}" ${x.land ? 'disabled' : ''}>${x.land ? T`Landing this turn` : T`Land colonists here`}</button>` : ''}
  ${p?.uncle ? `<button data-a="visit:${p.uncle}">${T`Talk to ${esc(tr(UNCLES[p.uncle].name))}`}</button>` : ''}
  <h3>${T`Cargo`}</h3>${home || cargoUsed(x) ? (['colonists', ...METALS] as const).map(cargo).join('') : `<p>${T`Empty`}</p>`}${home ? '' : `<p class="soft">${T`Load and unload at your own planets.`}</p>`}`;
}

/* ---------- pop-ups ---------- */
function popup(...html: string[]) { queue.push(...html); if (!dlg.open) next(); }
function next() {
  const html = queue.shift();
  if (html === undefined) { if (dlg.open) dlg.close(); return; }
  show(html); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
}
/** Every pop-up has the same X in the corner. */
function show(html: string) { dlg.innerHTML = `<button class="x" data-a="next" aria-label="${T`Close`}">✕</button>${html}`; }
// A tap next to the pop-up closes it, too.
dlg.addEventListener('click', e => {
  const t = e.target as HTMLElement, paper = t.closest<HTMLElement>('.paper');
  if (paper) { if (turnLeaf(paper)) dlg.scrollTop = 0; else next(); } else if (t === dlg) next();
});
dlg.addEventListener('cancel', e => { e.preventDefault(); next(); });
const okBtn = (t = T`Close`) => `<button class="hot" data-a="next">${t}</button>`;
const line = (u: UncleId) => { const g = UNCLES[u].greetings; return g[(view.turn + u.length) % g.length]; };
function uncleSays(u: CastId, text: string, extra = '', button = T`Okay`) {
  return `<div class="uncle">${portrait(u)}<div class="pad"><h2>${esc(tr(CAST[u].name))}</h2><p class="say">${esc(tr(text))}</p>${extra}${okBtn(button)}</div></div>`;
}
function visitHtml(u: UncleId, text = line(u)): string {
  const def = UNCLES[u], active = view.quests.find(q => q.uncle === u);
  const reward = (i: number) => { const r = def.quests[i].reward; return [r.credits && T`${r.credits} credits`, r.ship && tr(`a ${SHIPS[r.ship].label}`)].filter(Boolean).join(T` and `); };
  const i = active ? active.quest : def.quests.findIndex((_, k) => !view.completed[ME].includes(`${u}:${k}`));
  if (i < 0) return uncleSays(u, text, `<p>${T`You finished all his quests.`}</p>${helpersHtml(u)}`);
  const q = def.quests[i];
  const can = q.need.resource === 'credits' ? view.players[ME].credits >= q.need.amount : visiting(view, ME, u).reduce((n, x) => n + x.metals[q.need.resource as Metal], 0) >= q.need.amount;
  return uncleSays(u, text, `<div class="quest"><h3>${esc(tr(q.title))}</h3><p>${esc(tr(q.brief))}</p><p class="soft">${T`Bring ${q.need.amount} ${tr(q.need.resource)}. Reward: ${reward(i)}.`} ${active ? T`Turns left: ${active.deadline - view.turn}.` : T`You get ${q.turns} turns.`}</p>
  ${active ? `<button data-a="deliver:${u}" ${can ? '' : 'disabled'}>${can ? T`Hand it over` : q.need.resource === 'credits' ? T`You still need more credits` : T`You still need ${tr(q.need.resource)} in your cargo hold`}</button>` : `<button data-a="accept:${u}:${i}">${T`Accept quest`}</button>`}</div>${helpersHtml(u)}`, T`Leave`);
}
function help() {
  const goal = view.teams ? T`Own ${winTarget(view)} planets with at least ${MIN_COLONY} colonists each, and hold them for ${HOLD} turns, together with ${esc(teamOf(ME, view.teamSize).filter(i => i !== ME).map(i => view.players[i].name).join(T` and `))}.`
    : T`Own ${winTarget(view)} planets with at least ${MIN_COLONY} colonists each, and hold them for ${HOLD} turns, alone or with one ally (then you need ${winTarget(view, 2)}).`;
  popup(`<div class="pad"><h2>${T`How to win`}</h2><p>${goal} ${T`If nobody manages it by turn ${TURN_LIMIT}, the biggest empire wins.`}</p>
  <p>${T`<b>Everyone moves at the same time.</b> Give all your orders, then press End turn.`}</p>
  <p>${T`<b>Colonists</b> claim planets and pay taxes. <b>Mines</b> dig fuel and three metals. Iron makes hulls and buildings, titanium makes weapons, cobalt makes engines.`}</p>
  <p>${T`Most planets are only rich in one metal, so haul what you need to your shipyard with a Freighter.`}</p>
  <p>${T`<b>The uncles</b> live near the middle. Send a ship to visit them for quests. They will also bother you now and then.`}</p>
  <p>${T`<b>Dr. Babsi</b> arrives in turn ${BOSS_FROM}. She loves everybody and nobody can stop her alone. Each turn she visits whoever is winning.`}</p><p>${T`<b>The blue area</b> on the map is what you can see. Outside of it, foreign ships are invisible and foreign planets keep their secrets.`}</p>${okBtn(T`Start`)}</div>`);
}
/** Where she is, whom she visits next, and the way to buy some peace. */
function babsiHtml(text = BABSI.greetings[view.turn % BABSI.greetings.length]): string {
  const b = view.boss; if (!b) return uncleSays('babsi', text);
  const to = b.target === null ? undefined : planetById(view, b.target), calm = isCalm(view, ME), cost = dinnerCost(b.dinners[ME]), mine = to?.owner != null && allied(view, ME, to.owner);
  return uncleSays('babsi', text, `<div class="facts">${fact(`${Math.ceil(b.hp)}/${b.max}`, T`Hull`)}${fact('+' + Math.round(b.max * BOSS_HEAL), T`Potion per turn`)}</div>
  ${to ? `<p>${T`Next visit: <b>${esc(to.name)}</b>`} ${owner(to.owner)}</p>` : `<p>${T`She is having coffee and visits nobody right now.`}</p>`}
  ${mine && !calm ? `<p class="note">${T`She is coming to you! 4 of 10 colonists there have to stay in bed, and half of the defense is switched off.`}</p>` : ''}
  <p class="soft">${T`Where she is, nobody fights each other. All warships there shoot at her. Torpedoes work best. Whoever hurts her the most gets her strongest potion.`}</p>
  ${calm ? `<p>${T`You are invited to dinner. She leaves you alone for now.`}</p>` : `<button data-a="dinner" ${view.players[ME].credits < cost || !view.players[ME].alive ? 'disabled' : ''}>${T`Promise to come to dinner (${cost} credits)`}</button><p class="soft">${T`Then she visits somebody else for ${DINNER_TURNS} turns. Every dinner costs more than the last one.`}</p>`}`, T`Leave`);
}
function designHtml(planet: number): string {
  const p = planetById(view, planet)!, d = design!, h = SHIPS[d.ship], c = shipCost(d), test = { type: d.ship, engine: d.engine, weapon: d.weapon } as Ship;
  const choice = (kind: 'engine' | 'weapon', id: string, label: string, blurb: string) => `<button class="item ${d[kind] === id ? 'on' : ''}" aria-pressed="${d[kind] === id}" data-a="part:${planet}:${kind}:${id}"><span>${tr(label)}<small>${tr(blurb)}</small></span></button>`;
  const lack = c.credits > view.players[ME].credits ? 'credits' : METALS.find(m => p.metals[m] < c[m]);
  return `<div class="pad"><h2>${tr(h.label)}</h2><p>${tr(h.blurb)}</p><div class="facts">${fact(h.hull, T`Hull`)}${fact(h.attack, T`Attack`)}${fact(h.cargo, T`Cargo`)}${fact(Math.round(speedOf(test)), T`Speed`)}${fact(Math.floor(h.tank * 10 / burnOf(test)), T`Range`)}</div>
  <h3>${T`Engine`}</h3><div class="list">${(Object.keys(ENGINES) as EngineType[]).map(e => choice('engine', e, ENGINES[e].label, ENGINES[e].blurb)).join('')}</div>
  ${h.attack ? `<h3>${T`Weapon`}</h3><div class="list">${(Object.keys(WEAPONS) as WeaponType[]).map(w => choice('weapon', w, WEAPONS[w].label, WEAPONS[w].blurb)).join('')}</div>` : ''}
  <p>${T`Price: ${price(c)}`}</p><button class="hot" data-a="yard:${planet}" ${lack ? 'disabled' : ''}>${lack ? T`Not enough ${tr(lack)}` : T`Build it`}</button><button data-a="next">${T`Back`}</button></div>`;
}
function playersPop() {
  const target = view.players.map(p => {
    const mine = view.pledges[ME].includes(p.id), theirs = view.pledges[p.id].includes(ME);
    const label = mine && theirs ? T`End alliance` : theirs ? T`Accept alliance` : mine ? T`Withdraw offer` : T`Offer alliance`;
    return `<div class="row" style="justify-content:space-between"><div>${owner(p.id)}<p class="soft">${p.alive ? T`Planets that count: ${view.scores[p.id]}` + (mine && theirs ? T`, your ally` : '') : T`Wiped out`}</p></div>${p.id === ME || !p.alive || view.teams ? '' : `<button data-a="pledge:${p.id}:${mine ? 0 : 1}">${label}</button>`}</div>`;
  });
  return `<div class="pad"><h2>${T`Rivals`}</h2>${target.join('')}<p class="soft">${view.teams ? T`Teams are fixed in this game. A team wins together.` : T`You can have one ally, from turn ${ALLIES_FROM}.`} ${T`Allies share the victory, do not shoot each other and can refuel at each other's planets.`}</p>${okBtn()}</div>`;
}

/* ---------- online ---------- */
let pollTimer = 0, sendTimer = 0;
const unread = () => net ? net.chat.filter(m => m.id > net!.read && m.seat !== ME).length : 0;
function netLine(): string {
  if (!net || view.winners) return '';
  const people = net.info.seats.filter(s => s.human && view.players[s.seat].alive), wait = people.filter(s => s.seat === ME ? !net!.ready : !s.ready);
  if (net.info.game.daily) return `<p class="wait">${net.ready ? T`Done for today. You can still change everything until 23:59.` : T`Your move. You have until 23:59, ${timeLeft(net.info.game.deadline - net.info.now)} left.`} ${T`${people.length - wait.length} of ${people.length} ready.`}</p>`;
  return `<p class="wait">${net.ready ? T`You are ready. Waiting for ${esc(wait.map(s => s.name).join(', '))}.` : T`Your move. ${people.length - wait.length} of ${people.length} ready.`} ${T`The turn ends in ${timeLeft(net.info.game.deadline - net.info.now)} at the latest.`}</p>`;
}
async function openOnline(id: string) {
  stopPolling(); clearTimeout(pollTimer);
  try {
    const info = await api<GameInfo>('get', { game: id });
    net = { id, info, ready: info.seats[info.me].ready, chat: info.chat, read: Number(remember('read' + id)) || 0, busy: false };
    ME = info.me; setNames(info.helpers);
    begin({ base: info.view!, orders: info.orders!, lesson: learned() || info.game.daily || info.game.turn > 1 ? null : 0 });
    // Show the paper when a turn has passed since the last visit.
    const last = Number(remember('turn' + id)) || 1;
    if (info.game.turn > last) report(new Set()); else if (info.game.turn === 1 && lesson === null && !remember('help' + id)) { remember('help' + id, 1); help(); }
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
      base = info.view; orders = info.orders!; n.ready = info.seats[ME].ready; aiming = []; sel = null; setSheet(0); rebuild();
      remember('turn' + n.id, info.game.turn); render(); report(before);
    } else if (changed || info.game.deadline - info.now < 3_600_000) header();
    if (info.chat.length && $('#chatlog')) show(chatHtml());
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
  return `<div class="pad"><h2>Chat</h2><div id="chatlog" class="quest">${net!.chat.slice(-60).map(m => `<p><b style="color:${view.players[m.seat].color}">${esc(m.name)}${m.secret ? ` ${T`(team only)`}` : ''}:</b> ${esc(m.body)}</p>`).join('') || `<p class="soft">${T`Nobody has said anything yet.`}</p>`}</div>
  <form id="chatf"><input id="say" name="say" maxlength="500" autocomplete="off" aria-label="${T`Message`}" value="${esc(typed)}">${ally ? `<label class="row"><input type="checkbox" id="secret" ${secret ? 'checked' : ''}> ${T`Only for my ally`}</label>` : ''}<button class="hot">${T`Send`}</button></form><button data-a="next">${T`Close`}</button></div>`;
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
function endTurn(sure = false) {
  // In the first turn a hasty tap should not be the end of looking around.
  if (!sure && exploring() && !net?.ready) return popup(`<div class="pad"><h2>${T`Already done?`}</h2><p>${T`You have not seen everything yet: ${PLACES.filter((_, i) => !(places() >> i & 1)).length} of 5 places are left. Take your time, the first turn is made for looking around.`}</p><button class="hot" data-a="explore">${T`Keep looking around`}</button><button data-a="endnow">${T`End turn anyway`}</button></div>`);
  if (net) { aiming = []; send(!net.ready); render(); return; }
  const before = visits(), full = base!;
  base = resolveTurn(full, full.players.map(p => p.id === ME ? orders : p.alive ? botOrders(viewFor(full, p.id), p.id) : []));
  orders = []; aiming = []; sel = null; setSheet(0); rebuild(); save();
  render(); report(before);
}
/** Newspaper, uncle visits and the final result. */
function report(before: Set<string>) {
  popup(paperHtml(view, ME));
  if (view.turn === FREE_TIPS + 1 && !view.winners) popup(bigpHtml(BIGP.welcome));
  for (const n of view.news) if (n.uncle) popup(uncleSays(n.uncle, n.text));
  const met = new Set(view.ships.filter(x => x.owner === ME && x.at !== null && !before.has(`${x.id}:${x.at}`)).map(x => planetById(view, x.at!)!.uncle).filter(Boolean) as UncleId[]);
  for (const u of met) popup(visitHtml(u));
  if (view.winners || (!view.players[ME].alive && (!net || view.news.some(n => n.text.startsWith(view.players[ME].name + ' has been wiped'))))) {
    const won = view.winners?.includes(ME);
    popup(`<div class="pad"><h2>${won ? T`You won the galaxy!` : view.winners ? T`You lost this one` : T`You have been wiped out`}</h2><p>${view.winners ? T`Winner after ${view.turn - 1} turns: ${esc(view.winners.map(i => view.players[i].name).join(T` and `))}` : T`The uncles raise a glass to you.`}</p><button class="hot" data-a="${net ? 'online' : 'restart'}">${net ? T`Back to my games` : T`New game`}</button><button data-a="next">${T`Look at the map`}</button></div>`);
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
const menuHtml = () => `<div class="pad"><h2>${T`Menu`}</h2>${langSwitch()}<p class="soft">${net ? `${esc(net.info.game.name)}. ${T`Your orders are saved as you play.`}` : T`Your game saves itself in this browser.`}</p>${net ? `<button data-a="online">${T`My games`}</button>` : ''}${net ? bellHtml(net.info.bell) : ''}<button data-a="help">${T`Rules`}</button><button data-a="restart">${T`Back to start screen`}</button>${okBtn(T`Keep playing`)}</div>`;
function act(a: string) {
  const [cmd, x, y, z] = a.split(':'), id = Number(x);
  if (cmd === 'design') discover('yard'); if (cmd === 'players') discover('rivals');
  switch (cmd) {
    case 'resume': { const s = load(); if (s) begin(s); return; }
    case 'online': queue = []; if (dlg.open) dlg.close(); base = null; net = null; clearTimeout(pollTimer); void online(openOnline); return;
    case 'chat': popup(chatHtml()); header(); return;
    case 'learn': return start(1, 0, TUTORIAL_SEED, 0);
    case 'learned': coachSmall = false; lesson = lesson === STEPS.length - 1 ? null : lesson! + 1; if (lesson === null) { remember('learned', 1); remember('explored', 31); } if (!net) save(); break;
    case 'quit': lesson = null; remember('learned', 1); if (!net) save(); break;
    case 'sheet': if (Date.now() - swiped < 400) return; setSheet(x ? sheet + id : sheet ? 0 : 1); keepInView(); return;
    case 'back': sel = null; setSheet(Math.max(1, sheet)); break;
    case 'coach': coachSmall = !coachSmall; break;
    case 'ideas': setSheet(1); sel = null; aiming = []; if (dlg.open) next(); break;
    case 'restart': queue = []; dlg.close(); return startScreen();
    case 'next': return next();
    case 'leaf': return; // The whole paper reacts to a click.
    case 'menu': return popup(menuHtml());
    case 'babsi': return popup(babsiHtml());
    case 'bigp': return popup(bigpHtml());
    case 'ask': {
      const rival = y === '' ? undefined : Number(y);
      if (!give({ t: 'seer', pay: x as 'credits' | 'metal', rival })) break;
      if (rival !== undefined) { void look(rival); break; }
      sel = null; aiming = []; setSheet(1); show(uncleSays('bigp', BIGP.tips)); break;
    }
    case 'vision': void look(id); return;
    case 'dinner': if (give({ t: 'dinner' })) show(babsiHtml(BABSI.dinner)); break;
    case 'help': help(); return next();
    case 'players': return popup(playersPop());
    case 'pledge': give({ t: 'pledge', to: id, on: y === '1' }); show(playersPop()); break;
    case 'visit': return popup(visitHtml(x as UncleId));
    case 'accept': if (give({ t: 'acceptQuest', uncle: x as UncleId, quest: Number(y) })) show(visitHtml(x as UncleId)); break;
    case 'deliver': {
      const q = view.quests.find(q => q.uncle === x);
      if (q && give({ t: 'deliverQuest', uncle: x as UncleId })) show(visitHtml(x as UncleId, UNCLES[x as UncleId].quests[q.quest].done));
      break;
    }
    case 'end': return endTurn();
    case 'endnow': next(); return endTurn(true);
    case 'explore': next(); setSheet(1); sel = null; aiming = []; break;
    case 'undo': if (orders.at(-1)?.t === 'seer') { toast(T`Big P does not give refunds.`); return; } orders.pop(); aiming = []; rebuild(); save(); if (sel?.kind === 'ship' && !shipById(view, sel.id)) sel = null; break;
    case 'cancel': aiming = []; if (sel) setSheet(1); break;
    case 'zoom': cam.z = clampZ(cam.z * id); return drawCam();
    case 'fit': { const m = $('#map'); cam = { x: view.width / 2, y: view.height / 2, z: Math.min(m.clientWidth / (view.width + 60), m.clientHeight / (view.height + 60)) }; return drawCam(); }
    case 'planet': setSheet(1); sel = { kind: 'planet', id }; aiming = []; showPlanet(planetById(view, id)!); break;
    case 'settle': {
      const x2 = shipById(view, id), goal = x2 && settleGoal(x2); if (!goal) break;
      if (give({ t: 'transfer', ship: id, metals: {}, colonists: goal.load }) && give({ t: 'move', ship: id, dest: goal.to.id, land: true })) toast(T`${tr(x2.name)} is on its way to ${goal.to.name}.`);
      sel = null; setSheet(0); break;
    }
    case 'hire': if (give({ t: 'hire', who: x as HelperId })) { toast(`${helperName(x as HelperId)}: ${tr(HELPERS[x as HelperId].line)}`); if (dlg.open) show(visitHtml(HELPERS[x as HelperId].uncle)); } break;
    case 'ship': setSheet(Math.max(1, sheet)); sel = { kind: 'ship', id }; aiming = []; break;
    case 'aim': setSheet(0); aiming = [id]; break;
    case 'fleet': setSheet(0); aiming = view.ships.filter(s => s.at === id && s.owner === ME && SHIPS[s.type].attack > 0 && s.type !== 'scout').map(s => s.id); break;
    case 'stop': give({ t: 'move', ship: id, dest: null }); break;
    case 'land': { const s = shipById(view, id)!; give({ t: 'move', ship: id, dest: s.dest, land: !s.land }); break; }
    case 'landhere': give({ t: 'move', ship: id, dest: shipById(view, id)!.at, land: true }); break;
    case 'cargo': give({ t: 'transfer', ship: id, metals: y === 'colonists' ? {} : { [y]: Number(z) }, colonists: y === 'colonists' ? Number(z) : 0 }); break;
    case 'build': give({ t: 'build', planet: id, kind: y as BuildKind }); break;
    case 'design': design = { ship: y as ShipType, engine: 'standard', weapon: 'laser' }; return popup(designHtml(id));
    case 'part': design = { ...design!, [y]: z }; show(designHtml(id)); return;
    case 'yard': if (give({ t: 'ship', planet: id, ...design! })) next(); break;
  }
  if (base) { const side = $('.side').scrollTop; render(); if (['ship', 'planet', 'aim', 'cancel'].includes(cmd)) keepInView(); $('.side').scrollTop = ['ship', 'aim', 'ideas', 'planet', 'settle'].includes(cmd) ? 0 : side; blinkEl?.scrollIntoView({ block: 'nearest' }); blinkEl = null; }
}
document.addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('[data-a]'); if (b && !(b as HTMLButtonElement).disabled) act(b.dataset.a!); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && aiming.length && !dlg.open) act('cancel'); });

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
  m.addEventListener('pointerup', e => { const tap = touch.has(e.pointerId) && touch.size === 1 && moved < 8 && !pinched; touch.delete(e.pointerId); if (tap) { tapped = { x: e.clientX, y: e.clientY, at: Date.now() }; tapMap(world(e.clientX, e.clientY)); } });
  m.addEventListener('pointercancel', e => touch.delete(e.pointerId));
  m.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
}
/** The browser sends a click after every tap. The sheet has opened under the finger by then and must not take it. */
let tapped = { x: 0, y: 0, at: 0 };
document.addEventListener('click', e => { if (Date.now() - tapped.at < 700 && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 4) { tapped.at = 0; e.stopPropagation(); e.preventDefault(); } }, true);
function tapMap(at: { x: number; y: number }) {
  const b = view.boss;
  if (b && !aiming.length && Math.hypot(b.x - at.x, b.y - 46 - at.y) < 24) return act('babsi');
  const reach = Math.max(26, 24 / cam.z), near = <T extends { x: number; y: number }>(l: T[]) => l.filter(o => dist(o, at) < reach).sort((a, b) => dist(a, at) - dist(b, at))[0];
  const p = near(view.planets), x = near(view.ships.filter(s => s.at === null));
  if (aiming.length) { if (p) sendTo(p); return; }
  sel = x && (!p || dist(x, at) < dist(p, at)) ? { kind: 'ship', id: x.id } : p ? { kind: 'planet', id: p.id } : null;
  setSheet(sel ? Math.max(1, sheet) : 0); render(); keepInView(); $('.side').scrollTop = 0; blinkEl?.scrollIntoView({ block: 'nearest' }); blinkEl = null;
}
document.addEventListener('click', e => {
  const l = (e.target as Element).closest<HTMLElement>('[data-lang]')?.dataset.lang as Lang | undefined; if (!l || l === lang) return;
  setLang(l);
  if (base && document.querySelector('#map')) { if (dlg.open) show(menuHtml()); render(); }
  else if (document.querySelector('#sky')) startScreen(); else redrawOnline();
  document.querySelector<HTMLElement>(`[data-lang=${l}]`)?.focus();
});
addEventListener('hashchange', () => { if (invited()) act('online'); });
const saved = !ONLINE && hot?.data?.base?.version === 3 ? hot.data as Saved : null;
if (invited()) void online(openOnline); else if (saved) begin(saved); else startScreen();
