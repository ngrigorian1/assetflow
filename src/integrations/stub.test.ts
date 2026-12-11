import { pickIntegrations } from './index';
import { live } from './live';
import { stub } from './stub';
import {
  briefSchema,
  coverageItemsSchema,
  emailResultSchema,
  equipmentReadsSchema,
  foundCompaniesSchema,
  invoiceReadSchema,
  quoteReadSchema,
  tryItemsSchema,
  upkeepJobsSchema,
  type MachineKind,
  type ReadProgress,
  type Symptom,
} from './types';

jest.mock('@/data/supabase', () => ({ getSupabase: jest.fn() }));

/** Runs a stub call to the end without waiting for its real delays. */
async function run<T>(promise: Promise<T>): Promise<T> {
  await jest.runAllTimersAsync();
  return promise;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const context = { requestId: 'r1', machineName: 'Walk-in freezer' };

it('uses the stub unless live mode is asked for', () => {
  expect(pickIntegrations(undefined)).toBe(stub);
  expect(pickIntegrations('stub')).toBe(stub);
  expect(pickIntegrations('live')).toBe(live);
  // "ai" mode: real reading, pretend email.
  expect(pickIntegrations('ai').readInvoice).toBe(live.readInvoice);
  expect(pickIntegrations('ai').sendEmail).toBe(stub.sendEmail);
});

it('gives stub and live the same functions', () => {
  expect(Object.keys(live).sort()).toEqual(Object.keys(stub).sort());
});

it('reads the demo mixer in three stages', async () => {
  const progress: ReadProgress[] = [];
  const reads = await run(
    stub.readEquipmentPhotos([{ path: 'photo.jpg' }], (p) => progress.push(p)),
  );
  expect(equipmentReadsSchema.parse(reads)[0].serial).toBe('W31822094');
  expect(progress.map((p) => p.percent)).toEqual([10, 40, 75, 100]);
  expect(progress.map((p) => p.stage).slice(0, 3)).toEqual([
    'Finding the model',
    'Finding the serial number',
    'Finding the dates and price',
  ]);
});

it('refuses to read nothing', async () => {
  await expect(stub.readEquipmentPhotos([])).rejects.toThrow();
});

it('proposes one team job and one technician job', async () => {
  const [read] = await run(stub.readEquipmentPhotos([{ path: 'photo.jpg' }]));
  const jobs = upkeepJobsSchema.parse(await run(stub.proposeUpkeep(read)));
  expect(jobs.map((job) => job.needsTechnician)).toEqual([false, true]);
});

it('returns four things to try for every machine kind and symptom', async () => {
  const kinds: MachineKind[] = ['cold', 'ice', 'fryer', 'mixer', 'other'];
  const symptoms: Symptom[] = [0, 1, 2, 3, 4, 5];
  for (const kind of kinds) {
    for (const symptom of symptoms) {
      tryItemsSchema.parse(await run(stub.proposeThingsToTry(kind, symptom, 'Machine')));
    }
  }
});

it('reads both demo invoices, with lines that add up', async () => {
  const gasket = invoiceReadSchema.parse(await run(stub.readInvoice({ path: 'invoice.jpg' })));
  const ice = invoiceReadSchema.parse(await run(stub.readInvoice({ path: 'demo/ice.pdf' })));
  expect(gasket.totalCents).toBe(14000);
  expect(ice.totalCents).toBe(31000);
  for (const invoice of [gasket, ice]) {
    expect(invoice.lines.reduce((sum, line) => sum + line.amountCents, 0)).toBe(invoice.totalCents);
  }
});

it.each([
  ['$230 flat, with parts up to $100 included.', 23000, 'Sat, afternoon'],
  ['$30 visit fee plus $150 for the first hour.', 18000, 'Tomorrow, morning'],
  ['$60 call-out plus $150 for the first hour.', 21000, 'Today, 4 to 6 pm'],
])('reads the demo reply "%s"', async (text, price, visit) => {
  process.env.EXPO_PUBLIC_DEMO_TODAY = '2026-12-10';
  const quote = quoteReadSchema.parse(await run(stub.readEmailReply(text, context)));
  expect(quote).toMatchObject({ priceCents: price, earliestVisit: visit });
});

it('asks a person to read a reply with no price', async () => {
  const quote = await run(stub.readEmailReply('We will call you.', context));
  expect(quote).toMatchObject({ priceCents: null, needsHumanReading: true });
});

it('writes a service brief', async () => {
  const brief = await run(
    stub.generateServiceBrief(
      {
        companyShortName: 'Brightline',
        visitText: 'Tomorrow, morning',
        feeText: '$30 visit fee + $150 first hour',
        priceCents: 18000,
        terms: 'Parts extra. 90-day labor guarantee.',
      },
      [],
    ),
  );
  expect(briefSchema.parse(brief).agreed.estimate).toBe('$180 to start');
});

it('leaves out companies that are already saved', async () => {
  const found = foundCompaniesSchema.parse(
    await run(stub.findNearbyCompanies('addr', 'cold', 15, ['Hello@ProChillBurbank.example'])),
  );
  expect(found.map((c) => c.name)).toEqual(['Valley Cold Systems', 'Metro Restaurant Repair']);
});

it('reads the freezer coverage', async () => {
  const items = coverageItemsSchema.parse(
    await run(stub.readCoverage({ path: 'r.pdf' }, { name: 'Walk-in freezer', serial: null })),
  );
  expect(items.map((i) => i.covered)).toEqual([true, false, false]);
});

it('sends only once on a double tap', async () => {
  const email = {
    requestId: 'r1',
    to: 'service@arcticservice.example',
    subject: 'Quote request',
    body: 'Hello,',
    kind: 'quote_request' as const,
  };
  const first = emailResultSchema.parse(await run(stub.sendEmail(email)));
  const again = await run(stub.sendEmail(email));
  expect(again.messageId).toBe(first.messageId);
});
