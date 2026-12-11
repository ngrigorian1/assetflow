import {
  briefSchema,
  coverageItemsSchema,
  equipmentReadsSchema,
  foundCompaniesSchema,
  invoiceReadSchema,
  quoteReadSchema,
  tryItemsSchema,
  upkeepJobsSchema,
} from '@/integrations/types';

import { handleRead, MODEL } from '../../supabase/functions/read-photo/handler';

const photo = { data: 'aGVsbG8=', mimeType: 'image/jpeg' };

/** A model that always answers with this. */
const model = (answer: unknown, allowed = true) => ({
  claim: jest.fn(async () => allowed),
  ask: jest.fn(async (_request: Record<string, unknown>) => ({
    output: [{ content: [{ type: 'output_text', text: JSON.stringify(answer) }] }],
  })),
});

const blank = {
  name: null,
  model: null,
  serial: null,
  type: null,
  purchasedOn: null,
  store: null,
  priceCents: null,
  warrantyYears: null,
  confidence: {},
};

const tries = [1, 2, 3, 4, 5].map((n) => ({
  title: `Try ${n}`,
  sub: 'Why',
  tried: `Tried ${n}`,
}));

const requests = {
  equipment: { task: 'equipment', files: [photo] },
  upkeep: { task: 'upkeep', equipment: { name: 'Mixer' } },
  thingsToTry: { task: 'thingsToTry', machineName: 'Mixer', symptom: 1 },
  invoice: { task: 'invoice', file: photo },
  reply: { task: 'reply', emailText: '$180, tomorrow.', context: { machineName: 'Freezer' } },
};

it('only ever asks gpt-6-luna, whatever the app sends', async () => {
  expect(MODEL).toBe('gpt-6-luna');
  const fake = model({ items: tries });
  await handleRead({ ...requests.thingsToTry, model: 'something-else' }, fake);
  expect(fake.ask.mock.calls[0]![0]).toMatchObject({ model: 'gpt-6-luna', store: false });
});

it('returns equipment in the shape the app expects, dropping bad values', async () => {
  const result = await handleRead(
    requests.equipment,
    model({ machines: [{ ...blank, name: 'Mixer', purchasedOn: 'last spring', priceCents: -5 }] }),
  );
  const [read] = equipmentReadsSchema.parse(result.body);
  expect(read).toMatchObject({ name: 'Mixer', purchasedOn: null, priceCents: null });
});

it('may search the web to work out a model that is not printed in the photos', async () => {
  const fake = model({
    machines: [
      { ...blank, name: 'Manitowoc Indigo NXT ice machine', model: 'Likely Indigo NXT series' },
    ],
  });
  const result = await handleRead(requests.equipment, fake);
  expect(fake.ask.mock.calls[0]![0].tools).toEqual([{ type: 'web_search' }]);
  expect(JSON.stringify(fake.ask.mock.calls[0]![0])).toContain('Likely');
  expect(equipmentReadsSchema.parse(result.body)[0]).toMatchObject({ serial: null });
});

it('keeps at most 3 upkeep jobs', async () => {
  const job = {
    title: 'Clean it',
    frequency: 'Monthly',
    needsTechnician: false,
    reason: 'Dust.',
    source: 'general',
    covered: false,
  };
  const result = await handleRead(requests.upkeep, model({ jobs: [job, job, job, job, job] }));
  expect(upkeepJobsSchema.parse(result.body)).toHaveLength(3);
});

it('gives exactly 4 things to try, and fails with fewer', async () => {
  const result = await handleRead(requests.thingsToTry, model({ items: tries }));
  expect(tryItemsSchema.parse(result.body)).toHaveLength(4);
  await expect(
    handleRead(requests.thingsToTry, model({ items: tries.slice(0, 2) })),
  ).rejects.toThrow();
});

it('reads an invoice', async () => {
  const result = await handleRead(
    requests.invoice,
    model({
      company: 'Brightline',
      invoiceNumber: '2231',
      date: '2026-12-10',
      totalCents: 21500,
      lines: [{ label: 'Labor', amountCents: 15000, kind: 'labor' }],
      issue: 'Heater strip',
      warrantyNote: null,
      serial: null,
      confidence: { company: 0.9 },
    }),
  );
  expect(invoiceReadSchema.parse(result.body).totalCents).toBe(21500);
});

it('a reply with no price needs a person to read it', async () => {
  const result = await handleRead(
    requests.reply,
    model({
      priceCents: null,
      feeText: null,
      earliestVisit: 'Saturday',
      partsIncluded: 'unknown',
      terms: null,
      needsHumanReading: false,
    }),
  );
  expect(quoteReadSchema.parse(result.body).needsHumanReading).toBe(true);
});

it.each([
  ['an unknown task', { task: 'toString' }],
  ['no files', { task: 'equipment', files: [] }],
  ['too many files', { task: 'equipment', files: Array(5).fill(photo) }],
  ['a file we cannot read', { task: 'invoice', file: { data: 'x', mimeType: 'text/html' } }],
  ['an empty email', { task: 'reply', emailText: ' ' }],
])('refuses %s without spending anything', async (_name, input) => {
  const fake = model({});
  expect((await handleRead(input, fake)).status).toBe(400);
  expect(fake.claim).not.toHaveBeenCalled();
  expect(fake.ask).not.toHaveBeenCalled();
});

it('stops at the hourly limit', async () => {
  const fake = model({}, false);
  expect((await handleRead(requests.reply, fake)).status).toBe(429);
  expect(fake.ask).not.toHaveBeenCalled();
});

it('finds companies, dropping any without a real new email', async () => {
  const company = (email: string) => ({
    name: 'Fixers',
    email,
    phone: null,
    rating: 4.5,
    distanceMiles: 3,
    source: 'https://fixers.test',
  });
  const fake = model({
    companies: [company('not an email'), company('Old@fixers.com'), company('new@fixers.com')],
  });
  const report = jest.fn(async () => ({ facts: { reported: 'Leaking' } }));
  const result = await handleRead(
    {
      task: 'nearby',
      address: '1 Main St, Burbank',
      machineKind: 'ice',
      radiusMiles: 15,
      excludeEmails: ['old@fixers.com'],
      reportId: 'f3000000-0000-4000-8000-000000000001',
    },
    { ...fake, report },
  );
  expect(foundCompaniesSchema.parse(result.body).map((c) => c.email)).toEqual(['new@fixers.com']);
  // It may search the web, and is told what was reported.
  expect(fake.ask.mock.calls[0]![0].tools).toEqual([{ type: 'web_search' }]);
  expect(JSON.stringify(fake.ask.mock.calls[0]![0])).toContain('Leaking');
});

it('writes a service brief the screen can show', async () => {
  const result = await handleRead(
    { task: 'brief', request: { companyShortName: 'Coolpoint' }, history: [] },
    model({
      agreed: { visit: 'Tomorrow', estimate: '$260', parts: 'Extra', guarantee: '90 days' },
      typical: { lowCents: 40000, highCents: 20000, area: 'Burbank', note: 'An estimate.' },
      history: [],
      watchFor: [{ title: 'Visit fee', detail: 'Ask first.' }],
      questions: ['a?', 'b?', 'c?', 'd?', 'e?'],
    }),
  );
  const brief = briefSchema.parse(result.body);
  expect(brief.typical.lowCents).toBe(20000);
  expect(brief.questions).toHaveLength(4);
});

it('leaves out coverage it cannot describe', async () => {
  const result = await handleRead(
    { task: 'coverage', document: photo, equipment: { name: 'Mixer' } },
    model({
      items: [
        { title: 'Parts', covered: true, endsOn: null, detail: 'Per the receipt' },
        { title: 'Labor', covered: false, endsOn: null, detail: ' ' },
      ],
    }),
  );
  expect(coverageItemsSchema.parse(result.body)).toEqual([
    { title: 'Parts', covered: true, detail: 'Per the receipt' },
  ]);
});
