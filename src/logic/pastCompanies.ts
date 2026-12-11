// "Companies we have used" (SPEC 15.11).
import { longDate } from './dates';

export type PastRecord = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  jobs: { date: string; machine: string }[];
  /** The latest review. */
  review: { face: number; note: string | null } | null;
};

export type PastCompany = PastRecord & { line: string; workedOn: string };

/** "Ice machine, walk-in freezer": each machine once, most recent first. */
function workedOn(jobs: PastRecord['jobs']): string {
  const names = [...new Set(jobs.map((j) => j.machine))];
  return names
    .map((name, i) => (i === 0 ? name : name.charAt(0).toLowerCase() + name.slice(1)))
    .join(', ');
}

/** Only companies that have finished a job, the most recent first. */
export function pastCompanies(records: PastRecord[]): PastCompany[] {
  return records
    .filter((r) => r.jobs.length > 0)
    .map((r) => {
      const jobs = [...r.jobs].sort((a, b) => b.date.localeCompare(a.date));
      const n = jobs.length;
      return {
        ...r,
        jobs,
        line: `${n} ${n === 1 ? 'job' : 'jobs'} · last ${longDate(jobs[0]!.date)}`,
        workedOn: workedOn(jobs),
      };
    })
    .sort((a, b) => b.jobs[0]!.date.localeCompare(a.jobs[0]!.date));
}
