// Tiny pixel sprites, drawn once with ordered dithering like old 256 color games.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const cache = new Map<string, string>();
type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
export const noise = (x: number, y: number, s: number) => { const v = Math.sin(x * 12.9 + y * 78.2 + s * 37.7) * 43758.5; return v - Math.floor(v); };
/** Smooth noise for continents and clouds. */
function land(x: number, y: number, s: number) {
  const X = Math.floor(x), Y = Math.floor(y), f = (t: number) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y);
  const a = noise(X, Y, s), b = noise(X + 1, Y, s), c = noise(X, Y + 1, s), d = noise(X + 1, Y + 1, s);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
/** Paints a lit planet into a canvas, `size` pixels wide. */
export function paintPlanet(g: CanvasRenderingContext2D, ox: number, oy: number, size: number, color: string, seed: number) {
  const base = rgb(color), ramp = [mix(base, [0, 0, 0], .85), mix(base, [0, 0, 0], .6), mix(base, [0, 0, 0], .3), base, mix(base, [255, 255, 255], .4)];
  const R = size / 2, k = 5 / size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (x + .5 - R) / R, ny = (y + .5 - R) / R, d = nx * nx + ny * ny; if (d > 1) continue;
    const light = (-nx * .6 - ny * .55 + Math.sqrt(1 - d) * .6) * .8 + .22;
    const n = land(x * k + seed, y * k * 1.8, seed) * .7 + land(x * k * 2.6, y * k * 4, seed + 9) * .3;
    const lvl = Math.max(0, Math.min(3.99, light * 3.6 + (n - .5) * 1.9)), i = Math.floor(lvl);
    const c = ramp[lvl - i > (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16 ? i + 1 : i];
    g.fillStyle = `rgb(${c})`; g.fillRect(ox + x, oy + y, 1, 1);
  }
}
export function sprite(key: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  let url = cache.get(key);
  if (!url) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!); url = c.toDataURL(); cache.set(key, url); }
  return url;
}
export const planetSprite = (size: number, color: string, seed: number) => sprite(`p${size}${color}${seed % 7}`, size, size, g => paintPlanet(g, 0, 0, size, color, seed % 7));
export const SHIP = ['....#....', '...#+#...', '...#+#...', '..##+##..', '.###+###.', '#########', '#.##.##.#', '...#.#...'];
export const shipSprite = (color: string) => sprite('s' + color, 9, 8, g => SHIP.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = ch === '+' ? '#ffffff' : color; g.fillRect(x, y, 1, 1); } })));

/** Title picture: a ringed gas giant and a small moon, in chunky pixels. */
export function paintTitle(c: HTMLCanvasElement) {
  if (!c.clientWidth || !c.clientHeight) return;
  const tall = c.clientHeight > c.clientWidth, dot = tall ? 2 : 3, W = c.width = Math.round(c.clientWidth / dot), H = c.height = Math.round(c.clientHeight / dot), g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 170; i++) { const v = noise(i, 4, 2); g.fillStyle = v > .8 ? '#ffffff' : v > .4 ? '#8a90a0' : '#454a58'; g.fillRect(Math.floor(noise(i, 1, 1) * W), Math.floor(noise(i, 2, 1) * H), 1, 1); }
  // Upright screens show the whole planet below the menu, wide ones fill the right side.
  const size = Math.round(tall ? Math.min(W * .52, H * .3) : Math.min(H * .85, W * .5)), px = Math.round(tall ? (W - size) / 2 : W * .97 - size), py = Math.round(tall ? H * .78 - size / 2 : H * .5 - size * .45), cx = px + size / 2, cy = py + size / 2;
  const ring = (front: boolean) => {
    for (let y = -size; y < size; y++) for (let x = -size; x < size; x++) {
      const u = x * .94 + y * .34, v = (-x * .34 + y * .94) * 4.2, r = Math.hypot(u, v) / size;
      if (r < .66 || r > .95 || (r > .8 && r < .825) || (v > 0) !== front) continue;
      if ((BAYER[(y & 3) * 4 + (x & 3)]) / 16 > .95 - Math.abs(r - .8) * 2.4) continue;
      g.fillStyle = r > .82 ? '#9a8a6a' : '#cbb98e'; g.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
    }
  };
  ring(false); paintPlanet(g, px, py, size, '#c87838', 3); ring(true);
  paintPlanet(g, Math.round(W * (tall ? .82 : .56)), Math.round(H * (tall ? .6 : .1)), Math.round(size * .14), '#8a94a0', 5);
}
