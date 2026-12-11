// The top of Home.

/** `hour` is 0 to 23 on the phone's clock. */
export function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  return hour < 18 ? 'Good afternoon' : 'Good evening';
}

/** "Dana R." is greeted as "Dana". */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';
