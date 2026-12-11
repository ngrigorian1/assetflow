// Which locations the person is looking at.
import type { Role } from './devTools';

/** What the admin picked in the switcher. */
export type SwitcherChoice = 'all' | (string & {});

/**
 * The location ids every list must be limited to. `null` means every location.
 * A logger is always limited to their own, whatever the switcher says.
 */
export function scopeFilter(
  role: Role,
  locationId: string | null,
  choice: SwitcherChoice,
): string[] | null {
  if (role === 'logger') return locationId ? [locationId] : [];
  return choice === 'all' ? null : [choice];
}

/** "Admin · 3 locations", "Admin · Glendale" or "Logger · Burbank". */
export function headerSubtitle(role: Role, selectedName: string | null, count: number): string {
  if (role === 'logger') return `Logger · ${selectedName ?? ''}`;
  if (selectedName) return `Admin · ${selectedName}`;
  return `Admin · ${count} ${count === 1 ? 'location' : 'locations'}`;
}

/** "Dana R." becomes "DR". */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('');
}
