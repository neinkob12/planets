// Newspaper pictures: tiny scenes, printed in four shades of ink. A new seed gives a new picture.
import { noise, paintPlanet, SHIP, sprite } from './sprites.ts';
export type SceneKind = 'battle' | 'conquest' | 'settle' | 'natives' | 'ship' | 'handshake' | 'victory' | 'quiet' | 'babsi';
const W = 96, H = 60;

export const scene = (kind: SceneKind, seed: number) => sprite(`scene${kind}${seed}`, W, H, g => {
  const r = (i: number) => noise(i, seed, 5), px = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const ship = (x: number, y: number, k: number, c: string, flip = false) => SHIP.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') px(x + (flip ? j : 7 - j) * k, y + i * k, k, k, ch === '+' ? '#ffffff' : c); }));
  const boom = (x: number, y: number, s: number) => { for (let i = 0; i < 26; i++) { const a = r(i + x) * 6.3, d = r(i + 40 + y) * s; px(x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 2, d < s * .5 ? '#ffffff' : '#b0b0b0'); } };
  const person = (x: number, y: number, c: string) => { px(x + 1, y, 4, 4, '#d8d8d8'); px(x, y + 4, 6, 6, c); px(x + 1, y + 10, 1, 4, c); px(x + 4, y + 10, 1, 4, c); };
  const ground = () => { for (let x = 0; x < W; x++) { const h = 14 + Math.sin(x / 9 + r(1) * 9) * 3 + Math.sin(x / 23 + r(2) * 9) * 4; px(x, H - h, 1, h, '#8a8a8a'); px(x, H - h, 1, 1, '#e0e0e0'); } };
  px(0, 0, W, H, '#101010');
  for (let i = 0; i < 34; i++) px(noise(i, seed, 1) * W, noise(i, seed, 2) * H, 1, 1, i % 3 ? '#909090' : '#ffffff');
  const size = 22 + Math.floor(r(3) * 16), px0 = 4 + r(4) * (W - size - 8), py0 = r(5) * 12;
  if (kind === 'settle' || kind === 'natives') {
    paintPlanet(g, Math.round(px0), Math.round(py0), size - 6, '#a0a0a0', 1 + Math.floor(r(6) * 6)); ground();
    const f = 18 + r(7) * 20;
    if (kind === 'settle') { px(f, 22, 2, 26, '#ffffff'); px(f + 2, 22, 14, 9, '#d0d0d0'); px(f + 5, 25, 4, 3, '#202020'); }
    for (let i = 0; i < (kind === 'natives' ? 6 : 3); i++) { const x = f + 16 + i * 9; if (x < W - 8) { person(x, 36 + Math.floor(r(i + 8) * 4), kind === 'natives' ? '#404040' : '#f0f0f0'); if (kind === 'natives') px(x + 7, 30 + i % 3, 1, 18, '#ffffff'); } }
  } else if (kind === 'battle' || kind === 'conquest') {
    paintPlanet(g, Math.round(px0), 18, size + 6, '#909090', 1 + Math.floor(r(6) * 6));
    ship(4, 6 + r(8) * 12, 2, '#c8c8c8', false); ship(W - 22, 30 + r(9) * 8, 2, '#707070', true);
    if (kind === 'battle') { for (let i = 0; i < 9; i++) px(24 + i * 6, 16 + i * 2.6, 4, 1, '#ffffff'); boom(W - 20, 40, 14); } else { boom(px0 + size / 2, 34, 22); ship(30, 8, 1, '#e0e0e0'); }
  } else if (kind === 'ship') {
    ground(); ship(18 + r(8) * 20, 8, 4, '#c0c0c0'); for (let i = 0; i < 16; i++) px(r(i) * 16, 20 + r(i + 20) * 10, 2, 2, '#ffffff');
  } else if (kind === 'handshake') {
    paintPlanet(g, Math.round(px0), Math.round(py0), size, '#a8a8a8', 2); ground(); person(36, 32, '#f0f0f0'); person(54, 32, '#505050'); px(42, 38, 12, 2, '#ffffff');
  } else if (kind === 'victory') {
    paintPlanet(g, 28, 8, 40, '#b0b0b0', 1 + Math.floor(r(6) * 6)); px(34, 4, 28, 5, '#ffffff'); for (let i = 0; i < 4; i++) px(34 + i * 8, -2 + (i % 2) * 2, 4, 8, '#ffffff'); for (let i = 0; i < 30; i++) px(r(i) * W, r(i + 50) * H, 2, 1, '#ffffff');
  } else { paintPlanet(g, Math.round(px0), Math.round(py0) + 8, size + 8, '#a0a0a0', 1 + Math.floor(r(6) * 6)); paintPlanet(g, Math.round(r(7) * 80), 40, 10, '#d0d0d0', 4); }
  // Print it: four shades between ink and paper, with a dot pattern.
  const img = g.getImageData(0, 0, W, H), d = img.data, ink = [[40, 35, 29], [98, 90, 78], [158, 150, 134], [216, 212, 198]];
  for (let i = 0; i < d.length; i += 4) {
    const x = i / 4 % W, y = Math.floor(i / 4 / W), v = d[i] / 255 * 3 + (((x & 1) * 2 + (y & 1) * 3) % 4 / 4 - .4) * .8, c = ink[Math.max(0, Math.min(3, Math.round(v)))];
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
  }
  g.putImageData(img, 0, 0);
});
/** Helpers wear closed helmets, so they look like nobody in particular. */
const BODY = ['...######...', '..########..', '.##oooooo##.', '.##ooooow##.', '.##oooooo##.', '..########..', '...######...', '..##++++##..', '.#########.#', '#.########.#', '#.########.#', '..##....##..', '..##....##..', '.###....###.'];
const HAT: Record<string, string[]> = {
  fizz: ['............', '....#..#....', '.....##.....'], shake: ['.....++.....', '.....++.....', '....++++....'], scoop: ['..........+.', '.........+..', '...#####+...'],
  inky: ['............', '..+..+..+...', '..++++++++..'], patch: ['...+....+...', '...++..++...', '.....++.....'], hook: ['............', '.....##.....', '.##########.'],
};
export const helperSprite = (id: string, color: string) => sprite('h' + id, 12, 17, g => [...HAT[id], ...BODY].forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = ch === 'o' ? '#101820' : ch === 'w' ? '#ffffff' : ch === '+' ? '#f4efe0' : color; g.fillRect(x, y, 1, 1); } })));
