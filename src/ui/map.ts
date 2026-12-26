import { UNCLES } from '../content/uncles.ts';
import { SHIPS, VISION } from '../engine/data.ts';
import { allied, fuelNeeded, planetById, turnsNeeded } from '../engine/engine.ts';
import type { GameState, Planet, Ship } from '../engine/types.ts';

const GROUND = ['#a58fa8', '#8f9aa8', '#b09a86', '#94a08c'];
const stars = Array.from({ length: 260 }, (_, i) => {
  const f = (k: number) => { const v = Math.sin(i * k) * 43758.5; return v - Math.floor(v); };
  return `<circle cx="${(f(12.9) * 1700 - 250).toFixed(0)}" cy="${(f(78.2) * 1200 - 200).toFixed(0)}" r="${(0.5 + f(3.7) * 1.2).toFixed(1)}" opacity="${(0.25 + f(9.1) * 0.6).toFixed(2)}"/>`;
}).join('');
const rocket = (x: number, y: number, deg: number, color: string, k = 1) =>
  `<path transform="translate(${x} ${y}) rotate(${deg}) scale(${k})" d="M8 0Q2-5-5-5L-3 0-5 5Q2 5 8 0Z" fill="${color}" stroke="#120a1a" stroke-width="1"/>`;

export function drawMap(s: GameState, me: number, sel: { kind: string; id: number } | null, aiming: Ship[]): string {
  const eyes = [...s.planets.filter(p => p.owner !== null && allied(s, me, p.owner)), ...s.ships.filter(x => allied(s, me, x.owner))];
  const seen = eyes.map(e => `<circle cx="${e.x}" cy="${e.y}" r="${VISION}"/>`).join('');
  const range = aiming.length ? Math.min(...aiming.map(x => x.fuel * 10 / SHIPS[x.type].burn)) : 0;
  const paths = s.ships.filter(x => x.dest !== null).map(x => {
    const to = planetById(s, x.dest!)!, c = s.players[x.owner].color;
    return `<line x1="${x.x}" y1="${x.y}" x2="${to.x}" y2="${to.y}" stroke="${c}" stroke-width="1.6" stroke-dasharray="5 5"/>`;
  }).join('');
  const flying = s.ships.filter(x => x.at === null).map(x => {
    const to = x.dest === null ? null : planetById(s, x.dest)!, deg = to ? Math.atan2(to.y - x.y, to.x - x.x) * 180 / Math.PI : -90;
    return (sel?.kind === 'ship' && sel.id === x.id ? `<circle cx="${x.x}" cy="${x.y}" r="14" fill="none" stroke="#f8ecd9" stroke-width="2"/>` : '') + rocket(x.x, x.y, deg, s.players[x.owner].color, 1.2);
  }).join('');
  return `<defs><radialGradient id="shade" cx=".32" cy=".28" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".4"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#120a1a" stop-opacity=".75"/></radialGradient></defs>
  <g fill="#3a2450" opacity=".5">${seen}</g><g fill="#f8ecd9">${stars}</g>
  ${range ? `<circle cx="${aiming[0].x}" cy="${aiming[0].y}" r="${range}" fill="none" stroke="#ff5a3c" stroke-width="1.6" stroke-dasharray="3 6"/>` : ''}
  ${paths}${s.planets.map(p => planet(s, me, p, sel, aiming)).join('')}${flying}`;
}

function planet(s: GameState, me: number, p: Planet, sel: { kind: string; id: number } | null, aiming: Ship[]): string {
  const orbit = s.ships.filter(x => x.at === p.id), r = p.uncle ? 24 : 9 + p.mineralRate * 1.3, c = p.owner === null ? '' : s.players[p.owner].color;
  const picked = sel?.kind === 'planet' ? sel.id === p.id : orbit.some(x => sel?.kind === 'ship' && x.id === sel.id);
  const far = aiming.length > 0 && aiming.some(x => fuelNeeded(x, p) > x.fuel);
  const body = p.uncle
    ? `<clipPath id="c${p.id}"><circle cx="${p.x}" cy="${p.y}" r="${r}"/></clipPath><g clip-path="url(#c${p.id})">${UNCLES[p.uncle].portrait.replace('<svg', `<svg x="${p.x - r}" y="${p.y - r}" width="${r * 2}" height="${r * 2}"`)}</g><circle cx="${p.x}" cy="${p.y}" r="${r}" fill="none" stroke="${UNCLES[p.uncle].color}" stroke-width="3"/>`
    : `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${c || GROUND[p.id % 4]}"/><circle cx="${p.x}" cy="${p.y}" r="${r}" fill="url(#shade)"/>${p.shipyard ? `<ellipse cx="${p.x}" cy="${p.y}" rx="${r + 7}" ry="4" transform="rotate(-18 ${p.x} ${p.y})" fill="none" stroke="#f8ecd9" stroke-width="1.8"/>` : ''}`;
  // One small rocket per owner in orbit, with a count.
  const chips = [...new Set(orbit.map(x => x.owner))].map((o, i) => {
    const n = orbit.filter(x => x.owner === o).length, x = p.x + r + 8, y = p.y - r + 2 + i * 13;
    return rocket(x, y, -45, s.players[o].color) + (n > 1 ? `<text x="${x + 8}" y="${y + 4}" font-size="11" font-weight="700" fill="${s.players[o].color}">${n}</text>` : '');
  }).join('');
  const eta = aiming.length && !far ? Math.max(...aiming.map(x => turnsNeeded(x, p))) : 0;
  return `<g opacity="${far ? 0.3 : 1}">${picked ? `<circle cx="${p.x}" cy="${p.y}" r="${r + 9}" fill="none" stroke="#f8ecd9" stroke-width="2"/>` : ''}${body}${chips}
  <text class="name" x="${p.x}" y="${p.y + r + 15}" text-anchor="middle" font-size="12" font-weight="${p.owner === me ? 700 : 600}" fill="${c || '#e6d6e4'}" stroke="#1a0f24" stroke-width="3" paint-order="stroke">${p.name.replace(/[&<>]/g, '')}${eta ? ` (${eta} turn${eta > 1 ? 's' : ''})` : ''}</text></g>`;
}
