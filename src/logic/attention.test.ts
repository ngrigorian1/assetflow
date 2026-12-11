import { needsYou, statusLine, type AttentionState } from './attention';
import { occurrences, type UpkeepTask } from './upkeep';

const today = new Date('2026-12-10T00:00:00Z');

const task = (id: string, title: string, firstDue: string, more: Partial<UpkeepTask> = {}) => ({
  id,
  title,
  frequency: 'Yearly' as const,
  needsTechnician: false,
  assigneeId: 'maria',
  assigneeName: 'Maria S.',
  firstDue,
  agreement: null,
  equipmentName: 'Walk-in freezer',
  locationName: 'Burbank',
  booked: [],
  finding: false,
  ...more,
});

// The parts of the demo data that Home looks at.
const tasks = [
  task('coils', 'Clean condenser coils', '2026-12-11'),
  task('gasket', 'Check the door gasket', '2026-12-08'),
  task('gas', 'Gas line safety check', '2026-12-13', {
    needsTechnician: true,
    assigneeId: null,
    equipmentName: 'Fryer',
    locationName: 'Glendale',
  }),
  task('filter', 'Replace ice machine filter', '2026-12-18', { assigneeId: 'james' }),
];

const seeded: AttentionState = {
  reports: [
    {
      id: 'r1',
      machineName: 'Walk-in freezer',
      locationName: 'Burbank',
      symptom: 0,
      detail: null,
      reportedBy: 'maria',
      request: null,
    },
  ],
  invoices: [{ id: 'i1', machine: { name: 'Ice machine' }, overByCents: 7000, attached: true }],
  reviews: [],
  upkeep: occurrences(tasks, [], today),
  today,
  showLocation: true,
};

const dana = { id: 'dana', role: 'admin' as const };
const maria = { id: 'maria', role: 'logger' as const };

test('the demo data gives four things, most urgent first', () => {
  const { rows, status } = needsYou(dana, seeded);
  expect(rows.map((r) => [r.title, r.status])).toEqual([
    ['Ice machine invoice is $70 over the quote', undefined],
    ['Walk-in freezer is running warm', undefined],
    ['Check the door gasket', '2 days late'],
    ['Gas line safety check', 'In 3 days'],
  ]);
  expect(status).toBe('4 things to take care of');
  expect(rows[1]!.sub).toBe('Burbank · Ready for quotes');
  expect(rows[1]!.to.pathname).toBe('/request-service/r1');
});

test('the status line', () => {
  expect(statusLine(0)).toBe('You’re all caught up');
  expect(statusLine(1)).toBe('1 thing to take care of');
  expect(needsYou(dana, { ...seeded, reports: [], invoices: [], upkeep: [] }).status).toBe(
    'You’re all caught up',
  );
});

test('a logger gets only their own reports and their own late jobs', () => {
  const someoneElse = { ...seeded.reports[0]!, id: 'r2', reportedBy: 'dana' };
  const late = occurrences(
    [...tasks, task('mop', 'James job', '2026-12-01', { assigneeId: 'james' })],
    [],
    today,
  );
  const { rows } = needsYou(maria, {
    ...seeded,
    reports: [...seeded.reports, someoneElse],
    upkeep: late,
  });
  expect(rows.map((r) => r.title)).toEqual([
    'Walk-in freezer: report open',
    'Check the door gasket',
  ]);
  expect(rows[0]!.sub).toBe('Your manager has been told.');
});

test('dealing with each thing takes it off the list', () => {
  const count = (change: Partial<AttentionState>) =>
    needsYou(dana, { ...seeded, ...change }).rows.length;
  // Accepting the invoice.
  expect(count({ invoices: [] })).toBe(3);
  // Booking a company: the report goes, and the brief takes its place.
  const booked = {
    ...seeded.reports[0]!,
    request: { id: 'q1', status: 'approved', prices: [18000], booking: null },
  };
  expect(needsYou(dana, { ...seeded, reports: [booked] }).rows.map((r) => r.title)).toContain(
    'Your service brief is ready',
  );
  // Marking the late job done.
  expect(
    count({
      upkeep: occurrences(tasks, [{ taskId: 'gasket', due: '2026-12-08', kind: 'done' }], today),
    }),
  ).toBe(3);
  // Asking companies about the technician job.
  expect(
    count({
      upkeep: occurrences(
        tasks.map((t) => (t.id === 'gas' ? { ...t, finding: true } : t)),
        [],
        today,
      ),
    }),
  ).toBe(3);
});

test('an invoice waiting to be attached shows once', () => {
  const invoices = [
    { id: 'i2', machine: { name: 'Walk-in freezer' }, overByCents: 0, attached: false },
  ];
  const { rows } = needsYou(dana, { ...seeded, invoices });
  expect(rows[0]).toMatchObject({
    title: 'An invoice arrived by email',
    sub: 'Review it and attach it to the freezer.',
    to: { pathname: '/invoice/i2' },
  });
});

test('an admin sees how many prices are in, not what they are', () => {
  const priced = {
    ...seeded.reports[0]!,
    request: { id: 'q1', status: 'replied', prices: [18000, null], booking: null },
  };
  const { rows } = needsYou(dana, { ...seeded, reports: [priced] });
  expect(rows.find((r) => r.kind === 'repair')!.sub).toBe('Burbank · 1 price in');
});
