import type { BuildKind, Design, EngineType, Metal, Metals, Ship, ShipType, WeaponType } from './types.ts';
export const METALS: Metal[] = ['iron', 'titanium', 'cobalt'];
export const noMetal = (): Metals => ({ iron: 0, titanium: 0, cobalt: 0 });
export const metalSum = (m: Metals) => m.iron + m.titanium + m.cobalt;
export interface Cost extends Metals { credits: number }

export interface ShipSpec {
  label: string; speed: number; hull: number; attack: number; cargo: number; tank: number;
  /** Fuel per 10 distance. */
  burn: number;
  /** Base price without engine and weapon. */
  credits: number; iron: number;
  /** How much engine and weapon metal a ship this size needs. */
  size: number; big: boolean; blurb: string;
}
export const SHIPS: Record<ShipType, ShipSpec> = {
  scout: { label: 'Scout', speed: 170, hull: 20, attack: 3, cargo: 30, tank: 60, burn: 0.6, credits: 50, iron: 20, size: 5, big: false, blurb: 'Fast and cheap. Good for a first look and tiny colonies.' },
  freighter: { label: 'Freighter', speed: 120, hull: 45, attack: 0, cargo: 200, tank: 90, burn: 1, credits: 100, iron: 45, size: 12, big: false, blurb: 'Hauls colonists and metal. Has no guns.' },
  frigate: { label: 'Frigate', speed: 130, hull: 80, attack: 16, cargo: 40, tank: 90, burn: 1, credits: 130, iron: 55, size: 26, big: false, blurb: 'Solid little warship.' },
  cruiser: { label: 'Cruiser', speed: 110, hull: 190, attack: 38, cargo: 60, tank: 130, burn: 1.6, credits: 300, iron: 130, size: 64, big: true, blurb: 'Backbone of any war fleet.' },
  dreadnought: { label: 'Dreadnought', speed: 90, hull: 450, attack: 90, cargo: 120, tank: 200, burn: 2.6, credits: 720, iron: 300, size: 150, big: true, blurb: 'Slow, thirsty, terrifying.' },
};
export const SHIP_TYPES = Object.keys(SHIPS) as ShipType[];
export const ENGINES: Record<EngineType, { label: string; speed: number; burn: number; cobalt: number; credits: number; blurb: string }> = {
  standard: { label: 'Standard', speed: 1, burn: 1, cobalt: 1, credits: 0, blurb: 'Nothing special, nothing wrong.' },
  sprint: { label: 'Sprint', speed: 1.4, burn: 1.35, cobalt: 2, credits: 1.5, blurb: '40% faster, but thirsty.' },
  saver: { label: 'Saver', speed: 0.85, burn: 0.5, cobalt: 1.5, credits: 0.5, blurb: 'Half the fuel, a bit slower.' },
};
/** Damage factor against small ships, big ships (cruiser and up) and planet defenses. */
export const WEAPONS: Record<WeaponType, { label: string; small: number; big: number; planet: number; titanium: number; credits: number; blurb: string }> = {
  laser: { label: 'Laser', small: 1.4, big: 0.9, planet: 0.8, titanium: 0.8, credits: 0, blurb: 'Best against small ships.' },
  torpedo: { label: 'Torpedo', small: 0.6, big: 1.6, planet: 0.8, titanium: 1.3, credits: 1, blurb: 'Best against cruisers, dreadnoughts and Dr. Babsi.' },
  cannon: { label: 'Cannon', small: 0.9, big: 0.8, planet: 1.8, titanium: 1, credits: 0.5, blurb: 'Best against planet defenses.' },
};
export function shipCost({ ship, engine, weapon }: Design): Cost {
  const s = SHIPS[ship], e = ENGINES[engine], w = WEAPONS[weapon], armed = s.attack > 0;
  return {
    credits: Math.round(s.credits + s.size * (e.credits + (armed ? w.credits : 0))), iron: s.iron,
    titanium: armed ? Math.round(s.size * w.titanium) : 0, cobalt: Math.round(s.size * e.cobalt),
  };
}
export const speedOf = (x: Ship) => SHIPS[x.type].speed * ENGINES[x.engine].speed;
export const burnOf = (x: Ship) => SHIPS[x.type].burn * ENGINES[x.engine].burn;

export const MAX_MINES = 15;
export const MAX_DEFENSE = 20;
export const MAX_COLONISTS = 1500;
export const VISION = 190;
export const TURN_LIMIT = 30;
/** Share of planets needed to win, by number of sides (index). */
export const WIN_SHARE = [0, 0, 0.6, 0.45, 0.4, 0.33, 0.3];
/** Friends who team up during the game need this much more. */
export const ALLY_EXTRA = 0.22;
/** Smaller colonies do not count for victory. */
export const MIN_COLONY = 100;
/** Turns the leader has to hold on. */
export const HOLD = 3;
/** Helpers with a lasting effect work this many turns. */
export const HELPER_TURNS = 3;
/** Turns until the same helper works for you again. */
export const HELPER_REST = 6;
/** Free planets on the map per player, uncles not counted. */
export const PLANETS_EACH = 11;
/** Good moves are listed for free in the first turns. Later Big P sells them. */
export const FREE_TIPS = 2;
/** Prices of the fortune teller, in credits or in tons of metal. */
export const SEER = { tips: { credits: 40, metal: 150 }, rival: { credits: 100, metal: 300 } };
/** Every purchase raises his prices by half. Then he rests for some turns. */
export const SEER_RAISE = 1.5, SEER_REST = 3;
/** Share of his statements about rivals that are only half true. */
export const SEER_FOG = 0.25;
export const ALLIES_FROM = 6;
/** Dr. Babsi announces herself, then arrives. */
export const BOSS_WARN = 10;
export const BOSS_FROM = 12;
/** Share of her hull that her own potion restores each turn. */
export const BOSS_HEAL = 0.1;
/** Damage of one syringe. She throws three per round. */
export const BOSS_NEEDLE = 45;
/** Turns of peace that one dinner buys. */
export const DINNER_TURNS = 3;
export const dinnerCost = (before: number) => 150 + before * 100;
export function buildCost(kind: BuildKind, level: number): Cost {
  if (kind === 'mine') return { credits: 20 + level * 6, iron: 5, titanium: 0, cobalt: 0 };
  if (kind === 'defense') return { credits: 25 + level * 4, iron: 6, titanium: 4, cobalt: 0 };
  return { credits: 250, iron: 80, titanium: 20, cobalt: 30 };
}
export const COLORS = ['#55e0ff', '#ff5a50', '#ffe04a', '#62e060', '#e27cff', '#ff9a3c'];
