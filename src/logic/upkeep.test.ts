import { FREQUENCIES } from '@/integrations/types';

import { nextDue, splitUpkeep, technicianNote, upkeepSubtitle } from './upkeep';

it('separates manager jobs from technician jobs', () => {
  const jobs = [
    { title: 'Clean the attachment hub', needsTechnician: false },
    { title: 'Check the gear grease', needsTechnician: true },
  ];
  const { manager, technician } = splitUpkeep(jobs);
  expect(manager.map((j) => j.title)).toEqual(['Clean the attachment hub']);
  expect(technician.map((j) => j.title)).toEqual(['Check the gear grease']);
});

it('counts technician jobs in the amber note', () => {
  expect(technicianNote(0)).toBeNull();
  expect(technicianNote(1)).toBe('1 job needs a technician. See Schedule.');
  expect(technicianNote(2)).toBe('2 jobs need a technician. See Schedule.');
});

it('words the upkeep line for each case', () => {
  const base = { on: true, managerCount: 1, technicianCount: 1, managerName: 'Maria S.' };
  expect(upkeepSubtitle(base)).toBe('1 job from the manual, assigned to Maria S.');
  expect(upkeepSubtitle({ ...base, managerCount: 2 })).toBe(
    '2 jobs from the manual, assigned to Maria S.',
  );
  expect(upkeepSubtitle({ ...base, managerName: null })).toBe('1 job from the manual');
  expect(upkeepSubtitle({ ...base, managerCount: 0 })).toBe('Nothing your team can do on its own.');
  expect(upkeepSubtitle({ ...base, managerCount: 0, technicianCount: 0 })).toBe('No jobs found.');
  expect(upkeepSubtitle({ ...base, on: false })).toBe(
    'Off. Add jobs later from the equipment page.',
  );
});

it('offers the six frequencies from the spec', () => {
  expect(FREQUENCIES).toEqual([
    'Weekly',
    'Every 2 weeks',
    'Monthly',
    'Every 3 months',
    'Every 6 months',
    'Yearly',
  ]);
});

it.each([
  ['Weekly', '2026-12-17'],
  ['Every 2 weeks', '2026-12-24'],
  ['Monthly', '2027-01-09'],
  ['Every 3 months', '2027-03-10'],
  ['Every 6 months', '2027-06-10'],
  ['Yearly', '2027-12-10'],
] as const)('%s, added on the demo day, is first due %s', (frequency, due) => {
  expect(nextDue('2026-12-10', frequency)).toBe(due);
});

it('keeps month ends inside the month', () => {
  expect(nextDue('2026-11-30', 'Every 3 months')).toBe('2027-02-28');
});
