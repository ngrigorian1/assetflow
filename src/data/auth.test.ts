import { signInWithUsername, signOut } from './auth';
import { getSupabase } from './supabase';

jest.mock('./supabase', () => ({ getSupabase: jest.fn() }));

type Row = Record<string, unknown> | null;

function fakeSupabase({ authError, row }: { authError?: { status: number }; row?: Row }) {
  const auth = {
    signInWithPassword: jest.fn(async () =>
      authError
        ? { data: { user: null }, error: authError }
        : { data: { user: { id: 'u1' } }, error: null },
    ),
    signOut: jest.fn(async () => ({ error: null })),
  };
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => ({ data: row ?? null, error: null }),
  };
  jest.mocked(getSupabase).mockReturnValue({ auth, from: () => query } as never);
  return auth;
}

const maria = {
  id: 'u1',
  org_id: 'o1',
  role: 'logger',
  display_name: 'Maria S.',
  username: 'maria',
  location_id: 'l1',
  location: { name: 'Burbank' },
  can_add_equipment: true,
  disabled: false,
};

describe('signing in', () => {
  it('returns the role and location', async () => {
    const auth = fakeSupabase({ row: maria });
    await expect(signInWithUsername(' Maria ', 'x')).resolves.toMatchObject({
      role: 'logger',
      locationName: 'Burbank',
      name: 'Maria S.',
    });
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'maria@login.assetflow.example',
      password: 'x',
    });
  });

  it('turns a rejected password into a clear message', async () => {
    fakeSupabase({ authError: { status: 400 } });
    await expect(signInWithUsername('maria', 'x')).rejects.toMatchObject({ code: 'wrong_login' });
  });

  it('says offline when the server cannot be reached', async () => {
    fakeSupabase({ authError: { status: 0 } });
    await expect(signInWithUsername('maria', 'x')).rejects.toMatchObject({ code: 'offline' });
  });

  it.each([
    ['their profile is hidden', null],
    ['their profile is disabled', { ...maria, disabled: true }],
  ])('does not let a removed person in when %s', async (_, row) => {
    const auth = fakeSupabase({ row });
    await expect(signInWithUsername('maria', 'x')).rejects.toMatchObject({ code: 'no_access' });
    expect(auth.signOut).toHaveBeenCalled();
  });

  it('signs out only this phone', async () => {
    const auth = fakeSupabase({});
    await signOut();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
});
