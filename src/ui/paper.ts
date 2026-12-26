// The Stefan Times: turns the reports of a turn into a front page.
import { ADS, type Art, QUIET, STORIES } from '../content/stories.ts';
import { template } from '../content/i18n.ts';
import { UNCLES } from '../content/uncles.ts';
import type { GameState } from '../engine/types.ts';
import { esc } from './html.ts';
import { lang, T, tr } from './lang.ts';
import { named } from './names.ts';
import { scene } from './scenes.ts';
import { PORTRAITS } from './portraits.ts';

export function paperHtml(s: GameState, me: number): string {
  const mine = (text: string) => text.includes(s.players[me].name) ? 0 : 0.5;
  const found = s.news.filter(n => !n.uncle).map(n => {
    const i = STORIES.findIndex(x => x.re.test(n.text)), story = STORIES[i];
    return { n, story, // Everyday news take turns on the front page.
      rank: !story ? 9 : story.rank < 2 ? story.rank + mine(n.text) : 2 + (story.rank + s.turn) % 4 + mine(n.text), parts: story ? n.text.match(story.re)!.slice(1).map(x => x.includes(' lost ') ? tr(`Battle at X: ${x}.`).split(': ').slice(1).join(': ').slice(0, -1) : tr(x)) : [] };
  }).sort((a, b) => a.rank - b.rank);
  // Four stories of different kinds. Everything else is printed in short.
  const top: typeof found = [], short: typeof found = [];
  for (const f of found) if (f.story && top.length < 4 && !top.some(t => t.story === f.story || t.story.art === f.story.art)) top.push(f); else short.push(f);
  const pick = <V>(a: V[], k: number) => a[(s.turn + k) % a.length], say = (key: string, parts: string[]) => esc(template(lang, key, parts));
  const picture = (kind: Art, k: number) => kind === 'babsi' || kind === 'stefan' ? `<img class="px" alt="" src="${PORTRAITS[kind]}" data-face>` : `<img class="px" alt="" src="${scene(kind, s.turn * 7 + k)}">`;
  const stories = top.map((f, k) => ({ head: say(pick(f.story.head, k), f.parts), body: say(pick(f.story.body, k), f.parts), art: f.story.art }));
  for (let k = 0; stories.length < 4; k++) { const q = pick(QUIET, k * 2); stories.push({ head: say(q.head, []), body: say(q.body, []), art: q.art }); }
  const article = (x: typeof stories[0], k: number) => `<article><h3>${x.head}</h3>${picture(x.art, k)}<p>${x.body}</p></article>`;
  const title = `<h2>The Stefan Times</h2><p class="date"><span>${T`Turn ${s.turn}`}</span><span>${T`Price: one glass of red`}</span></p>`;
  const leaf = (label: string) => `<button class="leaf" data-a="leaf">${label}</button>`, ad = (k: number) => `<p class="ad">${esc(tr(pick(ADS, k)))}</p>`;
  return `<div class="paper" data-page="0"><div class="cover sheet">${title}<h3>${stories[0].head}</h3>${picture(stories[0].art, 0)}
  <ul class="teaser">${stories.slice(1).map(x => `<li>${x.head}</li>`).join('')}</ul>${leaf(T`Open the paper`)}</div>
  <div class="inside"><div class="sheet">${stories.filter((_, k) => k % 2 === 0).map((x, k) => article(x, k * 2)).join('')}</div>
  <div class="sheet">${stories.filter((_, k) => k % 2).map((x, k) => article(x, k * 2 + 1)).join('')}
  ${short.length ? `<section><h4>${T`In brief`}</h4><ul>${short.map(f => `<li>${esc(tr(named(f.n.text)))}</li>`).join('')}</ul></section>` : ''}
  ${s.quests.length ? `<section><h4>${T`Your open quests`}</h4><ul>${s.quests.map(q => `<li>${esc(tr(UNCLES[q.uncle].name))}: ${esc(tr(UNCLES[q.uncle].quests[q.quest].title))}, ${T`Turns left: ${q.deadline - s.turn}`}</li>`).join('')}</ul></section>` : ''}${ad(0)}</div>${leaf(T`Close the paper`)}</div>
  <div class="back sheet">${title}<h4>${T`Small ads`}</h4>${[1, 2, 3].map(ad).join('')}<img class="px" alt="" src="${PORTRAITS.stefan}" data-face><p>${T`That was all I decided to print today. Cheers!`}</p>${leaf(T`Put it away`)}</div></div>`;
}
/** Cover, both pages, back page. Returns false when the paper has been read. */
export function turnLeaf(paper: HTMLElement): boolean {
  const page = Number(paper.dataset.page) + 1; if (page > 2) return false;
  paper.dataset.page = String(page); paper.querySelectorAll<HTMLElement>('.leaf')[page].focus({ preventScroll: true });
  return true;
}
