import { expect, it } from 'vitest';
import { dayStart, nextMidnight, sameDay } from '../worker/time.ts';

const iso = (ms: number) => new Date(ms).toISOString();
it('days run from midnight to midnight in Germany, also when the clocks change', () => {
  const first = dayStart('2027-01-01');
  expect(iso(first)).toBe('2026-12-31T23:00:00.000Z');
  expect(iso(sameDay(first, 8))).toBe('2027-01-01T07:00:00.000Z');
  let t = first;
  for (let i = 0; i < 30; i++) t = nextMidnight(t + 1000);
  expect(iso(t)).toBe('2027-01-30T23:00:00.000Z');
  // Summer time starts on 28 March 2027 and ends on 31 October 2027.
  expect(nextMidnight(dayStart('2027-03-28')) - dayStart('2027-03-28')).toBe(23 * 3_600_000);
  expect(nextMidnight(dayStart('2027-10-31')) - dayStart('2027-10-31')).toBe(25 * 3_600_000);
  expect(iso(sameDay(dayStart('2027-03-28'), 8))).toBe('2027-03-28T06:00:00.000Z');
  expect(dayStart('nonsense')).toBeNaN();
});
