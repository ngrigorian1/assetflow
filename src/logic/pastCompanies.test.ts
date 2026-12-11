import { pastCompanies, type PastRecord } from './pastCompanies';

const company = (name: string, jobs: [string, string][]): PastRecord => ({
  id: name,
  name,
  email: `${name}@example.com`,
  phone: null,
  jobs: jobs.map(([date, machine]) => ({ date, machine })),
  review: null,
});

const demo = [
  company('Arctic', [
    ['2026-06-12', 'Walk-in freezer'],
    ['2026-10-03', 'Walk-in freezer'],
  ]),
  company('Brightline', [['2026-03-18', 'Prep refrigerator']]),
  company('Coolpoint', [
    ['2026-02-20', 'Walk-in freezer'],
    ['2026-11-05', 'Ice machine'],
  ]),
  company('ProChill', []),
];

test('the most recent job comes first, and companies with no job are left out', () => {
  expect(pastCompanies(demo).map((c) => c.name)).toEqual(['Coolpoint', 'Arctic', 'Brightline']);
});

test('each row counts jobs and lists the machines once', () => {
  const [coolpoint, arctic, brightline] = pastCompanies(demo);
  expect(coolpoint!.line).toBe('2 jobs · last Nov 5, 2026');
  expect(coolpoint!.workedOn).toBe('Ice machine, walk-in freezer');
  expect(arctic!.workedOn).toBe('Walk-in freezer');
  expect(brightline!.line).toBe('1 job · last Mar 18, 2026');
});
