import { headerSubtitle, initials, scopeFilter } from './scope';

describe('scopeFilter', () => {
  it('gives the admin every location', () => {
    expect(scopeFilter('admin', null, 'all')).toBeNull();
  });
  it('gives the admin the one they picked', () => {
    expect(scopeFilter('admin', null, 'glendale')).toEqual(['glendale']);
  });
  it('always gives a logger their own location', () => {
    expect(scopeFilter('logger', 'burbank', 'all')).toEqual(['burbank']);
    expect(scopeFilter('logger', 'burbank', 'glendale')).toEqual(['burbank']);
  });
  it('gives a logger with no location nothing, never everything', () => {
    expect(scopeFilter('logger', null, 'all')).toEqual([]);
  });
});

describe('header text', () => {
  it('matches the spec', () => {
    expect(headerSubtitle('admin', null, 3)).toBe('Admin · 3 locations');
    expect(headerSubtitle('admin', 'Glendale', 3)).toBe('Admin · Glendale');
    expect(headerSubtitle('logger', 'Burbank', 1)).toBe('Logger · Burbank');
  });
  it('makes initials', () => {
    expect(initials('Dana R.')).toBe('DR');
    expect(initials('Maria S.')).toBe('MS');
    expect(initials('Sam')).toBe('S');
  });
});
