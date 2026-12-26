// The whole backend: accounts, games, turns and chat, in one Durable Object with its own SQLite database.
import { DurableObject } from 'cloudflare:workers';
import { GAME } from '../src/content/name.ts';
import { translate } from '../src/content/i18n.ts';
import type { Lang } from '../src/content/i18n.ts';
import { botOrders } from '../src/engine/ai.ts';
import { foresee } from '../src/engine/seer.ts';
import { allied, applyOrder, clone, newGame, resolveTurn, viewFor } from '../src/engine/engine.ts';
import type { GameState, Order } from '../src/engine/types.ts';
import { gameCode, hashPassword, randomBelow, same, sha, sixDigits, token } from './crypto.ts';
import type { Env } from './index.ts';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const HOURS = [1, 12, 24, 48];
const BOTS = ['Admiral Noodle', 'Baroness Volt', 'The Beige Empire', 'Captain Rhubarb', 'Grumpf & Sons', 'Doctor Pudding'];
class Oops extends Error { constructor(message: string, readonly status = 400) { super(message); } }

type User = { id: string; email: string; name: string; salt: string; hash: string; verified: number; lang: Lang };
type Game = { id: string; code: string; name: string; host: string; status: 'lobby' | 'active' | 'done'; teams: number; hours: number; turn: number; deadline: number; state: string | null };
type Seat = { game: string; seat: number; user: string | null; name: string; ready: number; orders: string | null; seen: number; reminded: number };
type Body = Record<string, unknown>;

export class Galaxy extends DurableObject<Env> {
  private sql = this.ctx.storage.sql;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec(`
      create table if not exists users(id text primary key, email text unique not null, name text not null, salt text not null, hash text not null, verified integer not null, created integer not null);
      create table if not exists sessions(token text primary key, user text not null, expires integer not null);
      create table if not exists codes(email text not null, kind text not null, code text not null, expires integer not null, tries integer not null default 0, primary key(email, kind));
      create table if not exists hits(key text not null, at integer not null);
      create index if not exists hits_key on hits(key, at);
      create table if not exists games(id text primary key, code text unique not null, name text not null, host text not null, status text not null, teams integer not null, hours integer not null, turn integer not null default 0, deadline integer not null default 0, state text, created integer not null);
      create table if not exists seats(game text not null, seat integer not null, user text, name text not null default '', ready integer not null default 0, orders text, seen integer not null default 0, reminded integer not null default 0, primary key(game, seat));
      create index if not exists seats_user on seats(user);
      create table if not exists messages(id integer primary key autoincrement, game text not null, seat integer not null, name text not null, body text not null, readers text, at integer not null);
      create index if not exists messages_game on messages(game, id);`);
    // Added later, so databases from before need the extra column.
    if (!this.all<{ name: string }>('pragma table_info(users)').some(c => c.name === 'lang')) this.sql.exec("alter table users add column lang text not null default 'en'");
  }
  private all<T>(q: string, ...args: SqlStorageValue[]) { return this.sql.exec(q, ...args).toArray() as unknown as T[]; }
  private one<T>(q: string, ...args: SqlStorageValue[]) { return this.all<T>(q, ...args)[0] as T | undefined; }

  async fetch(req: Request): Promise<Response> {
    try {
      const action = new URL(req.url).pathname.slice(5);
      const raw = await req.text();
      if (raw.length > 200_000) throw new Oops('Too big', 413);
      let body: Body;
      try { body = JSON.parse(raw || '{}'); } catch { throw new Oops('Bad request'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Oops('Bad request');
      return Response.json(await this.route(action, body, req.headers.get('authorization')?.slice(7) ?? '', req.headers.get('cf-connecting-ip') ?? 'local'), { headers: { 'cache-control': 'no-store' } });
    } catch (e) {
      if (e instanceof Oops) return Response.json({ error: e.message }, { status: e.status });
      console.error(e);
      return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
  }
  private async route(action: string, b: Body, bearer: string, ip: string): Promise<unknown> {
    switch (action) {
      case 'signup': return this.signup(b, ip);
      case 'login': return this.login(b, ip);
      case 'sendcode': return this.sendCode(b, ip);
      case 'usecode': return this.useCode(b, ip);
    }
    const me = await this.user(bearer);
    if ((b.lang === 'de' || b.lang === 'en') && b.lang !== me.lang) this.sql.exec('update users set lang=? where id=?', b.lang, me.id);
    switch (action) {
      case 'logout': this.sql.exec('delete from sessions where token=?', await sha(bearer)); return {};
      case 'me': return { name: me.name, email: me.email, games: this.myGames(me) };
      case 'create': return this.create(me, b);
      case 'join': return this.join(me, b);
      case 'sit': return this.sit(me, b);
      case 'start': return this.start(me, b);
      case 'leave': return this.leave(me, b);
      case 'get': return this.get(me, b);
      case 'orders': return this.orders(me, b);
      case 'seer': return this.seer(me, b);
      case 'say': return this.say(me, b);
    }
    throw new Oops('Unknown action', 404);
  }

  /* ---------- accounts ---------- */
  /** Counts a try and stops when there were too many in the time window. */
  private limit(key: string, max: number, window: number) {
    this.sql.exec('delete from hits where at < ?', Date.now() - DAY);
    if (this.one<{ n: number }>('select count(*) n from hits where key=? and at>?', key, Date.now() - window)!.n >= max) throw new Oops('Too many tries. Please wait a while.', 429);
    this.sql.exec('insert into hits values(?,?)', key, Date.now());
  }
  private text(v: unknown, what: string, max: number, min = 1) {
    const t = typeof v === 'string' ? v.trim() : '';
    if (t.length < min || t.length > max) throw new Oops(min > 1 ? `${what} needs ${min} to ${max} characters` : `Please enter ${what.toLowerCase()} (up to ${max} characters)`);
    return t;
  }
  private email(v: unknown) {
    const e = this.text(v, 'Your email', 200).toLowerCase();
    if (!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(e)) throw new Oops('This email address does not look right');
    return e;
  }
  private get mailReady() { return !!(this.env.RESEND_API_KEY && this.env.MAIL_FROM); }
  private async session(user: User) {
    const t = token();
    this.sql.exec('delete from sessions where expires<?', Date.now());
    this.sql.exec('insert into sessions values(?,?,?)', await sha(t), user.id, Date.now() + 90 * DAY);
    return { token: t, name: user.name };
  }
  private async user(bearer: string): Promise<User> {
    const u = bearer && this.one<User>('select u.* from sessions s join users u on u.id=s.user where s.token=? and s.expires>?', await sha(bearer), Date.now());
    if (!u) throw new Oops('Please log in', 401);
    return u;
  }
  private async signup(b: Body, ip: string) {
    const email = this.email(b.email), name = this.text(b.name, 'Your name', 20), password = this.text(b.password, 'The password', 200, 8);
    this.limit('signup:' + ip, 10, HOUR);
    if (this.one<{ n: number }>('select count(*) n from users')!.n >= 200) throw new Oops('No more accounts can be created');
    if (this.mailReady) this.limit('mail:' + email, 5, HOUR);
    const salt = token(16), hash = await hashPassword(password, salt), old = this.one<User>('select * from users where email=?', email);
    if (old?.verified) throw new Oops('This email already has an account. Please log in.');
    // Until sending email is set up, accounts work right away.
    const u: User = { id: old?.id ?? token(12), email, name, salt, hash, verified: this.mailReady ? 0 : 1, lang: b.lang === 'de' ? 'de' : 'en' };
    this.sql.exec('insert into users(id,email,name,salt,hash,verified,created,lang) values(?,?,?,?,?,?,?,?) on conflict(email) do update set name=excluded.name, salt=excluded.salt, hash=excluded.hash, verified=excluded.verified, lang=excluded.lang', u.id, email, name, salt, hash, u.verified, Date.now(), u.lang);
    if (u.verified) return this.session(u);
    await this.mailCode(email, 'signup');
    return { codeSent: true };
  }
  private async login(b: Body, ip: string) {
    const email = this.email(b.email), password = this.text(b.password, 'Your password', 200);
    this.limit(`login:${email}:${ip}`, 10, 15 * MIN); this.limit('login:' + ip, 40, 15 * MIN); this.limit('login:' + email, 30, 15 * MIN);
    const u = this.one<User>('select * from users where email=? and verified=1', email);
    // Hash in any case, so the answer takes equally long for unknown emails.
    const hash = await hashPassword(password, u?.salt ?? 'none');
    if (!u || !same(hash, u.hash)) throw new Oops('Email or password is wrong');
    return this.session(u);
  }
  private async mailCode(email: string, kind: 'signup' | 'login') {
    const code = sixDigits();
    this.sql.exec('insert or replace into codes values(?,?,?,?,0)', email, kind, await sha(email + code), Date.now() + 15 * MIN);
    const lang = this.one<User>('select lang from users where email=?', email)?.lang ?? 'en';
    await this.mail(lang, email, `${code} is your code`, `Your code for ${GAME} is ${code}\n\nIt works for 15 minutes. If you did not ask for it, you can ignore this email.`);
  }
  private async sendCode(b: Body, ip: string) {
    const email = this.email(b.email);
    if (!this.mailReady) throw new Oops('Sending email is not set up yet. Please log in with your password.');
    this.limit('code:' + ip, 20, HOUR); this.limit('mail:' + email, 5, HOUR);
    if (this.one('select 1 from users where email=? and verified=1', email)) await this.mailCode(email, 'login');
    return { codeSent: true }; // Same answer for unknown emails, so nobody can probe for accounts.
  }
  /** Finishes a signup, logs in without password, or sets a new password. */
  private async useCode(b: Body, ip: string) {
    const email = this.email(b.email), code = String(b.code ?? '').replace(/\s/g, ''), hash = await sha(email + code);
    const password = b.password ? this.text(b.password, 'The password', 200, 8) : null, salt = token(16), secret = password && await hashPassword(password, salt);
    this.limit('usecode:' + ip, 40, HOUR);
    const rows = this.all<{ kind: string; code: string }>('select kind, code from codes where email=? and expires>? and tries<5', email, Date.now()), hit = rows.find(r => same(r.code, hash));
    if (!hit) { this.sql.exec('update codes set tries=tries+1 where email=?', email); throw new Oops('This code is wrong or too old'); }
    this.sql.exec('delete from codes where email=?', email);
    this.sql.exec('update users set verified=1 where email=?', email);
    if (secret) {
      this.sql.exec('update users set salt=?, hash=? where email=?', salt, secret, email);
      this.sql.exec('delete from sessions where user=(select id from users where email=?)', email);
    }
    return this.session(this.one<User>('select * from users where email=?', email)!);
  }
  private async mail(lang: Lang, to: string, subject: string, text: string) {
    if (!this.mailReady) return;
    const r = await fetch(this.env.RESEND_URL ?? 'https://api.resend.com/emails', {
      method: 'POST', headers: { authorization: `Bearer ${this.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: this.env.MAIL_FROM, to, subject: translate(lang, subject), text: text.split('\n\n').map(p => translate(lang, p)).join('\n\n') }),
    });
    if (!r.ok) { console.error('mail failed', r.status, await r.text()); throw new Oops('The email could not be sent. Please try again later.', 502); }
  }

  /* ---------- lobby ---------- */
  private seats(game: string) { return this.all<Seat>('select * from seats where game=? order by seat', game); }
  /** Loads a game and the caller's seat. Strangers get the same answer as for a missing game. */
  private mine(me: User, b: Body): { g: Game; seat: Seat; seats: Seat[] } {
    const g = this.one<Game>('select * from games where id=?', String(b.game ?? '')), seats = g ? this.seats(g.id) : [], seat = seats.find(s => s.user === me.id);
    if (!g || !seat) throw new Oops('Game not found', 404);
    return { g, seat, seats };
  }
  private myGames(me: User) {
    return this.all<Game & { ready: number }>('select g.*, s.ready from games g join seats s on s.game=g.id where s.user=? order by g.created desc limit 30', me.id)
      .map(g => ({ id: g.id, name: g.name, status: g.status, turn: g.turn, deadline: g.deadline, ready: !!g.ready }));
  }
  private create(me: User, b: Body) {
    const n = Number(b.seats), hours = Number(b.hours), teams = b.teams === true, name = this.text(b.name, 'A name for the game', 40);
    if (![2, 3, 4, 5, 6].includes(n) || !HOURS.includes(hours) || (teams && ![4, 6].includes(n))) throw new Oops('These settings do not work');
    if (this.one<{ n: number }>("select count(*) n from games where host=? and status<>'done'", me.id)!.n >= 10) throw new Oops('You already have 10 open games');
    const id = token(10);
    this.sql.exec('insert into games values(?,?,?,?,?,?,?,0,0,null,?)', id, gameCode(), name, me.id, 'lobby', teams ? 1 : 0, hours, Date.now());
    for (let i = 0; i < n; i++) this.sql.exec('insert into seats(game,seat,user,name) values(?,?,?,?)', id, i, i ? null : me.id, i ? '' : me.name);
    return { game: id };
  }
  private join(me: User, b: Body) {
    this.limit('join:' + me.id, 30, HOUR);
    const g = this.one<Game>('select * from games where code=?', String(b.code ?? '').trim().toUpperCase());
    if (!g) throw new Oops('No game has this invite code');
    const seats = this.seats(g.id);
    if (seats.some(s => s.user === me.id)) return { game: g.id };
    if (g.status !== 'lobby') throw new Oops('This game has already started');
    const free = seats.find(s => !s.user); if (!free) throw new Oops('This game is full');
    this.sql.exec('update seats set user=?, name=? where game=? and seat=?', me.id, me.name, g.id, free.seat);
    return { game: g.id };
  }
  private sit(me: User, b: Body) {
    const { g, seat, seats } = this.mine(me, b), to = seats.find(s => s.seat === b.seat);
    if (g.status !== 'lobby' || !to || to.user) throw new Oops('This seat is taken');
    this.sql.exec("update seats set user=null, name='' where game=? and seat=?", g.id, seat.seat);
    this.sql.exec('update seats set user=?, name=? where game=? and seat=?', me.id, me.name, g.id, to.seat);
    return {};
  }
  /** Leaves, or (as host) removes someone. In a running game a computer takes over. */
  private leave(me: User, b: Body) {
    const { g, seat, seats } = this.mine(me, b), who = b.seat === undefined ? seat : seats.find(s => s.seat === b.seat);
    if (!who?.user) throw new Oops('Nobody sits there');
    if (who !== seat && g.host !== me.id) throw new Oops('Only the host can do that');
    if (g.status === 'lobby') {
      this.sql.exec("update seats set user=null, name='' where game=? and seat=?", g.id, who.seat);
      const next = this.seats(g.id).find(s => s.user);
      if (!next) { this.sql.exec('delete from seats where game=?', g.id); this.sql.exec('delete from games where id=?', g.id); }
      else if (who.user === g.host) this.sql.exec('update games set host=? where id=?', next.user, g.id);
    } else {
      this.sql.exec('update seats set user=null, orders=null where game=? and seat=?', g.id, who.seat);
      const next = this.seats(g.id).find(s => s.user);
      if (next && who.user === g.host) this.sql.exec('update games set host=? where id=?', next.user, g.id);
      // With no people left there is nobody to play for.
      if (!next) this.sql.exec("update games set status='done' where id=?", g.id); else this.advance(g.id);
    }
    return {};
  }
  private async start(me: User, b: Body) {
    const { g, seats } = this.mine(me, b);
    if (g.host !== me.id) throw new Oops('Only the host can start the game');
    if (g.status !== 'lobby') throw new Oops('The game is already running');
    const players = seats.map(s => ({ name: s.user ? s.name : BOTS[s.seat], isBot: !s.user }));
    for (const s of seats) if (!s.user) this.sql.exec('update seats set name=? where game=? and seat=?', BOTS[s.seat], g.id, s.seat);
    const state = newGame({ players, seed: randomBelow(2 ** 31), teams: !!g.teams });
    this.sql.exec("update games set status='active', turn=1, deadline=?, state=? where id=?", Date.now() + g.hours * HOUR, JSON.stringify(state), g.id);
    await this.plan();
    this.tellAll(g.id, `${g.name} has started`, 'The game has started and it is your turn.');
    return {};
  }

  /* ---------- playing ---------- */
  private get(me: User, b: Body) {
    const { g, seat, seats } = this.mine(me, b), now = Date.now();
    this.sql.exec('update seats set seen=? where game=? and seat=?', now, g.id, seat.seat);
    const chat = this.all<{ id: number; seat: number; name: string; body: string; readers: string | null; at: number }>('select * from (select * from messages where game=? and id>? order by id desc limit 200) order by id', g.id, Number(b.since) || 0)
      .filter(m => !m.readers || JSON.parse(m.readers).includes(seat.seat)).map(m => ({ id: m.id, seat: m.seat, name: m.name, body: m.body, secret: !!m.readers, at: m.at }));
    const fresh = g.state && b.turn !== g.turn;
    return {
      now, game: { id: g.id, code: g.code, name: g.name, status: g.status, teams: !!g.teams, hours: g.hours, turn: g.turn, deadline: g.deadline, host: g.host === me.id },
      seats: seats.map(s => ({ seat: s.seat, name: s.name, human: !!s.user, ready: !!s.ready })), me: seat.seat, chat,
      ...(this.env.HELPER_NAMES ? { helpers: JSON.parse(this.env.HELPER_NAMES) } : {}),
      ...(fresh ? { view: viewFor(JSON.parse(g.state!), seat.seat), orders: JSON.parse(seat.orders ?? '[]') } : {}),
    };
  }
  private paid(orders: string | null) { return (JSON.parse(orders ?? '[]') as Order[]).filter(o => o.t === 'seer'); }
  /** The plans of a rival, for a player who has already paid Big P for them. */
  private seer(me: User, b: Body) {
    const { g, seat, seats } = this.mine(me, b), rival = seats.find(s => s.seat === b.rival);
    if (g.status !== 'active' || b.turn !== g.turn) throw new Oops('This turn is already over', 409);
    if (!rival || !this.paid(seat.orders).some(o => o.rival === rival.seat)) throw new Oops('Big P wants to be paid first');
    const state = JSON.parse(g.state!) as GameState;
    return { vision: foresee(state, seat.seat, rival.seat, rival.user ? JSON.parse(rival.orders ?? '[]') : botOrders(viewFor(state, rival.seat), rival.seat)) };
  }
  private orders(me: User, b: Body) {
    const { g, seat } = this.mine(me, b);
    if (g.status !== 'active' || b.turn !== g.turn) throw new Oops('This turn is already over', 409);
    if (!Array.isArray(b.orders) || b.orders.length > 1000) throw new Oops('Bad orders');
    // Keep only orders that the rules accept.
    const accept = (list: Order[]) => { const trial = clone(JSON.parse(g.state!) as GameState); return list.filter(o => { try { return applyOrder(trial, seat.seat, o) === null; } catch { return false; } }); };
    // Who has asked Big P has to pay: these orders cannot be taken back.
    const paid = this.paid(seat.orders), asked = (list: Order[]) => paid.every(p => list.some(o => o.t === 'seer' && o.rival === p.rival));
    let good = accept(b.orders as Order[]);
    if (!asked(good)) good = accept([...paid, ...(b.orders as Order[]).filter(o => o?.t !== 'seer')]);
    this.sql.exec('update seats set orders=?, ready=? where game=? and seat=?', JSON.stringify(good), b.ready === true ? 1 : 0, g.id, seat.seat);
    if (b.ready === true) this.advance(g.id);
    return { turn: this.one<Game>('select turn from games where id=?', g.id)!.turn };
  }
  /** Runs the turn when every living person is ready, or when time is up. */
  private advance(id: string, timeUp = false) {
    for (;;) {
      const g = this.one<Game>('select * from games where id=?', id)!;
      if (g.status !== 'active') break;
      const state = JSON.parse(g.state!) as GameState, seats = this.seats(id), people = seats.filter(s => s.user && state.players[s.seat].alive);
      if (!timeUp && people.some(s => !s.ready)) break;
      timeUp = false;
      // Who sent nothing in time gets a turn from the computer, so nobody falls behind.
      const orders = seats.map(s => s.user && s.orders ? JSON.parse(s.orders) as Order[] : state.players[s.seat].alive ? botOrders(viewFor(state, s.seat), s.seat) : []);
      const next = resolveTurn(state, orders), done = !!next.winners;
      this.sql.exec('update games set state=?, turn=?, deadline=?, status=? where id=?', JSON.stringify(next), next.turn, done ? 0 : Date.now() + g.hours * HOUR, done ? 'done' : 'active', id);
      this.sql.exec('update seats set orders=null, ready=0, reminded=0 where game=?', id);
      this.ctx.waitUntil(this.plan());
      if (done) { this.tellAll(id, `${g.name} is over`, `${next.winners!.map(i => next.players[i].name).join(' and ')} won the galaxy.`); break; }
      if (people.length) { this.tellAll(id, `Your turn in ${g.name}`, `Turn ${next.turn} is ready.`, next); break; }
    }
  }
  private say(me: User, b: Body) {
    const { g, seat } = this.mine(me, b), body = this.text(b.body, 'A message', 500);
    this.limit('say:' + me.id, 60, 10 * MIN);
    let readers: string | null = null;
    if (b.secret === true) {
      const n = this.seats(g.id).length, state = g.state ? JSON.parse(g.state) as GameState : null;
      readers = JSON.stringify(Array.from({ length: n }, (_, i) => i).filter(i => state ? allied(state, seat.seat, i) : g.teams ? i >> 1 === seat.seat >> 1 : i === seat.seat));
    }
    this.sql.exec('insert into messages(game,seat,name,body,readers,at) values(?,?,?,?,?,?)', g.id, seat.seat, me.name, body, readers, Date.now());
    return {};
  }

  /* ---------- time ---------- */
  /** Mails everybody in the game who is not looking at it right now. */
  private tellAll(id: string, subject: string, text: string, state?: GameState) {
    if (!this.mailReady) return;
    const people = this.all<{ email: string; seat: number; lang: Lang }>('select u.email, u.lang, s.seat from seats s join users u on u.id=s.user where s.game=? and s.seen<?', id, Date.now() - 10 * MIN);
    for (const p of people) if (!state || state.players[p.seat].alive)
      this.ctx.waitUntil(this.mail(p.lang, p.email, subject, `${text}\n\nPlay here: ${this.env.SITE_URL}`).catch(() => {}));
  }
  /** Sets the alarm to the next deadline or reminder. */
  private async plan() {
    const now = Date.now(), times = this.all<Game>("select * from games where status='active'").flatMap(g => [g.deadline, ...(g.hours >= 12 && g.deadline - 3 * HOUR > now ? [g.deadline - 3 * HOUR] : [])]);
    if (times.length) await this.ctx.storage.setAlarm(Math.max(now + 1000, Math.min(...times))); else await this.ctx.storage.deleteAlarm();
  }
  async alarm() {
    const now = Date.now();
    for (const g of this.all<Game>("select * from games where status='active'")) {
      if (g.deadline <= now) this.advance(g.id, true);
      else if (g.hours >= 12 && g.deadline - 3 * HOUR <= now) {
        const late = this.all<{ email: string; seat: number; lang: Lang }>('select u.email, u.lang, s.seat from seats s join users u on u.id=s.user where s.game=? and s.ready=0 and s.reminded=0', g.id), state = JSON.parse(g.state!) as GameState;
        this.sql.exec('update seats set reminded=1 where game=?', g.id);
        for (const p of late) if (state.players[p.seat].alive) this.ctx.waitUntil(this.mail(p.lang, p.email, `3 hours left in ${g.name}`, `Turn ${g.turn} ends in about 3 hours. If you send no orders, the computer plays this turn for you.\n\nPlay here: ${this.env.SITE_URL}`).catch(() => {}));
      }
    }
    await this.plan();
  }
}
