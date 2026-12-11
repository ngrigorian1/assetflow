// Dates arrive from the database as "2026-12-20" and are shown in English.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const parseDay = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** "Dec 20" */
export function shortDate(iso: string): string {
  const day = parseDay(iso);
  return `${MONTHS[day.getUTCMonth()]} ${day.getUTCDate()}`;
}

/** "Dec 20, 2026" */
export function longDate(iso: string): string {
  return `${shortDate(iso)}, ${parseDay(iso).getUTCFullYear()}`;
}

/** "Dec 2026" */
export function monthYear(iso: string): string {
  const day = parseDay(iso);
  return `${MONTHS[day.getUTCMonth()]} ${day.getUTCFullYear()}`;
}

/** Whole days from `from` until the date. Negative once it has passed. */
export function daysUntil(iso: string, from: Date): number {
  return Math.round((parseDay(iso).getTime() - from.getTime()) / 86_400_000);
}
