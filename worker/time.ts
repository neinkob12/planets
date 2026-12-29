// Days in games with one turn a day. They run from midnight to midnight in Germany, summer time included.
const ZONE = 'Europe/Berlin';
const clock = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
/** How far the clock on the wall is ahead of UTC. */
function offset(ms: number): number {
  const p = Object.fromEntries(clock.formatToParts(ms).map(x => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}
function wall(year: number, month: number, day: number, hour: number): number {
  const guess = Date.UTC(year, month, day, hour), near = guess - offset(guess);
  return guess - offset(near);
}
/** Midnight at the start of a date like 2027-01-01, or NaN. */
export function dayStart(date: string): number {
  const m = date.match(/^(\d{4})-(\d\d)-(\d\d)$/); return m ? wall(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0) : NaN;
}
/** The given hour on the day of `ms`, or some days later. */
export function sameDay(ms: number, hour: number, later = 0): number {
  const d = new Date(ms + offset(ms)); return wall(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + later, hour);
}
export const nextMidnight = (ms: number) => sameDay(ms, 0, 1);
