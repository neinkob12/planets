import type { BuildKind, ShipType } from './types.ts';
export interface ShipSpec {
  label: string; speed: number; hull: number; attack: number; cargo: number; tank: number;
  /** Fuel per 10 distance. */
  burn: number; credits: number; minerals: number; blurb: string;
}
export const SHIPS: Record<ShipType, ShipSpec> = {
  scout: { label: 'Scout', speed: 170, hull: 20, attack: 3, cargo: 30, tank: 60, burn: 0.6, credits: 60, minerals: 25, blurb: 'Fast and cheap. Good for a first look and tiny colonies.' },
  freighter: { label: 'Freighter', speed: 120, hull: 45, attack: 0, cargo: 200, tank: 90, burn: 1, credits: 110, minerals: 50, blurb: 'Hauls colonists and minerals. Has no guns.' },
  frigate: { label: 'Frigate', speed: 130, hull: 80, attack: 16, cargo: 40, tank: 90, burn: 1, credits: 160, minerals: 80, blurb: 'Solid little warship.' },
  cruiser: { label: 'Cruiser', speed: 110, hull: 190, attack: 38, cargo: 60, tank: 130, burn: 1.6, credits: 360, minerals: 190, blurb: 'Backbone of any war fleet.' },
  dreadnought: { label: 'Dreadnought', speed: 90, hull: 450, attack: 90, cargo: 120, tank: 200, burn: 2.6, credits: 850, minerals: 450, blurb: 'Slow, thirsty, terrifying.' },
};
export const SHIP_TYPES = Object.keys(SHIPS) as ShipType[];
export const MAX_MINES = 15;
export const MAX_DEFENSE = 20;
export const MAX_COLONISTS = 1500;
export const VISION = 190;
export const TURN_LIMIT = 40;
/** Share of planets needed to win, by number of players (index). */
export const WIN_SHARE = [0, 0, 0.6, 0.45, 0.4, 0.35, 0.33];
export function buildCost(kind: BuildKind, level: number): { credits: number; minerals: number } {
  if (kind === 'mine') return { credits: 20 + level * 6, minerals: 5 };
  if (kind === 'defense') return { credits: 25 + level * 4, minerals: 10 };
  return { credits: 250, minerals: 120 };
}
export const COLORS = ['#4cc9f0', '#ff6b6b', '#ffd166', '#7ae582', '#c792ea', '#ff9f5a'];
