import icon from './icons/icon.png';
import page from '../dist-site/index.html';
import type { Galaxy } from './galaxy.ts';
export { Galaxy } from './galaxy.ts';
export interface Env {
  GALAXY: DurableObjectNamespace<Galaxy>;
  MAIL_FROM: string; SITE_URL: string; RESEND_API_KEY?: string; RESEND_URL?: string;
  /** The family's own names for the helpers, as JSON. A secret, so they stay out of the public code. */
  HELPER_NAMES?: string;
}
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    // One address only, so nobody has to log in twice.
    if (url.hostname.startsWith('www.')) return Response.redirect(url.href.replace('//www.', '//'), 301);
    if (!url.pathname.startsWith('/api/')) {
      if (['/icon.png', '/favicon.ico', '/apple-touch-icon.png'].includes(url.pathname)) return new Response(icon, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
      if (url.pathname !== '/') return Response.redirect(url.origin, 302);
      return new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff' } });
    }
    if (req.method !== 'POST') return new Response('POST only', { status: 405 });
    if (Number(req.headers.get('content-length') ?? 0) > 200_000) return new Response('Too big', { status: 413 });
    // One small database object is plenty for a family, and it handles requests one after another.
    return env.GALAXY.get(env.GALAXY.idFromName('main')).fetch(req);
  },
};
