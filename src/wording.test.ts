// Troubleshooting steps are "Things to try" and "steps", never the old wording.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Written in two halves so this file does not match itself.
const BANNED = new RegExp(
  ['checks ' + 'tried', 'quick ' + 'checks', 'ASAP, ' + 'today'].join('|'),
  'i',
);

function sources(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

it('never uses the removed wording in app/ or src/', () => {
  const files = [...sources(join(__dirname, '../app')), ...sources(__dirname)];
  expect(files.length).toBeGreaterThan(20);
  expect(files.filter((file) => BANNED.test(readFileSync(file, 'utf8')))).toEqual([]);
});
