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

const item = (title: string, sub: string, tried: string): TryItem => ({ title, sub, tried });

const restart = item(
  'Switch it off for one minute, then on',
  'A restart clears many temporary faults.',
  'Switched it off for a minute and back on',
);
const clearVents = item(
  'Move anything blocking the vents',
  'Leave a few inches of space around the unit.',
  'Moved everything away from the vents',
);
const wipeVents = item(
  'Wipe the dust off the air vents',
  'Dust makes it run hot. Wipe the outside only.',
  'Wiped the dust off the air vents',
);

export const FIRST_TRY: Record<MachineKind, TryItem> = {
  cold: item(
    'Shut the door all the way',
    'A door left ajar lets warm air in.',
    'Made sure the door shuts all the way',
  ),
  ice: item(
    'Open the water supply valve all the way',
    'No water means no ice. The valve is usually behind the machine.',
    'Opened the water supply valve all the way',
  ),
  fryer: item(
    'Turn the power on and reset the breaker once',
    'A tripped breaker is the most common cause.',
    'Turned the power on and reset the breaker once',
  ),
  mixer: item(
    'Lock the bowl and attachment into place',
    'The safety guard stops it if they are not seated.',
    'Locked the bowl and attachment into place',
  ),
  other: item(
    'Push the plug in firmly and switch it on',
    'The simplest causes first.',
    'Made sure it is plugged in and switched on',
  ),
};

export const SYMPTOM_TRIES: Record<Symptom, TryItem[]> = {
  0: [
    clearVents,
    wipeVents,
    item(
      'Keep the door shut for 30 minutes',
      'Then see whether the temperature has come down.',
      'Kept the door shut for 30 minutes',
    ),
  ],
  1: [
    item(
      'Move the plug to an outlet that works',
      'Test the outlet with something else first.',
      'Plugged it into an outlet that works',
    ),
    item(
      'Reset the breaker for this machine',
      'Reset it once at most.',
      'Reset the breaker for it once',
    ),
    restart,
  ],
  2: [
    item(
      'Clear any debris you can see from the drain',
      'A blocked drain backs water up.',
      'Cleared the visible debris from the drain',
    ),
    item(
      'Push the drain hose firmly into the drain',
      'It can slip out when the machine is moved.',
      'Pushed the drain hose firmly into the drain',
    ),
    item(
      'Wipe the door seal clean and shut the door',
      'Food on the seal lets water out.',
      'Wiped the door seal clean and shut the door',
    ),
  ],
  3: [
    item(
      'Take away anything touching the machine',
      'A loose tray or pan can rattle.',
      'Took away everything touching the machine',
    ),
    item(
      'Pull it a few inches away from the wall',
      'It can buzz against the wall.',
      'Pulled it away from the wall',
    ),
    restart,
  ],
  4: [restart, clearVents, wipeVents],
  5: [restart, clearVents, wipeVents],
};

/** An ice machine with a problem nobody has a button for, usually "it won't make ice". */
export const ICE_TRIES: TryItem[] = [
  FIRST_TRY.ice,
  item(
    'Clear any ice piled against the bin sensor',
    'The machine stops when it thinks the bin is full.',
    'Cleared the ice away from the bin sensor',
  ),
  item(
    'Set the switch to make ice, not clean or off',
    'It is easy to leave it on the wrong setting after cleaning.',
    'Set the switch to make ice',
  ),
  wipeVents,
];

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
