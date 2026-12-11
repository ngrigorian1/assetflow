import { companiesToAsk, replacementQuestion, verdict, verdictText } from './replace';

test.each([
  [99_900, 'keep'],
  [100_000, 'close'],
  [119_900, 'close'],
  [120_000, 'replace'],
] as const)('verdict(%i) is %s', (spent, expected) => {
  expect(verdict(spent)).toBe(expected);
});

const freezer = {
  priceCents: 130_000,
  replacementCents: 240_000,
  noun: 'freezer',
  bookedCents: null,
};

test('the freezer starts close', () => {
  expect(verdictText({ ...freezer, spentCents: 114_000 })).toEqual({
    kicker: 'Getting close to half the price of a new one',
    title: 'One more big repair tips it',
    line: 'You have spent $1,140. A new one is about $2,400, so $1,200 is the line.',
  });
});

test('a booked repair adds where it would leave you, only while close', () => {
  expect(verdictText({ ...freezer, spentCents: 114_000, bookedCents: 18_000 }).line).toBe(
    'You have spent $1,140. A new one is about $2,400, so $1,200 is the line. If this repair lands near $180, you will be at $1,320.',
  );
  expect(verdictText({ ...freezer, spentCents: 135_500, bookedCents: 18_000 }).line).not.toMatch(
    /If this repair/,
  );
});

test('after the demo invoice it is time to replace', () => {
  // $1,140, the $180 estimate, and $35 on top of it.
  expect(verdictText({ ...freezer, spentCents: 114_000 + 18_000 + 3_500 })).toEqual({
    kicker: 'Repairs are past half the price of a new one',
    title: 'Plan to replace this freezer',
    line: 'You have spent $1,355 on a machine bought for $1,300. A new one is about $2,400. Past half that price, replacing usually costs less over time.',
  });
});

test('well under half, keep it', () => {
  expect(verdictText({ ...freezer, spentCents: 14_000 }).title).toBe('Keep repairing for now');
});

test('the question names the machine', () => {
  expect(replacementQuestion('Walk-in freezer', 'WF-2200')).toBe(
    'Price to supply and install a new walk-in freezer, same size as the WF-2200',
  );
});

test('each company is asked once', () => {
  const arctic = { id: 'a' };
  expect(companiesToAsk([{ company: arctic }, { company: null }, { company: arctic }])).toEqual([
    arctic,
  ]);
});
