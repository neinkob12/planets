const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b instanceof Uint8Array ? b.slice().buffer : b)].map(x => x.toString(16).padStart(2, '0')).join('');
export const token = (bytes = 32) => hex(crypto.getRandomValues(new Uint8Array(bytes)));
export const sha = async (text: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
export async function hashPassword(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100_000 }, key, 256));
}
export function same(a: string, b: string) {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return d === 0;
}
/** Random number below n without bias. */
export function randomBelow(n: number) {
  const max = Math.floor(2 ** 32 / n) * n, a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= max);
  return a[0] % n;
}
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const gameCode = () => Array.from({ length: 7 }, () => LETTERS[randomBelow(LETTERS.length)]).join('');
export const sixDigits = () => String(randomBelow(1_000_000)).padStart(6, '0');
