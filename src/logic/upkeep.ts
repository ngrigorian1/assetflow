// Upkeep jobs: who can do them, how they are worded and when they are first due.
import type { Frequency } from '@/integrations/types';

import { daysUntil, longDate, monthName, parseDay, shortDate, weekday } from './dates';
import { addDays } from './today';

export function splitUpkeep<T extends { needsTechnician: boolean }>(jobs: T[]) {
  return {
    manager: jobs.filter((job) => !job.needsTechnician),
    technician: jobs.filter((job) => job.needsTechnician),
  };
}

const jobs = (n: number) => `${n} ${n === 1 ? 'job' : 'jobs'}`;

/** The amber note, or null when no job needs a technician. */
export function technicianNote(count: number): string | null {
  if (count === 0) return null;
  return `${jobs(count)} ${count === 1 ? 'needs' : 'need'} a technician. See Schedule.`;
}

/** The line under "Keep it from breaking". A location without a manager shows no name. */
export function upkeepSubtitle({
  on,
  managerCount,
  technicianCount,
  managerName,
}: {
  on: boolean;
  managerCount: number;
  technicianCount: number;
  managerName: string | null;
}): string {
  if (!on) return 'Off. Add jobs later from the equipment page.';
  if (managerCount === 0) {
    return technicianCount > 0 ? 'Nothing your team can do on its own.' : 'No jobs found.';
  }
  const assigned = managerName ? `, assigned to ${managerName}` : '';
  return `${jobs(managerCount)} from the manual${assigned}`;
}

/** Same day `months` later, or the month's last day if that day does not exist. */
function addMonths(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

/**
 * One period after `from`, as "2027-01-09". Matches SPEC 15.3: Weekly 7 days, Every 2 weeks 14,
 * Monthly 30, and the longer ones by calendar month.
 */
export function nextDue(from: string, frequency: Frequency): string {
  const day = parseDay(from);
  const next = {
    Weekly: () => addDays(day, 7),
    'Every 2 weeks': () => addDays(day, 14),
    Monthly: () => addDays(day, 30),
    'Every 3 months': () => addMonths(day, 3),
    'Every 6 months': () => addMonths(day, 6),
    Yearly: () => addMonths(day, 12),
  }[frequency]();
  return next.toISOString().slice(0, 10);
}

// The engine behind the Schedule (SPEC 7). Repeats are worked out here from each job
// plus what was marked done or skipped; they are never stored.

export type UpkeepTask = {
  id: string;
  title: string;
  frequency: Frequency;
  needsTechnician: boolean;
  assigneeId: string | null;
  assigneeName: string | null;
  firstDue: string;
  /** Set when a service agreement covers it. The company is only known to admins. */
  agreement: { company: string | null } | null;
  equipmentName: string;
  locationName: string;
  /** Visit dates from the bookings table. */
  booked: string[];
  /** Companies have been asked and none is booked yet. */
  finding: boolean;
  /** The request those companies got, so it can be opened again. */
  requestId?: string | null;
};

export type UpkeepException = { taskId: string; due: string; kind: 'done' | 'skipped' };

export type Occurrence = {
  key: string;
  task: UpkeepTask;
  /** The repeat this is. Marking done and skipping are recorded against it. */
  due: string;
  /** The date shown: the visit date once booked, otherwise `due`. */
  date: string;
  booked: boolean;
  finding: boolean;
  flagged: boolean;
};

type Person = { id: string; role: 'admin' | 'logger' };

const CARD_DAYS = 3;
const MARK_DONE_DAYS = 30;
const MONTHS_PER: Partial<Record<Frequency, number>> = {
  Monthly: 1,
  'Every 3 months': 3,
  'Every 6 months': 6,
  Yearly: 12,
};

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** The nth repeat, counted from the first date so month ends never drift. */
function repeat(first: string, frequency: Frequency, n: number): string {
  const day = parseDay(first);
  const months = MONTHS_PER[frequency];
  return isoDay(
    months ? addMonths(day, months * n) : addDays(day, n * (frequency === 'Weekly' ? 7 : 14)),
  );
}

/** The soonest repeat of a job that has not been marked done or skipped. */
export function nextOpenDue(firstDue: string, frequency: Frequency, closed: string[]): string {
  let n = 0;
  let due = firstDue;
  while (closed.includes(due)) due = repeat(firstDue, frequency, ++n);
  return due;
}

function openRepeats(task: UpkeepTask, exceptions: UpkeepException[], until: string): string[] {
  const closed = new Set(exceptions.filter((e) => e.taskId === task.id).map((e) => e.due));
  const dates: string[] = [];
  for (let n = 0; ; n++) {
    const due = repeat(task.firstDue, task.frequency, n);
    if (due > until) return dates;
    if (!closed.has(due)) dates.push(due);
  }
}

/** Everything still to do from now to `months` ahead, overdue ones included, soonest first. */
export function occurrences(
  tasks: UpkeepTask[],
  exceptions: UpkeepException[],
  today: Date,
  months = 12,
): Occurrence[] {
  const now = isoDay(today);
  const until = isoDay(addMonths(today, months));
  const list = tasks.flatMap((task) => {
    const open = openRepeats(task, exceptions, until);
    // A booking belongs to the repeat on that date, else to the soonest one without one.
    const visits = new Map<string, string>();
    for (const visit of [...task.booked].sort()) {
      const due =
        open.find((d) => d === visit && !visits.has(d)) ?? open.find((d) => !visits.has(d));
      if (due) visits.set(due, visit);
    }
    const asking = task.finding ? open.find((d) => !visits.has(d)) : undefined;
    return (
      open
        .map((due) => ({
          key: `${task.id}@${due}`,
          task,
          due,
          date: visits.get(due) ?? due,
          booked: visits.has(due),
          finding: due === asking,
          flagged: false,
        }))
        // Once the visit day has passed, that repeat has been taken care of.
        .filter((o) => !o.booked || o.date >= now)
    );
  });
  return flagSoonest(
    list.sort((a, b) => a.date.localeCompare(b.date) || a.task.title.localeCompare(b.task.title)),
  );
}

/**
 * Flags the soonest unbooked repeat of each technician job that no agreement covers.
 * While companies are being asked, that job has no flag at all.
 */
export function flagSoonest(list: Occurrence[]): Occurrence[] {
  const seen = new Set<string>();
  return list.map((o) => {
    if (o.booked || seen.has(o.task.id)) return { ...o, flagged: false };
    seen.add(o.task.id);
    return { ...o, flagged: o.task.needsTechnician && !o.task.agreement && !o.finding };
  });
}

/** Manager jobs due within 30 days or late: any of them for an admin, a logger's own. */
export function canMarkDone(o: Occurrence, user: Person, today: Date): boolean {
  if (o.task.needsTechnician || daysUntil(o.due, today) > MARK_DONE_DAYS) return false;
  return user.role === 'admin' || o.task.assigneeId === user.id;
}

/** A logger only sees the jobs assigned to them. */
export function visibleFor(user: Person, list: Occurrence[]): Occurrence[] {
  return user.role === 'admin' ? list : list.filter((o) => o.task.assigneeId === user.id);
}

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

/** The line under the date: late, or how soon a flagged technician job is. */
export function statusText(o: Occurrence, today: Date): string | null {
  const left = daysUntil(o.date, today);
  if (left < 0) return `${days(-left)} late`;
  if (!o.flagged || left > CARD_DAYS) return null;
  return left === 0 ? 'Today' : `In ${days(left)}`;
}

/** The technician job the amber card is about, or null when none is close. */
export function technicianCard(list: Occurrence[], today: Date): Occurrence | null {
  return list.find((o) => o.flagged && daysUntil(o.date, today) <= CARD_DAYS) ?? null;
}

export function cardKicker(o: Occurrence, today: Date): string {
  const left = daysUntil(o.date, today);
  if (left < 0) return `Upkeep ${days(-left)} late`;
  return left === 0 ? 'Upkeep due today' : `Upkeep due in ${days(left)}`;
}

/** "Sun, Dec 13" within two weeks, else "Dec 29", with the year when it is another one. */
export function dueLabel(iso: string, today: Date): string {
  const date = parseDay(iso);
  if (daysUntil(iso, today) <= 14) return `${weekday(iso)}, ${shortDate(iso)}`;
  return date.getUTCFullYear() === today.getUTCFullYear() ? shortDate(iso) : longDate(iso);
}

/** "Fryer · Glendale · Needs a technician". The location is left out when only one is shown. */
export function rowDetail(o: Occurrence, showLocation: boolean): string {
  const { agreement, needsTechnician, assigneeName, equipmentName, locationName } = o.task;
  let who: string;
  if (agreement) {
    const company = agreement.company?.split(' ')[0];
    who = company ? `Covered by ${company} agreement` : 'Covered by a service agreement';
  } else if (o.booked) who = 'Booked';
  else if (o.finding) who = 'Finding a technician';
  else if (o.flagged) who = 'Needs a technician';
  else if (needsTechnician) who = 'Technician';
  else who = assigneeName ?? 'Not assigned';
  return [equipmentName, showLocation ? locationName : null, who].filter(Boolean).join(' · ');
}

/** A booked repair visit, which also shows in the Schedule. */
export type Visit = {
  key: string;
  date: string;
  company: string | null;
  equipmentName: string;
  locationName: string;
};

export type ScheduleItem = { key: string; date: string } & (
  { occurrence: Occurrence; visit?: undefined } | { visit: Visit; occurrence?: undefined }
);

/** Upkeep and booked repair visits together, soonest first. Past visits drop off. */
export function scheduleItems(list: Occurrence[], visits: Visit[], today: Date): ScheduleItem[] {
  return [
    ...list.map((occurrence) => ({ key: occurrence.key, date: occurrence.date, occurrence })),
    ...visits
      .filter((visit) => visit.date >= isoDay(today))
      .map((visit) => ({ key: visit.key, date: visit.date, visit })),
  ].sort((a, b) => a.date.localeCompare(b.date));
}

/** "Arctic visit" */
export function visitTitle(visit: Visit): string {
  return visit.company ? `${visit.company.split(' ')[0]} visit` : 'Repair visit';
}

export function visitDetail(visit: Visit, showLocation: boolean): string {
  return [visit.equipmentName, showLocation ? visit.locationName : null, 'Booked']
    .filter(Boolean)
    .join(' · ');
}

/** Rows under "December 2026" and so on. The list must already be in date order. */
export function groupByMonth<T extends { date: string }>(list: T[]) {
  const groups: { title: string; items: T[] }[] = [];
  for (const item of list) {
    const title = monthName(item.date);
    const last = groups.at(-1);
    if (last?.title === title) last.items.push(item);
    else groups.push({ title, items: [item] });
  }
  return groups;
}
