// Collects every English text that a player can see, so a missing translation fails the tests.
import { readdirSync, readFileSync } from 'node:fs';
import { parseSync } from 'vite';
import { BABSI } from '../src/content/babsi.ts';
import { BIGP } from '../src/content/bigp.ts';
import { HELPERS } from '../src/content/helpers.ts';
import { ADS, QUIET, STORIES } from '../src/content/stories.ts';
import { UNCLES } from '../src/content/uncles.ts';
import { ENGINES, METALS, SHIPS, WEAPONS } from '../src/engine/data.ts';
import { STEPS } from '../src/ui/tutorial.ts';

type Node = any; // Plain syntax tree nodes.
const key = (t: Node): string => t.quasis.map((q: Node) => q.value.cooked).join('{}');
function walk(file: string, visit: (n: Node, add: (n: Node) => void) => void) {
  const out: string[] = [], add = (n: Node) => {
    if (n.type === 'Literal' && typeof n.value === 'string') out.push(n.value);
    else if (n.type === 'TemplateLiteral') out.push(key(n));
    else if (n.type === 'ConditionalExpression') { add(n.consequent); add(n.alternate); }
  };
  const go = (n: Node) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(go);
    if (n.type) visit(n, add);
    Object.values(n).forEach(go);
  };
  go(parseSync(file, readFileSync(file, 'utf8')).program);
  return out;
}
/** T`...` in the screens. */
export const screens = () => readdirSync('src/ui').filter(f => f.endsWith('.ts')).flatMap(f => walk('src/ui/' + f, (n, add) => { if (n.type === 'TaggedTemplateExpression' && n.tag.name === 'T') add(n.quasi); }));
/** Reasons the rules refuse an order, news, and error messages of the server. */
export const messages = () => [
  ...['src/engine/engine.ts', 'src/engine/boss.ts', 'src/engine/seer.ts'].flatMap(f => walk(f, (n, add) => {
    if (n.type === 'ReturnStatement' && n.argument) add(n.argument);
    if (n.type === 'Property' && n.key.name === 'text') add(n.value);
  })),
  ...walk('worker/galaxy.ts', (n, add) => { if (n.type === 'NewExpression' && n.callee.name === 'Oops') n.arguments.forEach(add); }),
  // Emails: the subject and every paragraph are translated on their own.
  ...walk('worker/galaxy.ts', (n, add) => { if (n.type === 'CallExpression' && ['mail', 'tellAll', 'mailAll', 'ringAll'].includes(n.callee.property?.name)) n.arguments.forEach(add); }).flatMap(t => t.split('\n\n')),
].filter(t => t !== '{}');
const strings = (o: unknown): string[] => typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : [];
export const content = () => [
  ...Object.values(UNCLES).flatMap(u => [u.name, u.title, ...u.greetings, ...u.eventLines, ...u.quests.flatMap(q => [q.title, q.brief, q.done])]),
  ...Object.values(HELPERS).flatMap(h => [h.skill, h.line]), ...ADS, ...QUIET.flatMap(q => [q.head, q.body]), ...STORIES.flatMap(s => [...s.head, ...s.body]),
  ...strings({ ...BIGP, name: '', color: '' }).filter(Boolean),
  ...strings({ ...BABSI, name: '', ship: '', color: '' }).filter(Boolean), ...STEPS.map(s => s.text), ...METALS,
  ...Object.values(SHIPS).flatMap(s => [s.label, s.blurb, `a ${s.label}`]), ...[...Object.values(ENGINES), ...Object.values(WEAPONS)].flatMap(x => [x.label, x.blurb]),
];
