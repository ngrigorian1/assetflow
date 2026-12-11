/** Dates are handled as UTC midnight so day arithmetic never shifts with time zones. */
export function today(
  override: string | undefined = process.env.EXPO_PUBLIC_DEMO_TODAY,
  now: Date = new Date(),
): Date {
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return new Date(`${override}T00:00:00Z`);
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}
