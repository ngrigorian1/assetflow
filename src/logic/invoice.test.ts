import {
  addedLine,
  differenceLine,
  differenceQuestion,
  explainQuestion,
  flagInvoice,
  guaranteeEnds,
  lineDiff,
  overBy,
  overText,
  parseMoney,
  repairProblem,
} from './invoice';

const quote = [
  { label: 'Visit fee', cents: 3000 },
  { label: 'Labor', cents: 15000 },
  { label: 'Parts', cents: 6000 },
];
const invoice = [
  { label: 'Visit fee', cents: 3000 },
  { label: 'Labor', cents: 22000 },
  { label: 'Parts', cents: 6000 },
];

test('overBy is $70 for a $240 quote and a $310 invoice', () => {
  expect(overBy(24000, 31000)).toBe(7000);
  expect(overText(7000)).toBe('The invoice is $70 higher than the quote.');
});

test('an equal or lower invoice is not flagged', () => {
  expect(flagInvoice(24000, 24000)).toBe(false);
  expect(flagInvoice(24000, 20000)).toBe(false);
  expect(overBy(24000, 20000)).toBe(0);
  expect(flagInvoice(24000, 24001)).toBe(true);
});

test('the line diff gives Labor +$70 and the unchanged rows', () => {
  expect(lineDiff(quote, invoice)).toEqual([
    { label: 'Visit fee', quoteCents: 3000, invoiceCents: 3000, changed: false },
    { label: 'Labor', quoteCents: 15000, invoiceCents: 22000, changed: true },
    { label: 'Parts', quoteCents: 6000, invoiceCents: 6000, changed: false },
    { label: 'Total', quoteCents: 24000, invoiceCents: 31000, changed: true },
  ]);
});

test('the questions and the difference line use the exact wording', () => {
  const freezer = [{ label: 'Door heater strip (parts)', cents: 3500 }];
  expect(differenceLine(18000, 21500, freezer)).toBe(
    '$35 more than the $180 estimate. The extra is a door heater strip that was not in the quote.',
  );
  expect(differenceQuestion(3500, freezer)).toBe(
    'The invoice is $35 over the estimate. What is the door heater strip?',
  );
  expect(explainQuestion(quote, invoice, 7000)).toBe(
    'The quote said one hour of labor. Why does the invoice bill two?',
  );
  expect(explainQuestion(quote, quote, 500)).toBe(
    'The invoice is $5 over the quote. Can you explain the difference?',
  );
});

test('typed amounts', () => {
  expect(parseMoney('$1,250.50')).toBe(125050);
  expect(parseMoney('140')).toBe(14000);
  expect(parseMoney('about 40')).toBeNull();
  expect(parseMoney('')).toBeNull();
});

test('a typed invoice needs what was fixed and a cost', () => {
  expect(repairProblem({ issue: '  ', cost: '140' })).toBe('Say what was fixed.');
  expect(repairProblem({ issue: 'Gasket', cost: '' })).toBe('Enter the cost, like 140 or 140.50.');
  expect(repairProblem({ issue: 'Gasket', cost: '140' })).toBeNull();
});

test('the saved message and the guarantee end date', () => {
  expect(addedLine(14000, 114000)).toBe('$140 added. Repairs now total $1,140.');
  expect(guaranteeEnds('Parts extra. 90-day labor guarantee.', '2026-12-10')).toBe('2027-03-10');
  expect(guaranteeEnds('Parts extra.', '2026-12-10')).toBeNull();
});
