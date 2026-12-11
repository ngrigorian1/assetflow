/** Fixed demo outputs, copied from DEMO_DATA.md and SPEC.md. Used by the stub only. */
import type {
  CoverageItem,
  EquipmentRead,
  FoundCompany,
  InvoiceRead,
  MachineKind,
  Symptom,
  TryItem,
  UpkeepJob,
} from './types';

export const MIXER: EquipmentRead = {
  name: 'KitchenAid 7-qt mixer',
  model: '7QT-4410',
  serial: 'W31822094',
  type: 'Food prep',
  purchasedOn: '2025-03-14',
  store: 'Kitchen Supply Co.',
  priceCents: 52900,
  warrantyYears: 3,
  confidence: {
    name: 0.98,
    model: 0.97,
    serial: 0.95,
    type: 0.99,
    purchasedOn: 0.93,
    store: 0.92,
    priceCents: 0.94,
    warrantyYears: 0.9,
  },
};

export const MIXER_UPKEEP: UpkeepJob[] = [
  {
    title: 'Clean the attachment hub',
    frequency: 'Monthly',
    needsTechnician: false,
    reason: 'From the equipment manual.',
    source: 'manual',
  },
  {
    title: 'Check the gear grease',
    frequency: 'Yearly',
    needsTechnician: true,
    reason: 'From the equipment manual.',
    source: 'manual',
  },
];

const item = (title: string, sub: string): TryItem => ({ title, sub });

export const FIRST_TRY: Record<MachineKind, TryItem> = {
  cold: item('Check the door is fully closed', 'A door left ajar lets warm air in.'),
  ice: item('Check the water supply valve is open', 'No water means no ice.'),
  fryer: item('Check the power switch and breaker', 'A tripped breaker is the most common cause.'),
  mixer: item(
    'Check the bowl and attachment are locked in',
    'The safety guard stops it if they are not seated.',
  ),
  other: item('Check it is plugged in and switched on', 'The simplest causes first.'),
};

export const SYMPTOM_TRIES: Record<Symptom, TryItem[]> = {
  0: [
    item('Clear anything blocking the vents', 'Leave a few inches of space around the unit.'),
    item('Wait 30 minutes, then read the display', 'Note the temperature before you decide.'),
    item('Note when it started', 'Tell us if it followed a delivery or a power cut.'),
  ],
  1: [
    item(
      'Make sure it is plugged in and switched on',
      'Look for a loose plug or a switched-off outlet.',
    ),
    item('Check the breaker for this machine', 'Reset it once at most.'),
    item('Note any lights or sounds', 'Even a click helps.'),
  ],
  2: [
    item('Look for where the water collects', 'Floor, drain line or door edge.'),
    item('Check the drain is not blocked', 'Clear visible debris only.'),
    item('Note how much and how often', 'A drip an hour is different from a puddle.'),
  ],
  3: [
    item('Check nothing is touching the machine', 'A loose tray or pan can rattle.'),
    item('Listen for when it happens', 'At start-up, all the time, or in cycles.'),
    item('Describe the sound', 'Buzzing, grinding, clicking or squealing.'),
  ],
  4: [
    item('Write down the exact error code', 'Read it as shown on the display.'),
    item('Turn it off for one minute, then on', 'This clears many temporary errors.'),
    item('Check the manual for that code', 'We attach it to the request.'),
  ],
  5: [
    item('Note when you first noticed it', 'And what changed that day.'),
    item('Check it is plugged in and switched on', 'The simplest causes first.'),
    item('Write down anything unusual', 'Smells, sounds, lights or leaks.'),
  ],
};

export const GASKET_INVOICE: InvoiceRead = {
  company: 'Arctic Service Co.',
  invoiceNumber: null,
  date: '2026-10-03',
  totalCents: 14000,
  lines: [
    { label: 'Parts', amountCents: 4000, kind: 'parts' },
    { label: 'Labor', amountCents: 10000, kind: 'labor' },
  ],
  issue: 'Door gasket replaced',
  warrantyNote: null,
  serial: '40918-C',
  confidence: { company: 0.95, date: 0.93, totalCents: 0.97, issue: 0.9 },
};

export const ICE_MACHINE_INVOICE: InvoiceRead = {
  company: 'Coolpoint Service',
  invoiceNumber: null,
  date: '2026-11-05',
  totalCents: 31000,
  lines: [
    { label: 'Visit fee', amountCents: 3000, kind: 'visit' },
    { label: 'Labor', amountCents: 22000, kind: 'labor' },
    { label: 'Parts', amountCents: 6000, kind: 'parts' },
  ],
  issue: null,
  warrantyNote: null,
  serial: null,
  confidence: { company: 0.95, date: 0.9, totalCents: 0.97 },
};

export const NEARBY_COMPANIES: FoundCompany[] = [
  {
    name: 'ProChill Burbank',
    email: 'hello@prochillburbank.example',
    phone: '(818) 555-0163',
    rating: 4.7,
    distanceMiles: 3,
    source: 'demo',
  },
  {
    name: 'Valley Cold Systems',
    email: 'quotes@valleycold.example',
    rating: 4.4,
    distanceMiles: 6,
    source: 'demo',
  },
  {
    name: 'Metro Restaurant Repair',
    email: 'service@metrorepair.example',
    rating: 4.5,
    distanceMiles: 8,
    source: 'demo',
  },
];

export const FREEZER_COVERAGE: CoverageItem[] = [
  {
    title: 'Replacement fan motor (parts)',
    covered: true,
    endsOn: '2026-12-20',
    detail: 'Covered until Dec 20, 2026',
  },
  {
    title: 'Labor on that repair',
    covered: false,
    detail: 'Not covered. The invoice lists no labor guarantee.',
  },
  {
    title: 'Manufacturer warranty',
    covered: false,
    endsOn: '2026-06-30',
    detail: 'Ended Jun 30, 2026, per the receipt',
  },
];

export type DemoReply = {
  /** The company's address. Only these three answer in the demo. */
  email: string;
  /** How long after sending the reply arrives. */
  afterMs: number;
  text: string;
  /** Their answer to AssetFlow's follow-up about parts and guarantee. */
  followUp: string | null;
};

/** In arrival order. `weekday` is two days after today, e.g. "Saturday". */
export const demoReplyEmails = (weekday: string): DemoReply[] => [
  {
    email: 'service@coolpoint.example',
    afterMs: 4000,
    text: `We can be there ${weekday} afternoon. $230 flat, with parts up to $100 included.`,
    followUp: 'Parts up to $100 included. 30-day labor guarantee.',
  },
  {
    email: 'dispatch@brightline.example',
    afterMs: 8000,
    text: 'We can send a technician tomorrow morning. $30 visit fee plus $150 for the first hour. Parts are extra.',
    followUp: 'Parts extra. 90-day labor guarantee.',
  },
  {
    email: 'hello@prochillburbank.example',
    afterMs: 12000,
    text: 'We have a technician free this afternoon, 4 to 6 pm. $60 call-out plus $150 for the first hour.',
    followUp: null,
  },
];

/** For a machine the demo has no story about. */
export const GENERAL_BRIEF = {
  typical: {
    lowCents: 20000,
    highCents: 50000,
    area: 'your area',
    note: 'Parts and extra time are what move the total. This is an estimate from similar repairs, not a quote.',
  },
  history: [],
  watchFor: [
    {
      title: 'The visit fee',
      detail: 'Ask whether the visit fee is credited toward the repair if you approve it.',
    },
  ],
  questions: [
    'What specifically caused the problem?',
    'Has this part been repaired before?',
    'Does the estimate include all parts, labor and any return visit?',
    'What guarantee comes with the finished repair?',
  ],
};

/** The invoice that "arrives" after the demo visit: $35 over, for a part nobody quoted. */
export const demoInvoiceEmail = (estimateCents: number) => ({
  number: '2231',
  issue: 'Door heater strip and defrost',
  lines: [
    { label: 'Visit fee', cents: 3000 },
    { label: 'Labor', cents: Math.max(estimateCents - 3000, 0) },
    { label: 'Door heater strip (parts)', cents: 3500 },
  ],
});
