import { fixedWhen } from './fixed';
import { firstName, greeting } from './greeting';

test('the greeting follows the clock', () => {
  expect(greeting(0)).toBe('Good morning');
  expect(greeting(11)).toBe('Good morning');
  expect(greeting(12)).toBe('Good afternoon');
  expect(greeting(17)).toBe('Good afternoon');
  expect(greeting(18)).toBe('Good evening');
});

test('uses the first name only', () => {
  expect(firstName('Dana R.')).toBe('Dana');
});

test('says how long ago a repair was', () => {
  const now = new Date('2026-12-10T00:00:00Z');
  expect(fixedWhen('2026-12-10', now)).toBe('Today');
  expect(fixedWhen('2026-12-09', now)).toBe('Yesterday');
  expect(fixedWhen('2026-12-05', now)).toBe('Dec 5');
});
