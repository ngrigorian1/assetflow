import { readFileSync } from 'fs';
import { join } from 'path';

import { colors } from './tokens';

it('exports every color in DESIGN_TOKENS.md with the same value', () => {
  const doc = readFileSync(join(__dirname, '../../DESIGN_TOKENS.md'), 'utf8');
  const rows = [...doc.matchAll(/^\| `(\w+)` \| (#[0-9A-F]{6})/gm)];
  expect(rows.length).toBeGreaterThan(20);
  for (const [, name, hex] of rows) {
    expect([name, colors[name as keyof typeof colors]]).toEqual([name, hex]);
  }
});

it('keeps the same color names', () => {
  expect(Object.keys(colors)).toMatchSnapshot();
});
