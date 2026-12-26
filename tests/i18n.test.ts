import { expect, it } from 'vitest';
import { DE } from '../src/content/de.ts';
import { find, template } from '../src/content/i18n.ts';
import { botOrders } from '../src/engine/ai.ts';
import { newGame, resolveTurn, viewFor } from '../src/engine/engine.ts';
import { content, messages, screens } from './texts.ts';

const holes = (t: string) => { const h = t.match(/\{\w*\}/g) ?? []; return new Set(h).has('{}') ? h.length : new Set(h).size; };
it('has a German version of every text', () => {
  expect([...screens(), ...messages(), ...content()].filter(t => !Object.hasOwn(DE, t))).toEqual([]);
});
it('keeps every value and uses no long dashes', () => {
  for (const [en, de] of Object.entries(DE)) { expect(holes(de), en).toBe(holes(en)); expect(en + de).not.toMatch(/[\u2013\u2014]/); }
});
it('translates sentences with values, and leaves names alone', () => {
  expect(find('Needs 30 iron on Ember')).toBe('Dafür brauchst du 30 Eisen auf Ember');
  expect(find('Jo beat back an invasion of Ember by Max.')).toBe('Jo schlägt den Angriff von Max auf Ember zurück.');
  expect(find('Battle at Nox: Jo lost 1 ship, Max lost 3 ships, defenses fell from 6 to 2.')).toBe('Schlacht bei Nox: Jo verlor 1 Schiff, Max verlor 3 Schiffe, Abwehr fiel von 6 auf 2.');
  expect(find('Frigate 12 is ready at Nox.')).toBe('Fregatte 12 ist auf Nox startklar.');
  expect(template('de', 'Hello {}', ['iron'])).toBe('Hallo iron');
});
it('translates all news of whole games', () => {
  for (const teams of [false, true]) {
    let s = newGame({ seed: 5, teams, players: ['Ana', 'Ben', 'Grumpf & Sons', 'The Beige Empire'].map(name => ({ name, isBot: true })) });
    while (!s.winners) {
      s = resolveTurn(s, s.players.map(p => p.alive ? botOrders(viewFor(s, p.id), p.id) : []));
      for (const n of s.news) expect(find(n.text), n.text).not.toBeNull();
    }
  }
});
