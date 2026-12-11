import {
  companyCount,
  companyNameFromEmail,
  looksLikeEmail,
  nearbyLine,
  providerLine,
  rankSaved,
  ratingLine,
  savedLine,
  toLine,
  type Company,
} from './providers';

const company = (name: string, change: Partial<Company> = {}): Company => ({
  id: name,
  name,
  email: `${name.toLowerCase()}@example.com`,
  source: 'saved',
  isUsual: false,
  rating: null,
  distanceMiles: null,
  jobs: 0,
  review: null,
  ...change,
});

const arctic = company('Arctic', {
  isUsual: true,
  jobs: 2,
  review: { face: 3, note: 'Fast and honest. Told us the fan motor price before starting.' },
});
const bright = company('Brightline', { jobs: 1, review: { face: 4, note: null } });
const cool = company('Coolpoint', { jobs: 2, review: { face: 2, note: null } });
const added = company('Added');

it('ranks reviewed companies first, with a boost for the usual one', () => {
  expect(rankSaved([added, arctic, bright, cool]).map((c) => c.name)).toEqual([
    'Brightline',
    'Arctic',
    'Coolpoint',
    'Added',
  ]);
});

it('keeps the saved order on a tie', () => {
  expect(rankSaved([company('B'), company('A')]).map((c) => c.name)).toEqual(['B', 'A']);
});

it('describes each company', () => {
  expect(savedLine(arctic)).toBe('Your usual · 2 past jobs');
  expect(savedLine(bright)).toBe('Worked with you before');
  expect(savedLine(added)).toBe('Added by email');
  expect(nearbyLine(4.7, 3)).toBe('4.7 rating · 3 mi away');
  expect(providerLine(bright)).toBe('You rated: Great');
  expect(providerLine(added)).toBe('added@example.com');
});

it('shortens the review note to 38 characters', () => {
  expect(ratingLine(arctic.review)).toBe(
    'You rated: Good · Fast and honest. Told us the fan motor…',
  );
  expect(ratingLine(bright.review)).toBe('You rated: Great');
  expect(ratingLine(null)).toBeNull();
});

it('names a company added by email after its domain', () => {
  expect(companyNameFromEmail('service@metrorepair.example')).toBe('Metrorepair Repair');
  expect(looksLikeEmail(' service@company.com ')).toBe(true);
  expect(looksLikeEmail('service@company')).toBe(false);
});

it('says who gets the email', () => {
  expect(companyCount(1)).toBe('1 company');
  expect(companyCount(3)).toBe('3 companies');
  expect(toLine(['A', 'B'])).toBe('A and B');
  expect(toLine(['A', 'B', 'C', 'D'])).toBe('A, B and 2 more');
});
