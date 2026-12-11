import { buildRequestEmail, dayLabel, dueLine, type RepairEmail } from './email';

const freezer: RepairEmail = {
  kind: 'repair',
  machineName: 'Walk-in freezer',
  locationName: 'Burbank',
  model: 'WF-2200',
  serial: '40918-C',
  neededBy: null,
  senderName: 'Dana R.',
  symptom: 0,
  detail: null,
  completedSteps: ['Made sure the door shuts all the way', 'Moved everything away from the vents'],
  stepsBy: 'Maria S.',
  repairCount: 3,
  lastRepairOn: '2026-10-03',
};

describe('the repair email', () => {
  it('says everything a company needs', () => {
    expect(buildRequestEmail(freezer).body).toBe(
      [
        'Hello,',
        'Our walk-in freezer in Burbank (Model WF-2200, serial 40918-C) has a problem: running warm. We need someone as soon as possible.',
        'Please send your best price.',
        'Maria S., our location manager, already tried these, and it is still not fixed:\n• Made sure the door shuts all the way\n• Moved everything away from the vents',
        'Repair history is attached (3 repairs, last on Oct 3).',
        'Please reply with your price, your earliest visit, and whether parts are included.',
        'Thank you,\nDana R.',
      ].join('\n\n'),
    );
  });

  it('says "We" when the sender did the steps', () => {
    const { body } = buildRequestEmail({ ...freezer, stepsBy: null });
    expect(body).toContain(
      'We already tried these, and it is still not fixed:\n• Made sure the door shuts all the way',
    );
  });

  it('says so when no steps were done', () => {
    const { body } = buildRequestEmail({ ...freezer, completedSteps: [] });
    expect(body).toContain('No troubleshooting steps have been completed yet.');
    expect(body).not.toContain('already completed');
  });

  it('mentions history only for a machine that has some', () => {
    const { body } = buildRequestEmail({
      ...freezer,
      machineName: 'Fryer',
      repairCount: 0,
      lastRepairOn: null,
    });
    expect(body).not.toContain('Repair history');
  });

  it('uses the typed words for "Something else" and the chosen day', () => {
    const { body } = buildRequestEmail({
      ...freezer,
      machineName: 'KitchenAid 7-qt mixer',
      model: null,
      serial: null,
      symptom: 5,
      detail: 'Bowl lock is loose.',
      neededBy: '2026-12-17',
    });
    expect(body).toContain(
      'Our KitchenAid 7-qt mixer in Burbank has a problem: Bowl lock is loose. We need someone on Thu, Dec 17.',
    );
  });

  it('has the subject from the spec', () => {
    expect(buildRequestEmail(freezer).subject).toBe(
      'Walk-in freezer repair, Burbank: quote request',
    );
  });
});

describe('the upkeep email', () => {
  const upkeep = buildRequestEmail({
    kind: 'upkeep',
    machineName: 'Fryer',
    locationName: 'Glendale',
    model: null,
    serial: null,
    neededBy: null,
    senderName: 'Dana R.',
    job: 'Gas line safety check',
  });

  it('asks for a quote on the job, with nothing about steps', () => {
    expect(upkeep.body).toContain(
      'We would like a quote for scheduled upkeep on our fryer in Glendale: gas line safety check. The manufacturer recommends a technician for it.',
    );
    expect(upkeep.body).toContain(
      'Please reply with your price, your earliest visit, and what the visit includes.',
    );
    expect(upkeep.body).not.toMatch(/steps/i);
  });

  it('has the subject from the spec', () => {
    expect(upkeep.subject).toBe('Fryer gas line safety check, Glendale: quote request');
  });
});

it('asks for as soon as possible without adding "today"', () => {
  expect(dueLine(null)).toBe('We need someone as soon as possible.');
  expect(buildRequestEmail(freezer).body).not.toContain('ASAP');
  expect(dayLabel('2026-12-10')).toBe('Thu, Dec 10');
});
