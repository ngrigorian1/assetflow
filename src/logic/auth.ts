// Sign-in and join rules. Pure functions, no React and no network.

/** People type only a username. Supabase needs an email, so we make a hidden one. */
export function usernameToEmail(username: string): string {
  return `${normalizeUsername(username)}@login.assetflow.example`;
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

/** Same rule as the database: letters, numbers, dot, underscore; 3 to 30 characters. */
export function isValidUsername(username: string): boolean {
  return /^[a-z0-9._]{3,30}$/.test(normalizeUsername(username));
}

export function isValidPassword(password: string): boolean {
  return password.length >= 8;
}

/** "kq74f2" becomes "KQ7-4F2" while the person types. */
export function formatAccessCode(input: string): string {
  const characters = input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  return characters.length > 3 ? `${characters.slice(0, 3)}-${characters.slice(3)}` : characters;
}

export function isCompleteAccessCode(code: string): boolean {
  return /^[A-Z0-9]{3}-[A-Z0-9]{3}$/.test(code);
}

/** "Added by Dana R. You will only see Burbank's equipment." (one period after the name) */
export function addedByLine(adminName: string, locationName: string): string {
  return `Added by ${adminName.replace(/\.$/, '')}. You will only see ${locationName}'s equipment.`;
}

export const AUTH_ERRORS = {
  wrong_login: 'Wrong username or password.',
  no_access: "This account no longer has access. Ask your admin if that's a mistake.",
  missing_login: 'Enter your username and password.',
  code_not_found: "That code isn't right. Check it with your admin.",
  code_used: 'This code was already used. Ask your admin for a new one.',
  code_expired: 'This code has expired. Ask your admin for a new one.',
  code_revoked: 'This code no longer works. Ask your admin for a new one.',
  code_incomplete: 'Enter the access code from your admin.',
  name_required: 'Enter your name.',
  username_invalid: 'Usernames need at least 3 letters or numbers. Dots and underscores are fine.',
  username_taken: 'That username is taken. Try another.',
  password_too_short: 'Passwords need at least 8 characters.',
  offline: "Can't connect. Check your internet and try again.",
} as const;

export type AuthErrorCode = keyof typeof AUTH_ERRORS;

/** An error whose message is safe to show to the person. */
export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode) {
    super(AUTH_ERRORS[code]);
    this.name = 'AuthError';
  }
}

export function authMessage(error: unknown): string {
  return error instanceof AuthError ? error.message : AUTH_ERRORS.offline;
}

export type JoinForm = { code: string; name: string; username: string; password: string };

/** The first thing wrong with the Join form, or null when it can be sent. */
export function joinFormError(form: JoinForm): AuthErrorCode | null {
  if (!isCompleteAccessCode(form.code)) return 'code_incomplete';
  if (!form.name.trim()) return 'name_required';
  if (!isValidUsername(form.username)) return 'username_invalid';
  if (!isValidPassword(form.password)) return 'password_too_short';
  return null;
}
