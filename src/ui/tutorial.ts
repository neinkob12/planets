// Guided first game. Each step waits until the player has really done it.
import { dist, planetById } from '../engine/engine.ts';
import type { GameState, Order, Planet } from '../engine/types.ts';

export const TUTORIAL_SEED = 11;
export interface Ctx { view: GameState; orders: Order[]; sel: { kind: 'planet' | 'ship'; id: number } | null; aiming: number[]; me: number }
interface Step {
  text: string;
  /** Element to blink. */
  at?: (c: Ctx) => string | null;
  /** Planet to blink on the map. */
  planet?: (c: Ctx) => number | null;
  /** Without this the step has a Next button. */
  done?: (c: Ctx) => boolean;
}
const home = (c: Ctx) => c.view.planets.find(p => p.owner === c.me && p.shipyard);
const near = (c: Ctx, list: Planet[]) => { const h = home(c); return h ? list.sort((a, b) => dist(a, h) - dist(b, h))[0] : undefined; };
const free = (c: Ctx) => near(c, c.view.planets.filter(p => p.owner === null && !p.uncle));
const uncle = (c: Ctx) => near(c, c.view.planets.filter(p => p.uncle));
const mine = (c: Ctx, type: string) => c.view.ships.find(x => x.owner === c.me && x.type === type);
const on = (c: Ctx, type: string) => c.sel?.kind === 'ship' && c.sel.id === mine(c, type)?.id;
/** Leads the player to a ship, then to its Send button, then to the target. */
const flyAt = (c: Ctx, type: string) => c.aiming.length ? null : on(c, type) ? `[data-a="aim:${mine(c, type)?.id}"]` : c.sel?.kind === 'planet' && c.sel.id === mine(c, type)?.at ? `[data-a="ship:${mine(c, type)?.id}"]` : null;
const flyPlanet = (c: Ctx, type: string, to?: Planet) => c.aiming.length ? to?.id ?? null : on(c, type) || (c.sel?.kind === 'planet' && c.sel.id === mine(c, type)?.at) ? null : mine(c, type)?.at ?? null;

export const STEPS: Step[] = [
  { text: 'Ahoi! I am Captain Flo. I will teach you to run an empire, and I will only steal a little. The goal: own enough planets and hold them for 3 turns.' },
  { text: 'This is the star map. The blue area is what you can see. Drag to move, scroll or pinch to zoom. The planet with your color is home. Tap it.', planet: c => home(c)?.id ?? null, done: c => c.sel?.kind === 'planet' && c.sel.id === home(c)?.id },
  { text: 'Here you see what the planet has. Your Freighter is in orbit. Tap it.', at: c => `[data-a="ship:${mine(c, 'freighter')?.id}"]`, planet: c => c.sel ? null : home(c)?.id ?? null, done: c => on(c, 'freighter') },
  { text: 'New planets need people. Press Fill next to Colonists.', at: c => on(c, 'freighter') ? '[data-a*=":colonists:"].fill' : flyAt(c, 'freighter'), planet: c => flyPlanet(c, 'freighter'), done: c => (mine(c, 'freighter')?.colonists ?? 0) > 0 },
  { text: 'Now press Send somewhere, then tap the blinking planet. The yellow circle shows how far your fuel lasts.', at: c => flyAt(c, 'freighter'), planet: c => flyPlanet(c, 'freighter', free(c)), done: c => c.orders.some(o => o.t === 'move' && o.land === true) || c.view.turn > 1 },
  { text: 'Quicker: in the first three turns What now? lists good moves. Open Settle there, look at your second Freighter, and press the red Settle button.', at: c => { const x = c.view.ships.find(x => x.owner === c.me && x.type === 'freighter' && x.dest === null); return !c.sel ? `[data-a="ship:${x?.id}"]` : c.sel.kind === 'ship' && c.sel.id === x?.id ? '[data-a^="settle:"]' : '[data-a="ideas"]'; }, done: c => c.orders.filter(o => o.t === 'move' && o.land === true).length > 1 || c.view.turn > 1 },
  { text: 'Back to your home planet. Build a Mine. Mines dig fuel and metal every turn, so build them early. Iron is for hulls, titanium for weapons, cobalt for engines.', at: c => c.sel?.kind === 'planet' && c.sel.id === home(c)?.id ? `[data-a="build:${home(c)?.id}:mine"]` : null, planet: c => c.sel?.kind === 'planet' && c.sel.id === home(c)?.id ? null : home(c)?.id ?? null, done: c => c.orders.some(o => o.t === 'build' && o.kind === 'mine') || c.view.turn > 1 },
  { text: 'Nothing moves until the turn ends. Then everybody moves at the same time. Press End turn.', at: () => '[data-a="end"]', done: c => c.view.turn > 1 },
  { text: 'That was the newspaper. Stefan prints it every turn. Your colonists have landed: they grow in number and pay taxes, and taxes are your credits. A planet only counts for victory with at least 100 colonists.' },
  { text: 'Now a warship. Go to your home planet and open Frigate in the shipyard. Pick an engine and a weapon, or keep the normal ones, and press Build it.', at: c => c.sel?.kind === 'planet' && c.sel.id === home(c)?.id ? `[data-a="design:${home(c)?.id}:frigate"]` : null, planet: c => c.sel?.kind === 'planet' && c.sel.id === home(c)?.id ? null : home(c)?.id ?? null, done: c => home(c)?.building?.ship === 'frigate' || !!mine(c, 'frigate') },
  { text: 'Let us visit an uncle. Pick your Scout, press Send somewhere and tap the blinking portrait.', at: c => flyAt(c, 'scout'), planet: c => flyPlanet(c, 'scout', uncle(c)), done: c => { const x = mine(c, 'scout'), to = x?.dest ?? x?.at; return !x || (to != null && !!planetById(c.view, to)?.uncle); } },
  { text: 'End the turn until your Scout arrives. When the uncle pops up, accept his quest.', at: () => '[data-a="end"]', done: c => c.view.quests.length > 0 || !mine(c, 'scout') },
  { text: 'Quests pay well. Bring what he wants to his planet and talk to him again. Uncles also refuel your ships for free, and each has two helpers for hire with a special skill.' },
  { text: 'How to conquer: first send warships to shoot down the defense. Then land colonists from a Freighter. You need more than half as many as live there. The same goes for planets with natives, who then join you.' },
  { text: 'Under Rivals you see everybody and can offer an alliance. Allies win together. In team games your partner is fixed from the start.' },
  { text: 'From turn 4 on, good advice costs money. Press Big P: the fortune teller sells you good moves, or shows you what a rival is planning. He gets more expensive every time, and he is not always right.' },
  { text: 'One warning. From turn 12 on Dr. Babsi makes house calls. She is lovely, she has the strongest potions in the galaxy, and even I put on a scarf. She visits whoever is winning. Promise to come to dinner, or fight her together.' },
  { text: 'That is all, Captain. Keep playing this small game, or start a big one from the Menu. Fist bump!' },
];
