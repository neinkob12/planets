# Uncles of the galaxy

A turn-based space strategy game for the browser, in the spirit of classic play-by-mail space games, with our own rules, names and art.

- `npm install`, then `npm run dev` to play locally
- `npm test` runs the rules tests
- `npm run build` creates a single file, `dist/index.html`

## Where things are
- `src/content/uncles.ts`: the uncles, what they say, their quests and portraits
- `src/engine/data.ts`: ship stats, prices, turn limit and win condition
- `src/engine/engine.ts`: the rules (no browser code, so a server can run them later)
- `src/engine/ai.ts`: computer rivals
- `src/ui/`: map, panels, pop-ups and pixel sprites
- `src/ui/tutorial.ts`: the guided first game
- `art/`: drawings the pixel portraits were made from

## Plan
1. Playable game against computer rivals (done, with tutorial and teams of two)
2. Online play for up to 6: email and password login, email codes, invites, turns that run when everyone is ready or after 24 hours
3. More uncles, quests and events
