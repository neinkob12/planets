// Notifications in the browser. The push itself is empty, the page's helper script then asks the server for the text.
const HOSTS = ['fcm.googleapis.com', 'push.services.mozilla.com', 'push.apple.com', 'notify.windows.com'];
/** Only the push services of the big browsers, so nobody can make the server call other addresses. */
export function goodEndpoint(v: unknown): v is string {
  if (typeof v !== 'string' || v.length > 1000) return false;
  try { const u = new URL(v); return u.protocol === 'https:' && !u.port && !u.username && HOSTS.some(h => u.hostname === h || u.hostname.endsWith('.' + h)); } catch { return false; }
}
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
/** The public half of the key in the form browsers want. */
export function publicKey(jwk: string): string { const k = JSON.parse(jwk); return b64(new Uint8Array([4, ...bytes(k.x), ...bytes(k.y)])); }
/** Rings the bell. False when this browser no longer wants to hear from us. */
export async function ring(jwk: string, endpoint: string, site: string): Promise<boolean> {
  const key = await crypto.subtle.importKey('jwk', JSON.parse(jwk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), text = (o: object) => b64(new TextEncoder().encode(JSON.stringify(o)));
  const head = `${text({ typ: 'JWT', alg: 'ES256' })}.${text({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: site })}`;
  const sign = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(head)));
  const r = await fetch(endpoint, { method: 'POST', headers: { ttl: '43200', urgency: 'normal', authorization: `vapid t=${head}.${sign}, k=${publicKey(jwk)}` } });
  if (!r.ok) console.error('push failed', r.status);
  return r.status !== 404 && r.status !== 410;
}
