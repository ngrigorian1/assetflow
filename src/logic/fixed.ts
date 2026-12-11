// A repair stays in sight for a week after it is done (SPEC 15.7).
import { addDays, today } from './today';

const FIXED_DAYS = 7;

/** The oldest repair date still shown as just fixed, as "2026-12-03". */
export function fixedSince(now: Date = today()): string {
  return addDays(now, -FIXED_DAYS).toISOString().slice(0, 10);
}
