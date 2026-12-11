import { attachedLine, coverageQuestion } from './coverageQuestion';
import {
  coverageRow,
  documentsSummary,
  equipmentStatus,
  groupByCategory,
  partsTag,
  repairLine,
  repairOrReplaceChip,
  repairTotal,
  spendShare,
  warrantyStatus,
  type Repair,
  type StatusInput,
} from './equipment';

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const today = day('2026-12-10');

const repair = (over: Partial<Repair>): Repair => ({
  id: 'r',
  issue: 'Fix',
  repairedOn: '2026-01-01',
  totalCents: 0,
  partsCents: null,
  laborCents: null,
  partsWarrantyUntil: null,
  companyName: null,
  ...over,
});
const fanMotor = repair({
  id: 'fan',
  repairedOn: '2026-06-12',
  totalCents: 41500,
  partsCents: 11500,
  laborCents: 30000,
  partsWarrantyUntil: '2026-12-20',
  companyName: 'Arctic Service Co.',
});

it('adds up the seeded freezer repairs', () => {
  expect(repairTotal([{ totalCents: 14000 }, fanMotor, { totalCents: 58500 }])).toBe(114000);
});

it('counts down a warranty', () => {
  const item = { endsOn: '2026-12-20' };
  expect(warrantyStatus(item, today)).toBe('10 days left');
  expect(warrantyStatus(item, day('2026-12-19'))).toBe('1 day left');
  expect(warrantyStatus(item, day('2026-12-20'))).toBe('Ends today');
  expect(warrantyStatus(item, day('2026-12-21'))).toBe('Ended Dec 20, 2026');
});

it('shows cover as a check until it runs out, then a cross', () => {
  const item = {
    id: 'c',
    title: 'Replacement fan motor (parts)',
    covered: true,
    endsOn: '2026-12-20',
    detail: 'Covered until Dec 20, 2026',
  };
  expect(coverageRow(item, today)).toEqual({
    covered: true,
    sub: 'Covered until Dec 20, 2026 · 10 days left',
  });
  expect(coverageRow(item, day('2027-01-01'))).toEqual({
    covered: false,
    sub: 'Ended Dec 20, 2026',
  });
});

describe('the status line in the list matches the demo', () => {
  const base: StatusInput = {
    hasOpenRepair: false,
    upkeep: [],
    nextServiceOn: null,
    underContract: false,
    warrantyEndsOn: null,
  };
  it.each<[string, Partial<StatusInput>, string]>([
    ['freezer', { hasOpenRepair: true }, 'Repair open'],
    ['prep refrigerator', { warrantyEndsOn: '2027-08-15' }, 'Warranty to Aug 2027'],
    [
      'ice machine',
      { upkeep: [{ title: 'Replace ice machine filter', due: '2026-12-18' }], underContract: true },
      'Filter due Dec 18',
    ],
    ['fryer', { warrantyEndsOn: '2025-12-31' }, 'Warranty ended'],
    [
      'dish machine',
      {
        upkeep: [{ title: 'Dish machine descale', due: '2027-01-06' }],
        warrantyEndsOn: '2028-01-15',
      },
      'Warranty to Jan 2028',
    ],
    ['water heater', { nextServiceOn: '2027-01-06' }, 'Service due Jan 6'],
    ['mixer', { warrantyEndsOn: '2028-03-14' }, 'Warranty to Mar 2028'],
    ['exhaust fan', { underContract: true }, 'Under contract'],
    ['kitchen hood', {}, ''],
  ])('%s', (_name, input, expected) => {
    expect(equipmentStatus({ ...base, ...input }, today).text).toBe(expected);
  });

  it('is amber only for an open repair', () => {
    expect(equipmentStatus({ ...base, hasOpenRepair: true }, today).urgent).toBe(true);
    expect(equipmentStatus({ ...base, underContract: true }, today).urgent).toBe(false);
  });
});

it('groups by category in the fixed order and hides empty ones', () => {
  const groups = groupByCategory([
    { category: 'other' as const },
    { category: 'refrigeration_ice' as const },
  ]);
  expect(groups.map((g) => g.label)).toEqual(['Refrigeration and ice', 'Other']);
});

it('compares spending with the purchase price', () => {
  expect(spendShare(114000, 130000)).toEqual({
    percent: 88,
    text: '88% of the purchase price',
    over: false,
  });
  expect(spendShare(130000, 130000).over).toBe(true);
});

it('labels the repair or replace row', () => {
  expect(repairOrReplaceChip(99900)).toBe('Admin');
  expect(repairOrReplaceChip(114000)).toBe('Getting close');
  expect(repairOrReplaceChip(120000)).toBe('Replace soon');
});

it('writes a repair line and its parts tag', () => {
  expect(repairLine(fanMotor)).toBe('Jun 12, 2026 · Arctic Service Co. · Parts $115, labor $300');
  expect(partsTag(fanMotor, today)).toBe('Parts covered until Dec 20');
  expect(partsTag(fanMotor, day('2026-12-21'))).toBeNull();
});

it('summarizes the documents', () => {
  const kinds = ['invoice', 'invoice', 'invoice', 'receipt', 'manual'].map((kind) => ({ kind }));
  expect(documentsSummary(kinds)).toBe('Receipt, 3 invoices, manual');
  expect(documentsSummary([{ kind: 'invoice' }])).toBe('1 invoice');
  expect(documentsSummary([])).toBe('');
});

it('offers to ask the company only while the parts are covered', () => {
  const coverage = [
    {
      id: 'c',
      title: 'Replacement fan motor (parts)',
      covered: true,
      endsOn: '2026-12-20',
      detail: '',
    },
  ];
  expect(coverageQuestion(coverage, [fanMotor], today)).toMatchObject({
    link: 'Ask Arctic about the fan motor',
    question: 'Is the Jun 12 fan motor still covered?',
    company: 'Arctic Service Co.',
  });
  expect(coverageQuestion(coverage, [fanMotor], day('2026-12-21'))).toBeNull();
  expect(attachedLine('4471', '40918-C')).toBe('Invoice #4471 and serial 40918-C');
});
