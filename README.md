# Beware of Babsi

A turn-based space strategy game for the browser, in the spirit of classic play-by-mail space games, with our own rules, names and art.

- `npm install`, then `npm run dev` to play locally
- `npm test` runs the rules tests
- `npm run build` creates a single file, `dist/index.html`

## Where things are
- `src/content/uncles.ts`: the uncles, what they say, their quests and portraits
- `src/content/babsi.ts`, `helpers.ts`, `stories.ts`: Dr. Babsi, the six helpers, the newspaper
- `src/content/bigp.ts`, `src/engine/seer.ts`: Big P, who sells good moves and the plans of rivals
- `src/content/name.ts`: the name of the game (also in `index.html`)
- `src/content/de.ts`: German for every English text; a test fails when one is missing
- `src/engine/data.ts`: ship stats, prices, turn limit and win condition
- `src/engine/engine.ts`: the rules (no browser code, the server runs the same file)
- `src/engine/ai.ts`: computer rivals
- `src/ui/`: map, panels, pop-ups and pixel sprites
- `src/ui/tutorial.ts`: the guided first game
- `src/ui/online.ts`: login, game list and lobby
- `worker/`: the server for online play (accounts, games, turns, chat)
- `tools/play.ts`: plays the game as text, for playtests
- `art/`: drawings the pixel portraits were made from

## Online play
One Cloudflare Worker serves the page and the API. One Durable Object with its own SQLite database holds everything.
- `npm run site` runs the online version on this computer
- `npm run deploy` checks, tests and publishes it
- The rules only run on the server. Each player receives only what their planets and ships can see.

### Switching on email
Until this is done, accounts work without a confirmation code, and login codes, forgotten passwords and "your turn" emails are off.
1. Connect the domain to the Worker in the Cloudflare dashboard (Worker, Settings, Domains & Routes)
2. Create a Resend account, add the domain there and copy its DNS records to Cloudflare
3. `npx wrangler secret put RESEND_API_KEY` (never write the key into a file here)
4. For browser notifications, store a P-256 private key as JWK: `npx wrangler secret put VAPID_KEY` (never write it into a file here)
5. Set `MAIL_FROM` and `SITE_URL` in `wrangler.jsonc`, then `npm run deploy`
