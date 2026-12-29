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

export interface SeatInfo { seat: number; name: string; human: boolean; ready: boolean; /** Has a personal link, but nobody has used it yet. */ invited?: boolean; invite?: string }
export interface Chat { id: number; seat: number; name: string; body: string; secret: boolean; at: number }
export interface GameInfo {
  helpers?: Partial<Record<HelperId, string>>;
  now: number; me: number; seats: SeatInfo[]; chat: Chat[]; view?: GameState; orders?: Order[];
  game: { id: string; code: string; name: string; status: 'lobby' | 'active' | 'done'; teams: boolean; hours: number; turn: number; deadline: number; host: boolean; size: number; daily: boolean; start: number; labels: string[] };
  bell?: string;
}
/** What a link tells before the login. */
interface Invite { name: string; start: number; status: string; you: string; taken: boolean; teams: { label: string; mine: boolean; names: string[] }[] }
let invite: Invite | null = null;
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
  const fromLink = location.hash.match(/^#join-([A-Za-z0-9]+)$/)?.[1];
  if (fromLink) { store.set(INVITE, fromLink); history.replaceState(null, '', location.pathname); if (!token) screen = 'signup'; }
  if (store.get(INVITE) && !token) invite = await api<Invite>('invite', { code: store.get(INVITE) }).catch(() => null);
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
  const guest = store.get(INVITE) ? invite : null, hint = guest?.start || guest?.you ? '' : store.get(INVITE) ? `<p>${T`You are invited to a game. Create an account or log in to join.`}</p>` : '', hello = guest?.start || guest?.you ? welcome(guest) : '';
  if (screen === 'signup') page(`${hello || `<h1>${T`Join in`}</h1>`}<form id="acc">${hello ? `<h3>${T`Save your seat`}</h3>` : ''}${hint}<label>${T`Your name in the game`}<input id="name" name="name" maxlength="20" autocomplete="nickname" required value="${esc(guest?.you ?? '')}"></label>${mail}${pass(T`Password (at least 8 characters)`, 'new-password')}${problem(note)}<button class="hot">${T`Create account`}</button>${link('login', T`I already have an account`)}<button type="button" data-a="restart">${T`Back`}</button></form>`);
  if (screen === 'login') page(`${hello || `<h1>${T`Log in`}</h1>`}<form id="acc">${hint}${mail}${pass(T`Password`, 'current-password')}${problem(note)}<button class="hot">${T`Log in`}</button>${link('code', T`Log in with a code by email`)}${link('forgot', T`Forgot password`)}${link('signup', T`Create an account`)}<button type="button" data-a="restart">${T`Back`}</button></form>`);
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

/** "1 January" in the player's language. Games with one turn a day follow the German clock. */
const day = (ms: number) => new Date(ms).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' });
const until = (ms: number) => { const d = Math.floor(ms / 86_400_000), h = Math.floor(ms / 3_600_000) % 24; return d > 1 ? T`${d} days and ${h} h` : d === 1 ? T`1 day and ${h} h` : left(ms); };
const teamsHtml = (teams: Invite['teams']) => teams.map((t, i) => `<div class="team"><h3>${esc(t.label || T`Team ${i + 1}`)}${t.mine ? ` <span class="soft">${T`(your team)`}</span>` : ''}</h3><p>${t.names.map(esc).join(', ') || `<span class="soft">${T`Not planned yet`}</span>`}</p></div>`).join('');
/** The first thing somebody sees who opens an invitation. */
const welcome = (i: Invite) => `<h1>${i.you ? T`Cool, ${esc(i.you)}!` : T`You are invited!`}</h1><form><h3>${esc(i.name)}</h3>${i.status === 'lobby' && i.start ? `<p>${T`The game starts on ${day(i.start)}. From 0:00 you can make your first move, and you have time until 23:59.`}</p><p class="note">${T`Starts in ${until(i.start - Date.now())}`}</p><p>${T`After that there is one turn every day, 30 in total. A few minutes a day are enough.`}</p>` : i.status === 'active' ? `<p>${T`The game is already running. Your seat is waiting for you.`}</p>` : ''}${teamsHtml(i.teams)}${i.taken ? `<p class="soft">${T`Somebody has already used this link. If that was you, just log in.`}</p>` : ''}</form>`;
const left = (ms: number) => ms <= 0 ? T`a moment` : ms < 3_600_000 ? `${Math.ceil(ms / 60_000)} min` : `${Math.floor(ms / 3_600_000)} h`;
export const timeLeft = left;
type Listed = { id: string; name: string; status: string; turn: number; deadline: number; start: number; ready: boolean };
async function list(note = '') {
  redrawOnline = () => void list().catch(() => {});
  const me = await api<{ name: string; games: Listed[] }>('me');
  const state = (g: Listed) => g.status === 'lobby' ? g.start ? T`Starts on ${day(g.start)}` : T`Waiting for players` : g.status === 'done' ? T`Finished` : `${T`Turn ${g.turn}`}, ${g.ready ? T`you are ready` : T`your move`}, ${T`${left(g.deadline - Date.now())} left`}`;
  const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  page(`<h1>${T`Hello ${esc(me.name)}`}</h1>${note ? problem(note) : ''}
  <form><h3>${T`Your games`}</h3><div class="list">${me.games.map(g => `<button type="button" class="item" data-net="${g.status === 'lobby' ? 'lobby' : 'play'}:${g.id}"><span>${esc(g.name)}<small>${state(g)}</small></span><span aria-hidden="true">›</span></button>`).join('') || `<p class="soft">${T`No games yet. Create one or enter an invite code.`}</p>`}</div></form>
  <form id="joinf"><h3>${T`Join with a code`}</h3><input id="jcode" name="code" aria-label="${T`Invite code`}" maxlength="10" required placeholder="${T`Invite code`}">${problem()}<button class="hot">${T`Join`}</button></form>
  <form id="newg"><h3>${T`Create a game`}</h3><label>${T`Name of the game`}<input id="gname" name="name" maxlength="40" required value="${T`Family war`}"></label>
  <label>${T`Players`}<select id="gsize" name="size"><option value="T6">${T`Teams of three, 6 players`}</option><option value="t6">${T`Teams of two, 6 players`}</option><option value="t4">${T`Teams of two, 4 players`}</option>${[6, 5, 4, 3, 2].map(n => `<option value="${n}">${T`${n} players, everyone alone`}</option>`).join('')}</select></label>
  <label>${T`Time for each turn`}<select id="ghours" name="hours"><option value="day">${T`One turn a day, 0:00 to 23:59`}</option><option value="24">${T`Up to 24 hours`}</option><option value="48">${T`Up to 48 hours`}</option><option value="12">${T`Up to 12 hours`}</option><option value="1">${T`Up to 1 hour (game night)`}</option></select></label>
  <label id="firstday">${T`First day`}<input name="first" type="date" min="${tomorrow}" value="${tomorrow < '2027-01-01' ? '2027-01-01' : tomorrow}"></label>
  <p class="soft" id="pace"></p>${problem()}<button class="hot">${T`Create`}</button></form>
  <div class="row"><button data-net="logout">${T`Log out`}</button><button data-a="restart">${T`Back to start screen`}</button></div>`);
  form('joinf', async v => lobby((await api<{ game: string }>('join', { code: v('code') })).game));
  form('newg', async v => { const size = v('size'), daily = v('hours') === 'day'; await lobby((await api<{ game: string }>('create', { name: v('name'), seats: Number(size.replace(/t/i, '')), teams: /t/i.test(size), size: size[0] === 'T' ? 3 : 2, daily, first: v('first'), hours: Number(v('hours')) })).game); });
  const hours = document.querySelector<HTMLSelectElement>('#ghours')!, pace = () => {
    const daily = hours.value === 'day'; document.querySelector<HTMLElement>('#firstday')!.hidden = !daily;
    document.querySelector('#pace')!.textContent = daily ? T`The game starts by itself at midnight. The next turn always comes at midnight, 30 turns in 30 days. You give everybody a personal link.` : T`The turn runs as soon as everybody is ready. The first turn lasts twice as long. Empty seats are played by the computer.`;
  };
  hours.addEventListener('change', pace); pace();
}
export const inviteLink = (code: string) => `${location.origin}/#join-${code}`;
let shown = '';
async function lobby(id: string, again = false): Promise<void> {
  redrawOnline = () => void lobby(id).catch(() => {});
  const i = await api<GameInfo>('get', { game: id });
  if (i.game.status !== 'lobby') { stopPolling(); shown = ''; return open(id); }
  if (i.game.start) return planned(i, again);
  const key = JSON.stringify([i.seats, i.game]);
  if (!again || key !== shown) {
    shown = key;
    const seat = (s: SeatInfo) => s.human ? `<div class="row seat"><span>${esc(s.name)}${s.seat === i.me ? ` ${T`(you)`}` : ''}</span>${i.game.host && s.seat !== i.me ? `<button data-net="kick:${id}:${s.seat}">${T`Remove`}</button>` : ''}</div>` : `<div class="row seat"><span class="soft">${T`Free (computer)`}</span><button data-net="sit:${id}:${s.seat}">${T`Sit here`}</button></div>`;
    const teams = i.game.teams ? Array.from({ length: i.seats.length / i.game.size }, (_, t) => `<div class="team"><h3>${T`Team ${t + 1}`}</h3>${i.seats.slice(t * i.game.size, (t + 1) * i.game.size).map(seat).join('')}</div>`).join('') : `<div class="team">${i.seats.map(seat).join('')}</div>`;
    page(`<h1>${esc(i.game.name)}</h1><form><h3>${T`Invite your family`}</h3><p>${T`Send them this link:`}</p><input id="link" readonly value="${esc(inviteLink(i.game.code))}" aria-label="${T`Invite link`}"><button type="button" data-net="copy">${T`Copy link`}</button><p class="soft">${T`Or tell them the code ${esc(i.game.code)}.`}</p></form>
    <form>${teams}<p class="soft">${i.game.hours > 1 ? T`Each turn lasts up to ${i.game.hours} hours.` : T`Each turn lasts up to 1 hour.`}</p>${problem()}${i.game.host ? `<button type="button" class="hot" data-net="start:${id}">${T`Start the game`}</button>` : `<p>${T`Waiting for the host to start.`}</p>`}</form>
    <div class="row"><button data-net="list">${T`Back to my games`}</button><button data-net="leave:${id}">${T`Leave game`}</button></div>`);
  }
  stopPolling(); timer = window.setTimeout(() => { if (document.querySelector('#link')) lobby(id, true).catch(() => {}); }, 4000);
}

/** The text that goes to one person, with a link that only fits their seat. */
function inviteText(i: GameInfo, s: SeatInfo): string {
  const first = s.seat - s.seat % i.game.size, mates = i.game.teams ? i.seats.slice(first, first + i.game.size).filter(x => x !== s && x.name).map(x => x.name) : [];
  return `${T`Hi ${s.name}! You are part of "${i.game.name}", our own space game. It starts on ${day(i.game.start)}, with one short turn every day.`}${mates.length ? ` ${T`You play together with ${mates.join(T` and `)}.`}` : ''} ${T`This is your personal link, please do not pass it on:`} ${inviteLink(s.invite!)}`;
}
let current: GameInfo | null = null;
/** Waiting room of a game with a fixed first day. The host plans the seats, everybody else sees when it starts. */
function planned(i: GameInfo, again: boolean) {
  const g = i.game, typing = document.activeElement instanceof HTMLInputElement && !!document.activeElement.closest('[data-reserve]'), key = JSON.stringify([i.seats, g, Math.floor((g.start - Date.now()) / 3_600_000)]);
  current = i;
  if (!again || (key !== shown && !typing)) {
    shown = key;
    const field = (what: string, value: string, label: string, button: string) => `<form class="row reserve" data-reserve="${what}"><input name="name" aria-label="${label}" placeholder="${label}" maxlength="${what[0] === 't' ? 24 : 20}" value="${esc(value)}" required><button>${button}</button></form>`;
    const seat = (s: SeatInfo) => s.human ? `<div class="row seat"><span>${esc(s.name)}${s.seat === i.me ? ` ${T`(you)`}` : ''}<small class="soft"> ✓ ${T`is in`}</small></span>${g.host && s.seat !== i.me ? `<button data-net="kick:${g.id}:${s.seat}">${T`Remove`}</button>` : ''}</div>`
      : s.name ? `<div class="row seat"><span>${esc(s.name)}<small class="soft"> ${T`has not opened the link yet`}</small></span>${s.invite ? `<div class="row"><button class="hot" data-net="share:${s.seat}">${T`Send link`}</button><button data-net="kick:${g.id}:${s.seat}" aria-label="${T`Remove`}">✕</button></div>` : ''}</div>`
      : g.host ? `<div class="seat">${field(`s:${s.seat}`, '', T`Who plays here?`, T`Save`)}<button class="plain" data-net="sit:${g.id}:${s.seat}">${T`I want to sit here`}</button></div>` : `<div class="row seat"><span class="soft">${T`Free (computer)`}</span></div>`;
    const teams = g.teams ? Array.from({ length: i.seats.length / g.size }, (_, t) => `<div class="team">${g.host ? field(`t:${t}`, g.labels[t] || '', T`Name of team ${t + 1}`, T`Save`) : `<h3>${esc(g.labels[t] || T`Team ${t + 1}`)}</h3>`}${i.seats.slice(t * g.size, (t + 1) * g.size).map(seat).join('')}</div>`).join('') : `<div class="team">${i.seats.map(seat).join('')}</div>`;
    page(`<h1>${esc(g.name)}</h1><section class="card"><h3>${T`The game starts on ${day(g.start)} at 0:00`}</h3><p class="note">${T`Starts in ${until(g.start - i.now)}`}</p><p>${T`Every day has one turn, from 0:00 to 23:59. You get a mail at 8:00, and a reminder 3 hours and 1 hour before the end if you are not done.`}</p>${bellHtml(i.bell)}</section>
    <section class="card">${g.host ? `<p>${T`Enter who plays where. Then send everybody their own link. It only fits this one seat.`}</p>` : ''}${teams}${problem()}${g.host ? `<p class="soft">${T`Whoever has not joined by the start is played by the computer. The link still works later.`}</p>` : ''}</section>
    <section class="card"><h3>${T`Until then`}</h3><p>${T`Learn the game in a small practice round. It does not count.`}</p><button class="hot" data-a="learn">${T`Tutorial (5 minutes)`}</button></section>
    <div class="row"><button data-net="list">${T`Back to my games`}</button><button data-net="leave:${g.id}">${T`Leave game`}</button></div>`);
  }
  stopPolling(); timer = window.setTimeout(() => { if (document.querySelector('.card')) lobby(g.id, true).catch(() => {}); }, 10_000);
}
document.addEventListener('submit', async e => {
  const f = (e.target as HTMLElement).closest<HTMLFormElement>('[data-reserve]'); if (!f || !current) return;
  e.preventDefault();
  const [what, n] = f.dataset.reserve!.split(':'), id = current.game.id;
  try { await api('reserve', { game: id, [what === 't' ? 'team' : 'seat']: Number(n), name: String(new FormData(f).get('name') ?? '') }); await lobby(id); }
  catch (x) { document.querySelector('#err')!.textContent = (x as Error).message; }
});

/* ---------- notifications in the browser ---------- */
const canRing = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iphone = /iPhone|iPad/.test(navigator.userAgent);
let ringing = false;
if (ONLINE) document.head.insertAdjacentHTML('beforeend', '<link rel="manifest" href="/manifest.webmanifest">');
if (ONLINE && 'serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then(async r => { ringing = !!await r?.pushManager?.getSubscription() && Notification.permission === 'granted'; }).catch(() => {});
export function bellHtml(key?: string): string {
  if (!key) return '';
  if (!canRing()) return iphone ? `<p class="soft">${T`For a notification at midnight on the iPhone: tap Share, then Add to Home Screen, and open the game from there.`}</p>` : '';
  if (ringing) return `<p class="soft">${T`Notifications are on for this device.`}</p>`;
  if (Notification.permission === 'denied') return `<p class="soft">${T`Notifications are blocked in the settings of this browser.`}</p>`;
  return `<button type="button" data-net="bell:${key}">${T`Notify me when a new turn starts`}</button>`;
}
async function ringBell(key: string) {
  if (await Notification.requestPermission() !== 'granted') throw new Error(T`Notifications are blocked in the settings of this browser.`);
  await navigator.serviceWorker.register('/sw.js');
  const reg = await navigator.serviceWorker.ready, raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const sub = await reg.pushManager.getSubscription() ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
  await api('push', { endpoint: sub.endpoint, on: true });
  ringing = true;
}

/** Buttons marked data-net. */
document.addEventListener('click', async e => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-net]'); if (!b || b.disabled) return;
  const [cmd, id, seat] = b.dataset.net!.split(':');
  const fail = (x: unknown) => { const p = document.querySelector('#err'); if (p) p.textContent = (x as Error).message; else alert((x as Error).message); };
  try {
    if (cmd === 'login' || cmd === 'signup' || cmd === 'forgot') { screen = cmd; return account(); }
    if (cmd === 'code') {
      const input = document.querySelector<HTMLInputElement>('#email')!; if (!input.reportValidity()) return;
      email = input.value.trim(); await api('sendcode', { email }); screen = 'code'; purpose = 'login'; return account();
    }
    if (cmd === 'copy') { const l = document.querySelector<HTMLInputElement>('#link')!; try { await navigator.clipboard.writeText(l.value); b.textContent = T`Copied`; } catch { l.select(); } return; }
    if (cmd === 'share') {
      const text = inviteText(current!, current!.seats.find(x => x.seat === Number(id))!);
      if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text }); } catch { /* closed again */ } return; }
      try { await navigator.clipboard.writeText(text); b.textContent = T`Copied`; } catch { prompt(T`Copy this text:`, text); } return;
    }
    if (cmd === 'bell') { b.disabled = true; await ringBell(id); const p = document.createElement('p'); p.className = 'soft'; p.textContent = T`Notifications are on for this device.`; b.replaceWith(p); return; }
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
