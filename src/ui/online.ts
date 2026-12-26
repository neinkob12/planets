// Screens and calls for playing online: account, game list, lobby.
import type { GameState, HelperId, Order } from '../engine/types.ts';
import { esc } from './html.ts';
import { lang, langSwitch, T, tr } from './lang.ts';
import { setNames } from './names.ts';

/** Only the real website has a server behind it. */
export const ONLINE = import.meta.env.VITE_ONLINE === '1';
const KEY = 'uncles-login', INVITE = 'uncles-invite';
const store = { get: (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } }, set: (k: string, v: string) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* storage can be blocked */ } } };
let token = store.get(KEY);

export interface SeatInfo { seat: number; name: string; human: boolean; ready: boolean }
export interface Chat { id: number; seat: number; name: string; body: string; secret: boolean; at: number }
export interface GameInfo {
  helpers?: Partial<Record<HelperId, string>>;
  now: number; me: number; seats: SeatInfo[]; chat: Chat[]; view?: GameState; orders?: Order[];
  game: { id: string; code: string; name: string; status: 'lobby' | 'active' | 'done'; teams: boolean; hours: number; turn: number; deadline: number; host: boolean };
}
export class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); } }
export async function api<T = Record<string, never>>(action: string, body: object = {}): Promise<T> {
  let r: Response;
  try { r = await fetch('/api/' + action, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify({ lang, ...body }) }); }
  catch { throw new ApiError(T`No connection. Please check your internet.`, 0); }
  const data = await r.json().catch(() => ({ error: 'The server did not answer. Please try again.' })) as T & { error?: string };
  if (r.status === 401) { token = ''; store.set(KEY, ''); }
  if (!r.ok || data.error) throw new ApiError(tr(data.error ?? 'Something went wrong. Please try again.'), r.status);
  return data;
}
const loggedIn = (t: string) => { token = t; store.set(KEY, t); };

let screen: 'login' | 'signup' | 'forgot' | 'code' = 'login', email = '', purpose: 'signup' | 'login' | 'reset' = 'login';
let timer = 0, open: (id: string) => void = () => {};
const app = () => document.querySelector<HTMLElement>('#app')!;
/** Draws the current screen again after the language changed. */
export let redrawOnline: () => void = () => {};
export const stopPolling = () => clearTimeout(timer);
const page = (html: string) => { stopPolling(); app().innerHTML = `<main class="start plainbg"><div class="box wide">${langSwitch()}${html}</div></main>`; };
const problem = (text = '') => `<p id="err" class="err" role="alert">${esc(text)}</p>`;
/** Runs a form action, shows errors in the form and blocks double clicks. */
function form(id: string, run: (value: (name: string) => string) => Promise<void>) {
  const f = document.querySelector<HTMLFormElement>('#' + id)!;
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = f.querySelector<HTMLButtonElement>('button.hot')!, data = new FormData(f); btn.disabled = true;
    f.querySelector('#err')!.textContent = '';
    try { await run(k => String(data.get(k) ?? '')); } catch (x) { if (f.isConnected) f.querySelector('#err')!.textContent = (x as Error).message; }
    btn.disabled = false;
  });
}

/** Entry point. Opens the game list, or the login when needed. */
export async function online(openGame: (id: string) => void) {
  open = openGame;
  const invite = location.hash.match(/^#join-([A-Za-z0-9]+)$/)?.[1];
  if (invite) { store.set(INVITE, invite); history.replaceState(null, '', location.pathname); if (!token) screen = 'signup'; }
  if (!token) return account();
  try {
    const code = store.get(INVITE);
    if (code) { store.set(INVITE, ''); const { game } = await api<{ game: string }>('join', { code }); return lobby(game); }
    await list();
  } catch (e) { if (token) await list((e as Error).message).catch(x => page(`<form>${problem(x.message)}<button type="button" data-net="list">${T`Try again`}</button><button type="button" data-a="restart">${T`Back`}</button></form>`)); else account(); }
}
export const invited = () => ONLINE && /^#join-/.test(location.hash);

function account(note = '') {
  redrawOnline = () => account();
  const mail = `<label>${T`Email`}<input id="email" name="email" type="email" autocomplete="email" required value="${esc(email)}"></label>`;
  const pass = (label: string, auto: string) => `<label>${label}<input id="password" name="password" type="password" autocomplete="${auto}" minlength="8" maxlength="200" required></label>`;
  const link = (to: string, label: string) => `<button type="button" class="plain" data-net="${to}">${label}</button>`;
  const hint = store.get(INVITE) ? `<p>${T`You are invited to a game. Create an account or log in to join.`}</p>` : '';
  if (screen === 'signup') page(`<h1>${T`Join in`}</h1><form id="acc">${hint}<label>${T`Your name in the game`}<input id="name" name="name" maxlength="20" autocomplete="nickname" required></label>${mail}${pass(T`Password (at least 8 characters)`, 'new-password')}${problem(note)}<button class="hot">${T`Create account`}</button>${link('login', T`I already have an account`)}<button type="button" data-a="restart">${T`Back`}</button></form>`);
  if (screen === 'login') page(`<h1>${T`Log in`}</h1><form id="acc">${hint}${mail}${pass(T`Password`, 'current-password')}${problem(note)}<button class="hot">${T`Log in`}</button>${link('code', T`Log in with a code by email`)}${link('forgot', T`Forgot password`)}${link('signup', T`Create an account`)}<button type="button" data-a="restart">${T`Back`}</button></form>`);
  if (screen === 'forgot') page(`<h1>${T`New password`}</h1><form id="acc"><p>${T`We send a 6 digit code to your email.`}</p>${mail}${problem(note)}<button class="hot">${T`Send code`}</button>${link('login', T`Back to login`)}</form>`);
  if (screen === 'code') page(`<h1>${T`Your code`}</h1><form id="acc"><p>${T`If ${esc(email)} has an account, a 6 digit code is on its way. Look in your spam folder too.`}</p><label>${T`Code`}<input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,8}" required></label>${purpose === 'reset' ? pass(T`New password (at least 8 characters)`, 'new-password') : ''}${problem(note)}<button class="hot">${T`Continue`}</button>${link('login', T`Back to login`)}</form>`);
  form('acc', async v => {
    if (screen !== 'code') email = v('email').trim();
    if (screen === 'signup') {
      const r = await api<{ token?: string }>('signup', { email, name: v('name'), password: v('password') });
      if (!r.token) { screen = 'code'; purpose = 'signup'; return account(); }
      loggedIn(r.token);
    } else if (screen === 'login') loggedIn((await api<{ token: string }>('login', { email, password: v('password') })).token);
    else if (screen === 'forgot') { await api('sendcode', { email }); screen = 'code'; purpose = 'reset'; return account(); }
    else loggedIn((await api<{ token: string }>('usecode', { email, code: v('code'), password: purpose === 'reset' ? v('password') : undefined })).token);
    screen = 'login';
    await online(open);
  });
}

const left = (ms: number) => ms <= 0 ? T`a moment` : ms < 3_600_000 ? `${Math.ceil(ms / 60_000)} min` : `${Math.floor(ms / 3_600_000)} h`;
export const timeLeft = left;
type Listed = { id: string; name: string; status: string; turn: number; deadline: number; ready: boolean };
async function list(note = '') {
  redrawOnline = () => void list().catch(() => {});
  const me = await api<{ name: string; games: Listed[] }>('me');
  const state = (g: Listed) => g.status === 'lobby' ? T`Waiting for players` : g.status === 'done' ? T`Finished` : `${T`Turn ${g.turn}`}, ${g.ready ? T`you are ready` : T`your move`}, ${T`${left(g.deadline - Date.now())} left`}`;
  page(`<h1>${T`Hello ${esc(me.name)}`}</h1>${note ? problem(note) : ''}
  <form><h3>${T`Your games`}</h3><div class="list">${me.games.map(g => `<button type="button" class="item" data-net="${g.status === 'lobby' ? 'lobby' : 'play'}:${g.id}"><span>${esc(g.name)}<small>${state(g)}</small></span><span aria-hidden="true">›</span></button>`).join('') || `<p class="soft">${T`No games yet. Create one or enter an invite code.`}</p>`}</div></form>
  <form id="joinf"><h3>${T`Join with a code`}</h3><input id="jcode" name="code" aria-label="${T`Invite code`}" maxlength="10" required placeholder="${T`Invite code`}">${problem()}<button class="hot">${T`Join`}</button></form>
  <form id="newg"><h3>${T`Create a game`}</h3><label>${T`Name of the game`}<input id="gname" name="name" maxlength="40" required value="${T`Family war`}"></label>
  <label>${T`Players`}<select id="gsize" name="size"><option value="t6">${T`Teams of two, 6 players`}</option><option value="t4">${T`Teams of two, 4 players`}</option>${[6, 5, 4, 3, 2].map(n => `<option value="${n}">${T`${n} players, everyone alone`}</option>`).join('')}</select></label>
  <label>${T`Time for each turn`}<select id="ghours" name="hours"><option value="24">${T`Up to 24 hours`}</option><option value="48">${T`Up to 48 hours`}</option><option value="12">${T`Up to 12 hours`}</option><option value="1">${T`Up to 1 hour (game night)`}</option></select></label>
  <p class="soft">${T`The turn runs as soon as everybody is ready. Empty seats are played by the computer.`}</p>${problem()}<button class="hot">${T`Create`}</button></form>
  <div class="row"><button data-net="logout">${T`Log out`}</button><button data-a="restart">${T`Back to start screen`}</button></div>`);
  form('joinf', async v => lobby((await api<{ game: string }>('join', { code: v('code') })).game));
  form('newg', async v => { const size = v('size'), teams = size[0] === 't'; await lobby((await api<{ game: string }>('create', { name: v('name'), seats: Number(size.replace('t', '')), teams, hours: Number(v('hours')) })).game); });
}
export const inviteLink = (code: string) => `${location.origin}/#join-${code}`;
let shown = '';
async function lobby(id: string, again = false): Promise<void> {
  redrawOnline = () => void lobby(id).catch(() => {});
  const i = await api<GameInfo>('get', { game: id });
  if (i.game.status !== 'lobby') { stopPolling(); shown = ''; return open(id); }
  const key = JSON.stringify([i.seats, i.game]);
  if (!again || key !== shown) {
    shown = key;
    const seat = (s: SeatInfo) => s.human ? `<div class="row seat"><span>${esc(s.name)}${s.seat === i.me ? ` ${T`(you)`}` : ''}</span>${i.game.host && s.seat !== i.me ? `<button data-net="kick:${id}:${s.seat}">${T`Remove`}</button>` : ''}</div>` : `<div class="row seat"><span class="soft">${T`Free (computer)`}</span><button data-net="sit:${id}:${s.seat}">${T`Sit here`}</button></div>`;
    const teams = i.game.teams ? Array.from({ length: i.seats.length / 2 }, (_, t) => `<div class="team"><h3>${T`Team ${t + 1}`}</h3>${i.seats.slice(t * 2, t * 2 + 2).map(seat).join('')}</div>`).join('') : `<div class="team">${i.seats.map(seat).join('')}</div>`;
    page(`<h1>${esc(i.game.name)}</h1><form><h3>${T`Invite your family`}</h3><p>${T`Send them this link:`}</p><input id="link" readonly value="${esc(inviteLink(i.game.code))}" aria-label="${T`Invite link`}"><button type="button" data-net="copy">${T`Copy link`}</button><p class="soft">${T`Or tell them the code ${esc(i.game.code)}.`}</p></form>
    <form>${teams}<p class="soft">${i.game.hours > 1 ? T`Each turn lasts up to ${i.game.hours} hours.` : T`Each turn lasts up to 1 hour.`}</p>${problem()}${i.game.host ? `<button type="button" class="hot" data-net="start:${id}">${T`Start the game`}</button>` : `<p>${T`Waiting for the host to start.`}</p>`}</form>
    <div class="row"><button data-net="list">${T`Back to my games`}</button><button data-net="leave:${id}">${T`Leave game`}</button></div>`);
  }
  stopPolling(); timer = window.setTimeout(() => { if (document.querySelector('#link')) lobby(id, true).catch(() => {}); }, 4000);
}

/** Buttons marked data-net. */
document.addEventListener('click', async e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-net]'); if (!b || b.disabled) return;
  const [cmd, id, seat] = b.dataset.net!.split(':');
  const fail = (x: unknown) => { const p = document.querySelector('#err'); if (p) p.textContent = (x as Error).message; };
  try {
    if (cmd === 'login' || cmd === 'signup' || cmd === 'forgot') { screen = cmd; return account(); }
    if (cmd === 'code') {
      const input = document.querySelector<HTMLInputElement>('#email')!; if (!input.reportValidity()) return;
      email = input.value.trim(); await api('sendcode', { email }); screen = 'code'; purpose = 'login'; return account();
    }
    if (cmd === 'copy') { const l = document.querySelector<HTMLInputElement>('#link')!; try { await navigator.clipboard.writeText(l.value); b.textContent = T`Copied`; } catch { l.select(); } return; }
    if (cmd === 'list') return await online(open);
    if (cmd === 'play') return open(id);
    if (cmd === 'lobby') return await lobby(id);
    if (cmd === 'logout') { await api('logout').catch(() => {}); setNames(); loggedIn(''); return account(); }
    b.disabled = true;
    if (cmd === 'sit' || cmd === 'kick') { await api(cmd === 'sit' ? 'sit' : 'leave', { game: id, seat: Number(seat) }); return await lobby(id); }
    if (cmd === 'start') { await api('start', { game: id }); return open(id); }
    if (cmd === 'leave') { await api('leave', { game: id }); return await list(); }
  } catch (x) { b.disabled = false; if ((x as ApiError).status === 401) { screen = 'login'; account(T`Please log in again.`); } else fail(x); }
});
