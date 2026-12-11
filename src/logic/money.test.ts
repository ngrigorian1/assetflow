import { formatMoney } from './money';

it('formats money the way the screens show it', () => {
  expect(formatMoney(114000)).toBe('$1,140');
  expect(formatMoney(41500)).toBe('$415');
  expect(formatMoney(0)).toBe('$0');
  expect(formatMoney(52950)).toBe('$529.50');
  expect(formatMoney(240000000)).toBe('$2,400,000');
});
