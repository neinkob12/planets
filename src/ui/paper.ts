// The Stefan Times: turns the reports of a turn into a front page.
import { ADS, QUIET, STORIES } from '../content/stories.ts';
import { template } from '../content/i18n.ts';
import { UNCLES } from '../content/uncles.ts';
import type { GameState } from '../engine/types.ts';
import { esc } from './html.ts';
import { lang, T, tr } from './lang.ts';
import { named } from './names.ts';
import { scene } from './scenes.ts';
import { PORTRAITS } from './portraits.ts';

export function paperHtml(s: GameState, me: number, button: string): string {
  const mine = (text: string) => text.includes(s.players[me].name) ? 0 : 0.5;
  const found = s.news.filter(n => !n.uncle).map(n => {
    const i = STORIES.findIndex(x => x.re.test(n.text)), story = STORIES[i];
    return { n, story, // Everyday news take turns on the front page.
      rank: !story ? 9 : story.rank < 2 ? story.rank + mine(n.text) : 2 + (story.rank + s.turn) % 4 + mine(n.text), parts: story ? n.text.match(story.re)!.slice(1).map(x => x.includes(' lost ') ? tr(`Battle at X: ${x}.`).split(': ').slice(1).join(': ').slice(0, -1) : tr(x)) : [] };
  }).sort((a, b) => a.rank - b.rank);
  // The front page has room for three stories, each of a different kind. Everything else is printed in short.
  const top: typeof found = [], short: typeof found = [];
  for (const f of found) if (f.story && top.length < 3 && !top.some(t => t.story === f.story || t.story.art === f.story.art)) top.push(f); else short.push(f);
  const pick = <V>(a: V[], k: number) => a[(s.turn + k) % a.length], say = (key: string, parts: string[]) => esc(template(lang, key, parts));
  const picture = (kind: Parameters<typeof scene>[0], k: number) => `<img class="px" alt="" src="${kind === 'babsi' ? PORTRAITS.babsi : scene(kind, s.turn * 7 + k)}" ${kind === 'babsi' ? 'data-face' : ''}>`;
  const stories = top.map((f, k) => ({ head: say(pick(f.story.head, k), f.parts), body: say(pick(f.story.body, k), f.parts), art: f.story.art }));
  if (stories.length < 2) { const q = pick(QUIET, 0); stories.push({ head: say(q.head, []), body: say(q.body, []), art: 'quiet' }); }
  return `<div class="paper pad"><h2>The Stefan Times</h2><p class="date"><span>${T`Turn ${s.turn}`}</span><span>${T`Price: one glass of red`}</span></p>
  ${stories.map((x, k) => `<article class="${k ? '' : 'lead'}"><h3>${x.head}</h3>${picture(x.art, k)}<p>${x.body}</p></article>`).join('')}
  ${short.length ? `<section><h4>${T`In brief`}</h4><ul>${short.map(f => `<li>${esc(tr(named(f.n.text)))}</li>`).join('')}</ul></section>` : ''}
  ${s.quests.length ? `<section><h4>${T`Your open quests`}</h4><ul>${s.quests.map(q => `<li>${esc(tr(UNCLES[q.uncle].name))}: ${esc(tr(UNCLES[q.uncle].quests[q.quest].title))}, ${T`Turns left: ${q.deadline - s.turn}`}</li>`).join('')}</ul></section>` : ''}
  <p class="ad">${esc(tr(pick(ADS, 0)))}</p>${button}</div>`;
}
