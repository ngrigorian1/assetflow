import {
  compareLabel,
  jobSummary,
  lowestPrice,
  offersSubtitle,
  pricesLine,
  repairStage,
  shortFee,
  shortName,
  shortVisit,
  sortOffers,
  visitDate,
  type Offer,
} from './offers';

// Thursday.
const TODAY = new Date('2026-12-10T00:00:00Z');

const offer = (company: string, priceCents: number | null, visit: string | null): Offer => ({
  quoteId: company,
  providerId: company,
  company,
  priceCents,
  fee: null,
  visit,
  terms: null,
});

const cool = offer('Coolpoint', 23000, 'Sat, afternoon');
const bright = offer('Brightline', 18000, 'Tomorrow, morning');
const prochill = offer('ProChill', 21000, 'Today, 4 to 6 pm');
const unread = offer('Metro', null, null);
const names = (offers: Offer[]) => offers.map((o) => o.company);

test('sortOffers by lowest price', () => {
  expect(names(sortOffers([cool, unread, bright, prochill], 'lowest', TODAY))).toEqual([
    'Brightline',
    'ProChill',
    'Coolpoint',
    'Metro',
  ]);
});

test('sortOffers by soonest visit', () => {
  expect(names(sortOffers([cool, unread, bright, prochill], 'soonest', TODAY))).toEqual([
    'ProChill',
    'Brightline',
    'Coolpoint',
    'Metro',
  ]);
});

test('visitDate understands today, tomorrow, a weekday and a date', () => {
  const day = (text: string) => visitDate(text, TODAY)?.toISOString().slice(0, 10);
  expect(day('Today, 4 to 6 pm')).toBe('2026-12-10');
  expect(day('Tomorrow, morning')).toBe('2026-12-11');
  expect(day('Sat, afternoon')).toBe('2026-12-12');
  expect(day('Thursday')).toBe('2026-12-17');
  expect(day('2026-12-20T09:00:00Z')).toBe('2026-12-20');
  expect(day('Whenever suits you')).toBeUndefined();
});

test('lowestPrice ignores replies without a price', () => {
  expect(lowestPrice([])).toBeNull();
  expect(lowestPrice([unread])).toBeNull();
  expect(lowestPrice([cool, unread, bright])).toBe(18000);
});

test('the prices sentence for none, one and many', () => {
  expect(pricesLine([])).toBe('Waiting for replies');
  expect(pricesLine([cool])).toBe('1 price in. Lowest is $230.');
  expect(pricesLine([cool, bright, unread])).toBe('2 prices in. Lowest is $180.');
});

test('the Job summary line', () => {
  const base = { isAdmin: true, sent: 0, replied: 0, offers: [] };
  expect(jobSummary(base)).toBe('Nothing sent yet.');
  expect(jobSummary({ ...base, isAdmin: false })).toBe(
    'Your manager has been told. Companies will be emailed soon.',
  );
  expect(jobSummary({ ...base, sent: 3 })).toBe(
    'Emailed 3 companies. Watching your inbox for replies.',
  );
  expect(jobSummary({ ...base, sent: 3, replied: 2, offers: [cool, bright] })).toBe(
    '2 of 3 replied. Lowest is $180.',
  );
  // A logger has no prices to show.
  expect(jobSummary({ ...base, isAdmin: false, sent: 3, replied: 2 })).toBe('2 of 3 replied.');
});

test('button and header wording', () => {
  expect(compareLabel([])).toBe('Waiting for the first reply');
  expect(compareLabel([cool])).toBe('Compare 1 price');
  expect(compareLabel([cool, bright, unread])).toBe('Compare 2 prices');
  expect(offersSubtitle(1)).toBe('1 reply · sorted by lowest price');
  expect(offersSubtitle(2)).toBe('2 replies · sorted by lowest price');
});

test('short forms match the demo data', () => {
  expect(
    [
      'Arctic Service Co.',
      'Brightline Refrigeration',
      'Coolpoint Service',
      'ProChill Burbank',
      'Valley Cold Systems',
    ].map(shortName),
  ).toEqual(['Arctic', 'Brightline', 'Coolpoint', 'ProChill', 'Valley Cold']);
  expect(shortVisit('Sat, afternoon')).toBe('Sat afternoon');
  expect(shortFee('$230 flat, parts up to $100 included')).toBe('$230 flat');
  expect(shortFee('$30 visit fee + $150 first hour')).toBe('$30 visit + $150/hr');
  expect(shortFee('$60 call-out + $150 first hour')).toBe('$60 + $150/hr');
});

test('repair stage follows the request', () => {
  expect(
    [null, 'draft', 'sent', 'replied', 'approved', 'invoiced', 'fixed'].map(repairStage),
  ).toEqual([1, 1, 2, 2, 3, 3, 4]);
});

test('a short name never ends on a joining word', () => {
  expect(shortName('LA Refrigeration & Air Conditioning Co.')).toBe('LA');
  expect(shortName('GDM Refrigeration & A/C')).toBe('GDM');
  expect(shortName('Brightline Kitchen Repair')).toBe('Brightline');
});
