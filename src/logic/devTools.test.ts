import { canUseDevTools } from './devTools';

it('shows dev tools only to the admin in demo mode', () => {
  expect(canUseDevTools('1', 'admin')).toBe(true);
  expect(canUseDevTools('1', 'logger')).toBe(false);
  expect(canUseDevTools('0', 'admin')).toBe(false);
  expect(canUseDevTools(undefined, 'admin')).toBe(false);
});
