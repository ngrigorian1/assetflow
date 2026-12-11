import {
  addedByLine,
  authMessage,
  AuthError,
  AUTH_ERRORS,
  formatAccessCode,
  isCompleteAccessCode,
  isValidPassword,
  isValidUsername,
  joinFormError,
  usernameToEmail,
} from './auth';

describe('username to sign-in address', () => {
  it('is deterministic and lowercases', () => {
    expect(usernameToEmail('Maria')).toBe('maria@login.assetflow.example');
    expect(usernameToEmail('  MARIA ')).toBe(usernameToEmail('maria'));
  });
});

describe('password rule', () => {
  it('needs at least 8 characters', () => {
    expect(isValidPassword('1234567')).toBe(false);
    expect(isValidPassword('12345678')).toBe(true);
  });
});

describe('username rule', () => {
  it.each(['dana', 'abc', 'maria.s', 'james_t2', 'Maria'])('allows %s', (name) => {
    expect(isValidUsername(name)).toBe(true);
  });
  it.each(['ab', '', 'maria s', 'maria-s', 'maria@x', 'a'.repeat(31)])('rejects "%s"', (name) => {
    expect(isValidUsername(name)).toBe(false);
  });
});

describe('access code', () => {
  it('formats what the person types', () => {
    expect(formatAccessCode('kq74f2')).toBe('KQ7-4F2');
    expect(formatAccessCode(' KQ7-4F2 ')).toBe('KQ7-4F2');
    expect(formatAccessCode('kq7')).toBe('KQ7');
    expect(formatAccessCode('kq74f2999')).toBe('KQ7-4F2');
  });
  it('knows when it is complete', () => {
    expect(isCompleteAccessCode('KQ7-4F2')).toBe(true);
    expect(isCompleteAccessCode('KQ7-4F')).toBe(false);
  });
});

describe('join form', () => {
  const good = { code: 'KQ7-4F2', name: 'Sam P.', username: 'sam', password: 'password123' };
  it('accepts a complete form', () => {
    expect(joinFormError(good)).toBeNull();
  });
  it('names the first problem', () => {
    expect(joinFormError({ ...good, code: 'KQ7' })).toBe('code_incomplete');
    expect(joinFormError({ ...good, name: '  ' })).toBe('name_required');
    expect(joinFormError({ ...good, username: 'a b' })).toBe('username_invalid');
    expect(joinFormError({ ...good, password: 'short' })).toBe('password_too_short');
  });
});

describe('messages', () => {
  it('shows known errors and hides technical ones', () => {
    expect(authMessage(new AuthError('code_used'))).toBe(AUTH_ERRORS.code_used);
    expect(authMessage(new Error('TypeError: fetch failed'))).toBe(AUTH_ERRORS.offline);
  });
  it('never says "checks"', () => {
    expect(Object.values(AUTH_ERRORS).join(' ')).not.toMatch(/\bchecks\b/i);
  });
});

describe('join confirmation line', () => {
  it('matches the spec whether or not the name ends with a period', () => {
    const line = "Added by Dana R. You will only see Burbank's equipment.";
    expect(addedByLine('Dana R.', 'Burbank')).toBe(line);
    expect(addedByLine('Dana R', 'Burbank')).toBe(line);
  });
});
