import { addDays, today } from './today';

it('uses the demo date when set', () => {
  expect(today('2026-12-10').toISOString()).toBe('2026-12-10T00:00:00.000Z');
});

it('otherwise uses the calendar date of the phone', () => {
  expect(today('', new Date(2027, 0, 5, 23, 30)).toISOString()).toBe('2027-01-05T00:00:00.000Z');
});

it('adds days', () => {
  expect(addDays(today('2026-12-10'), 22).toISOString().slice(0, 10)).toBe('2027-01-01');
});
