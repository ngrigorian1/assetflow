// Upkeep jobs: who can do them, how they are worded and when they are first due.
import type { Frequency } from '@/integrations/types';

import { parseDay } from './dates';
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
