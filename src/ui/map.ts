import { UNCLES } from '../content/uncles.ts';
import { burnOf, metalSum, VISION } from '../engine/data.ts';
import { allied, fuelNeeded, planetById, turnsNeeded } from '../engine/engine.ts';
import type { GameState, Planet, Ship } from '../engine/types.ts';
import { PORTRAITS } from './portraits.ts';
import { planetSprite, shipSprite } from './sprites.ts';

type Sel = { kind: string; id: number } | null;
const GROUND = ['#8c8478', '#7c8890', '#94785c', '#7e8a6c'];
const f = (i: number, k: number) => { const v = Math.sin(i * k) * 43758.5; return v - Math.floor(v); };
const stars = Array.from({ length: 300 }, (_, i) =>
  `<rect x="${(f(i, 12.9) * 1700 - 250).toFixed(0)}" y="${(f(i, 78.2) * 1200 - 200).toFixed(0)}" width="1.5" height="1.5" fill="${['#fff', '#7d8494', '#4d5361'][i % 3]}"/>`).join('');
const grid = Array.from({ length: 13 }, (_, i) => `M${i * 100} 0V800${i < 9 ? `M0 ${i * 100}H1200` : ''}`).join('');
const coords = Array.from({ length: 12 }, (_, i) => `<text x="${i * 100 + 4}" y="-5">${'ABCDEFGHIJKL'[i]}</text>${i < 8 ? `<text x="-14" y="${i * 100 + 14}">${i + 1}</text>` : ''}`).join('');
const ship = (x: number, y: number, color: string, k = 1) => `<image class="px" href="${shipSprite(color)}" x="${x - 4.5 * k}" y="${y - 4 * k}" width="${9 * k}" height="${8 * k}"/>`;
/** Corner brackets, the classic selection cursor. */
const brackets = (x: number, y: number, r: number, cls: string) => {
  const l = r * .5, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => `M${x + a * r} ${y + b * (r - l)}V${y + b * r}H${x + a * (r - l)}`).join('');
  return `<path class="${cls}" d="${c}" fill="none" stroke-width="2"/>`;
};
const label = (x: number, y: number, text: string, color: string, extra = '') => `<text ${extra} x="${x}" y="${y}" text-anchor="middle" font-size="14" fill="${color}" stroke="#000" stroke-width="3" paint-order="stroke">${text}</text>`;

export function drawMap(s: GameState, me: number, sel: Sel, aiming: Ship[], hint: number | null): string {
  const eyes = [...s.planets.filter(p => p.owner !== null && allied(s, me, p.owner)), ...s.ships.filter(x => allied(s, me, x.owner))];
  const range = aiming.length ? Math.min(...aiming.map(x => x.fuel * 10 / burnOf(x))) : 0;
  const paths = s.ships.filter(x => x.dest !== null).map(x => {
    const to = planetById(s, x.dest!)!;
    return `<line x1="${x.x}" y1="${x.y}" x2="${to.x}" y2="${to.y}" stroke="${s.players[x.owner].color}" stroke-dasharray="2 4"/>`;
  }).join('');
  const flying = s.ships.filter(x => x.at === null).map(x => (sel?.kind === 'ship' && sel.id === x.id ? brackets(x.x, x.y, 12, 'sel') : '') + ship(x.x, x.y, s.players[x.owner].color, 1.4)).join('');
  return `<g fill="#0b1626">${eyes.map(e => `<circle cx="${e.x}" cy="${e.y}" r="${VISION}"/>`).join('')}</g>
  <path d="${grid}" stroke="#1b2836" fill="none"/><g font-size="12" fill="#4f6478">${coords}</g>${stars}
  ${range ? `<circle cx="${aiming[0].x}" cy="${aiming[0].y}" r="${range}" fill="none" stroke="#ffe95a" stroke-dasharray="3 5"/>` : ''}
  ${paths}${s.planets.map(p => planet(s, me, p, sel, aiming, hint === p.id)).join('')}${flying}`;
}

function planet(s: GameState, me: number, p: Planet, sel: Sel, aiming: Ship[], hinted: boolean): string {
  const orbit = s.ships.filter(x => x.at === p.id), size = p.uncle ? 44 : 16 + metalSum(p.rates) * 1.5, r = size / 2, color = p.owner === null ? '' : s.players[p.owner].color;
  const picked = sel?.kind === 'planet' ? sel.id === p.id : orbit.some(x => sel?.kind === 'ship' && x.id === sel.id);
  const far = aiming.length > 0 && aiming.some(x => fuelNeeded(x, p) > x.fuel);
  const pic = p.uncle ? PORTRAITS[p.uncle] : planetSprite(size, GROUND[p.id % 4], p.id);
  const body = `<image class="px" href="${pic}" x="${p.x - r}" y="${p.y - r}" width="${size}" height="${size}"/>`
    + (p.uncle ? `<rect x="${p.x - r}" y="${p.y - r}" width="${size}" height="${size}" fill="none" stroke="${UNCLES[p.uncle].color}" stroke-width="2"/>`
      : color ? `<circle cx="${p.x}" cy="${p.y}" r="${r + 3}" fill="none" stroke="${color}" stroke-width="2.5" ${allied(s, me, p.owner!) && p.owner !== me ? 'stroke-dasharray="5 3"' : ''}/>` : '')
    + (p.shipyard ? `<path d="M${p.x - r - 9} ${p.y}h5M${p.x + r + 4} ${p.y}h5M${p.x} ${p.y - r - 9}v5M${p.x} ${p.y + r + 4}v5" stroke="${color}" stroke-width="3"/>` : '');
  // One ship marker per owner in orbit, with a count.
  const chips = [...new Set(orbit.map(x => x.owner))].map((o, i) => {
    const n = orbit.filter(x => x.owner === o).length, x = p.x + r + 12, y = p.y - r - 1 + i * 13;
    return ship(x, y, s.players[o].color) + (n > 1 ? label(x + 11, y + 4, String(n), s.players[o].color) : '');
  }).join('');
  const eta = aiming.length && !far ? Math.max(...aiming.map(x => turnsNeeded(x, p))) : 0;
  return `<g data-p="${p.id}" opacity="${far ? 0.3 : 1}">${body}${picked ? brackets(p.x, p.y, r + 10, 'sel') : ''}${hinted ? brackets(p.x, p.y, r + 16, 'hint') : ''}${chips}
  ${label(p.x, p.y + r + 19, p.name.replace(/[&<>]/g, '') + (eta ? `, ${eta} turn${eta > 1 ? 's' : ''}` : ''), color || '#c4c8cc', 'class="name"')}</g>`;
}
