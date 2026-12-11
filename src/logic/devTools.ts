export type Role = 'admin' | 'logger';

/** Dev tools exist only in demo mode, and only for the admin. */
export function canUseDevTools(demoFlag: string | undefined, role: Role): boolean {
  return demoFlag === '1' && role === 'admin';
}
