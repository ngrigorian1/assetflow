import { machineKindSchema, type Symptom, tryItemsSchema } from '@/integrations/types';

import {
  canSendReport,
  completedBy,
  machineSpec,
  pastRepairs,
  stepsCount,
  stepsLabel,
  SYMPTOM_CHIPS,
  symptomText,
  thingsToTry,
} from './report';

const SYMPTOMS: Symptom[] = [0, 1, 2, 3, 4, 5];

it('offers the six symptoms in order', () => {
  expect(SYMPTOM_CHIPS).toEqual([
    'Running warm',
    "Won't turn on",
    'Leaking',
    'Odd noise',
    'Error on display',
    'Other',
  ]);
});

it('has 4 things to try for every kind of machine and symptom', () => {
  for (const kind of machineKindSchema.options) {
    for (const symptom of SYMPTOMS) {
      expect(tryItemsSchema.safeParse(thingsToTry(kind, symptom)).success).toBe(true);
    }
  }
});

it('starts with the machine item, then the three for the symptom', () => {
  expect(thingsToTry('cold', 0).map((i) => i.title)).toEqual([
    'Shut the door all the way',
    'Move anything blocking the vents',
    'Wipe the dust off the air vents',
    'Keep the door shut for 30 minutes',
  ]);
  expect(thingsToTry('other', 2)[0]!.title).toBe('Push the plug in firmly and switch it on');
});

it('says who completed how many steps', () => {
  expect(stepsLabel(['Maria S.'], 2)).toEqual({ label: 'Completed by Maria S.', value: '2 steps' });
  expect(stepsLabel([], 1)).toEqual({ label: 'Completed by you', value: '1 step' });
  expect(completedBy(null)).toBe('Completed by you');
  expect(stepsCount(0)).toBe('None');
});

it('needs words for "Something else" and nothing for the rest', () => {
  expect(canSendReport(5, '')).toBe(false);
  expect(canSendReport(5, '   ')).toBe(false);
  expect(canSendReport(5, 'Door handle is loose')).toBe(true);
  expect(canSendReport(0, '')).toBe(true);
});

it('writes "Other" as "Something else", or shows what was typed', () => {
  expect(symptomText(0, null)).toBe('Running warm');
  expect(symptomText(5, null)).toBe('Something else');
  expect(symptomText(5, 'Door handle is loose')).toBe('Door handle is loose');
  expect(symptomText(5, 'The handle on the door came right off')).toBe(
    'The handle on the door cam…',
  );
});

it('describes the machine for the repair company', () => {
  expect(machineSpec('WF-2200', '40918-C')).toBe('WF-2200 · Serial 40918-C');
  expect(machineSpec(null, null)).toBe('On file');
  expect(pastRepairs(3)).toBe('3, with parts and invoices');
  expect(pastRepairs(0)).toBe('None yet');
});

it('has ice-making fixes for an ice machine, each said in the past tense for the company', () => {
  const list = thingsToTry('ice', 5);
  expect(list.map((i) => i.title)).toContain('Clear any ice piled against the bin sensor');
  expect(list.every((i) => i.tried)).toBe(true);
});
