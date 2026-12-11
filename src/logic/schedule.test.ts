// The upkeep engine behind the Schedule (SPEC 7), on the demo day, with the seeded jobs.
import {
  canMarkDone,
  cardKicker,
  dueLabel,
  flagSoonest,
  groupByMonth,
  nextOpenDue,
  occurrences,
  rowDetail,
  scheduleItems,
  statusText,
  technicianCard,
  visitDetail,
  visitTitle,
  visibleFor,
  type Occurrence,
  type UpkeepException,
  type UpkeepTask,
} from './upkeep';

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const TODAY = day('2026-12-10');

const dana = { id: 'dana', role: 'admin' as const };
const maria = { id: 'maria', role: 'logger' as const };
const james = { id: 'james', role: 'logger' as const };

const task = (id: string, change: Partial<UpkeepTask>): UpkeepTask => ({
  id,
  title: id,
  frequency: 'Monthly',
  needsTechnician: false,
  assigneeId: null,
  assigneeName: null,
  firstDue: '2026-12-15',
  agreement: null,
  equipmentName: 'Walk-in freezer',
  locationName: 'Burbank',
  booked: [],
  finding: false,
  ...change,
});
const byMaria = { assigneeId: 'maria', assigneeName: 'Maria S.' };
const pro = { needsTechnician: true };

const coils = task('coils', { ...byMaria, frequency: 'Every 3 months', firstDue: '2026-12-11' });
const gasket = task('gasket', { ...byMaria, title: 'Check door gasket', firstDue: '2026-12-08' });
const defrost = task('defrost', { ...pro, frequency: 'Every 6 months', firstDue: '2027-01-15' });
const gas = task('gas', {
  ...pro,
  title: 'Gas line safety check',
  frequency: 'Yearly',
  firstDue: '2026-12-13',
  equipmentName: 'Fryer',
  locationName: 'Glendale',
});
const filter = task('filter', {
  assigneeId: 'james',
  assigneeName: 'James T.',
  frequency: 'Every 6 months',
  firstDue: '2026-12-18',
});
const iceService = task('icesvc', {
  ...pro,
  frequency: 'Every 6 months',
  firstDue: '2027-01-14',
  agreement: { company: 'Coolpoint Service' },
});
const hood = task('hood', {
  ...pro,
  frequency: 'Every 3 months',
  firstDue: '2026-12-29',
  booked: ['2026-12-29'],
});
const descale = task('descale', {
  ...byMaria,
  frequency: 'Every 3 months',
  firstDue: '2027-01-06',
});
const SEED = [coils, gasket, defrost, gas, filter, iceService, hood, descale];

const all = (tasks = SEED, exceptions: UpkeepException[] = [], today = TODAY) =>
  occurrences(tasks, exceptions, today);
const of = (list: Occurrence[], id: string) => list.filter((o) => o.task.id === id);
const first = (list: Occurrence[], id: string) => of(list, id)[0]!;

describe('occurrences', () => {
  it.each([
    ['Weekly', 52],
    ['Every 2 weeks', 26],
    ['Monthly', 12],
    ['Every 3 months', 4],
    ['Every 6 months', 2],
    ['Yearly', 1],
  ] as const)('%s gives %i in the next 12 months', (frequency, count) => {
    expect(all([task('t', { frequency })])).toHaveLength(count);
  });

  it('are in date order', () => {
    const dates = all().map((o) => o.date);
    expect(dates).toEqual([...dates].sort());
    expect(all()[0]!.task.id).toBe('gasket');
  });

  it('repeat on the same day of the month, without drifting after a short month', () => {
    const dates = all([task('t', { firstDue: '2026-12-31' })]).map((o) => o.due);
    expect(dates.slice(0, 4)).toEqual(['2026-12-31', '2027-01-31', '2027-02-28', '2027-03-31']);
  });

  it('include a job first due exactly a year out', () => {
    expect(all([task('t', { frequency: 'Yearly', firstDue: '2027-12-10' })])).toHaveLength(1);
  });

  it('leave out the ones marked done or skipped, and only those', () => {
    const left = all(
      [gasket],
      [
        { taskId: 'gasket', due: '2026-12-08', kind: 'done' },
        { taskId: 'gasket', due: '2027-02-08', kind: 'skipped' },
      ],
    ).map((o) => o.due);
    expect(left.slice(0, 2)).toEqual(['2027-01-08', '2027-03-08']);
  });
});

describe('the overdue door gasket', () => {
  const gasketNow = first(all(), 'gasket');

  it('is 2 days late', () => {
    expect(statusText(gasketNow, TODAY)).toBe('2 days late');
    expect(statusText(gasketNow, day('2026-12-09'))).toBe('1 day late');
  });

  it('can be marked done by Maria and by Dana', () => {
    expect(canMarkDone(gasketNow, maria, TODAY)).toBe(true);
    expect(canMarkDone(gasketNow, dana, TODAY)).toBe(true);
  });
});

describe('marking done', () => {
  const at = (due: string, change: Partial<UpkeepTask> = {}) =>
    first(all([task('t', { ...byMaria, firstDue: due, ...change })]), 't');

  it('is never for technician jobs', () => {
    expect(canMarkDone(first(all(), 'gas'), dana, TODAY)).toBe(false);
  });

  it('opens 30 days before the date', () => {
    expect(canMarkDone(at('2027-01-09'), maria, TODAY)).toBe(true);
    expect(canMarkDone(at('2027-01-10'), maria, TODAY)).toBe(false);
  });

  it('is only your own job for a logger, any manager job for an admin', () => {
    const james_job = first(all(), 'filter');
    expect(canMarkDone(james_job, maria, TODAY)).toBe(false);
    expect(canMarkDone(james_job, james, TODAY)).toBe(true);
    expect(canMarkDone(james_job, dana, TODAY)).toBe(true);
  });
});

describe('the technician flag', () => {
  const flagged = (list: Occurrence[]) => list.filter((o) => o.flagged);

  it('goes on the soonest technician repeat of each job only', () => {
    expect(flagged(all()).map((o) => `${o.task.id} ${o.due}`)).toEqual([
      'gas 2026-12-13',
      'defrost 2027-01-15',
      // The booked hood visit is not flagged; the repeat after it is the soonest unbooked.
      'hood 2027-03-29',
    ]);
    expect(of(all(), 'defrost')).toHaveLength(2);
    expect(of(all(), 'defrost')[1]!.flagged).toBe(false);
  });

  it('can be applied again without changing anything', () => {
    expect(flagSoonest(all())).toEqual(all());
  });

  it('never goes on a job covered by an agreement', () => {
    expect(of(all(), 'icesvc').some((o) => o.flagged)).toBe(false);
    expect(rowDetail(first(all(), 'icesvc'), false)).toBe(
      'Walk-in freezer · Covered by Coolpoint agreement',
    );
    const soon = day('2027-01-12');
    expect(technicianCard(all([iceService], [], soon), soon)).toBeNull();
  });

  it('is not on the booked hood cleaning', () => {
    const booked = first(all(), 'hood');
    expect(booked.booked).toBe(true);
    expect(booked.flagged).toBe(false);
    expect(rowDetail(booked, true)).toBe('Walk-in freezer · Burbank · Booked');
  });

  it('is not on a job we are getting quotes for, nor on its next repeat', () => {
    const list = all([{ ...defrost, finding: true }]);
    expect(flagged(list)).toEqual([]);
    expect(rowDetail(list[0]!, false)).toBe('Walk-in freezer · Finding a technician');
    expect(rowDetail(list[1]!, false)).toBe('Walk-in freezer · Technician');
  });

  it('moves to the next repeat when this one is skipped', () => {
    const list = all([defrost], [{ taskId: 'defrost', due: '2027-01-15', kind: 'skipped' }]);
    expect(flagged(list).map((o) => o.due)).toEqual(['2027-07-15']);
  });
});

describe('the amber card', () => {
  it('shows for the gas check 3 days out', () => {
    const card = technicianCard(all(), TODAY)!;
    expect(card.task.title).toBe('Gas line safety check');
    expect(cardKicker(card, TODAY)).toBe('Upkeep due in 3 days');
    expect(statusText(card, TODAY)).toBe('In 3 days');
  });

  it('does not show 4 days out', () => {
    const before = day('2026-12-09');
    expect(technicianCard(all(SEED, [], before), before)).toBeNull();
    expect(statusText(first(all(SEED, [], before), 'gas'), before)).toBeNull();
  });

  it('words the last day, the day itself and a late one', () => {
    const on = (iso: string) => {
      const today = day(iso);
      return cardKicker(technicianCard(all([gas], [], today), today)!, today);
    };
    expect(on('2026-12-12')).toBe('Upkeep due in 1 day');
    expect(on('2026-12-13')).toBe('Upkeep due today');
    expect(on('2026-12-15')).toBe('Upkeep 2 days late');
  });
});

describe('booked visits', () => {
  it('show on the date the company is coming', () => {
    const list = all([{ ...gas, booked: ['2026-12-15'] }]);
    expect(list[0]).toMatchObject({ due: '2026-12-13', date: '2026-12-15', booked: true });
    expect(statusText(list[0]!, TODAY)).toBeNull();
  });

  it('drop off once the visit has passed, and the next repeat is flagged', () => {
    const later = day('2027-01-02');
    const list = all([hood], [], later);
    expect(list[0]).toMatchObject({ due: '2027-03-29', booked: false, flagged: true });
  });
});

describe('repair visits', () => {
  const visit = {
    key: 'v1',
    date: '2026-12-12',
    company: 'Brightline Refrigeration',
    equipmentName: 'Walk-in freezer',
    locationName: 'Burbank',
  };

  it('sit among the upkeep jobs by date, and drop off once past', () => {
    const items = scheduleItems(all(), [visit, { ...visit, key: 'v0', date: '2026-12-09' }], TODAY);
    expect(items.slice(0, 3).map((i) => i.date)).toEqual([
      '2026-12-08',
      '2026-12-11',
      '2026-12-12',
    ]);
    expect(items.some((i) => i.key === 'v0')).toBe(false);
  });

  it('are named after the company', () => {
    expect(visitTitle(visit)).toBe('Brightline visit');
    expect(visitTitle({ ...visit, company: null })).toBe('Repair visit');
    expect(visitDetail(visit, true)).toBe('Walk-in freezer · Burbank · Booked');
  });
});

it('finds the next date of a job that has been marked done', () => {
  expect(nextOpenDue('2026-12-08', 'Monthly', [])).toBe('2026-12-08');
  expect(nextOpenDue('2026-12-08', 'Monthly', ['2026-12-08', '2027-01-08'])).toBe('2027-02-08');
});

describe('who sees what', () => {
  it('a logger sees only the jobs assigned to them', () => {
    const ids = new Set(visibleFor(maria, all()).map((o) => o.task.id));
    expect([...ids].sort()).toEqual(['coils', 'descale', 'gasket']);
  });

  it('an admin sees everything', () => {
    expect(visibleFor(dana, all())).toHaveLength(all().length);
  });
});

describe('wording', () => {
  it('names the weekday within two weeks, and the year only when it is another one', () => {
    expect(dueLabel('2026-12-13', TODAY)).toBe('Sun, Dec 13');
    expect(dueLabel('2026-12-08', TODAY)).toBe('Tue, Dec 8');
    expect(dueLabel('2026-12-29', TODAY)).toBe('Dec 29');
    expect(dueLabel('2027-01-14', TODAY)).toBe('Jan 14, 2027');
  });

  it('says who does each job', () => {
    expect(rowDetail(first(all(), 'gasket'), true)).toBe('Walk-in freezer · Burbank · Maria S.');
    expect(rowDetail(first(all(), 'gas'), true)).toBe('Fryer · Glendale · Needs a technician');
    expect(rowDetail(first(all([task('t', {})]), 't'), false)).toBe(
      'Walk-in freezer · Not assigned',
    );
  });

  it('groups by month', () => {
    const groups = groupByMonth([
      { date: '2026-12-08' },
      { date: '2026-12-29' },
      { date: '2027-01-06' },
    ]);
    expect(groups.map((g) => [g.title, g.items.length])).toEqual([
      ['December 2026', 2],
      ['January 2027', 1],
    ]);
  });
});
