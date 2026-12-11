import { handleJoin, type CodeRow, type JoinStore } from '../../supabase/functions/join/handler';

const NOW = new Date('2026-12-10T12:00:00Z');
const good: CodeRow = {
  used_at: null,
  revoked_at: null,
  expires_at: '2026-12-17T12:00:00Z',
  location: { name: 'Burbank' },
  creator: { display_name: 'Dana R.' },
};

function store(row: CodeRow | null, redeemError: string | null = null) {
  return {
    findCode: jest.fn(async () => row),
    redeem: jest.fn<Promise<string | null>, Parameters<JoinStore['redeem']>>(
      async () => redeemError,
    ),
  };
}

describe('join function: check', () => {
  it('returns the location and who added the person', async () => {
    const fake = store(good);
    await expect(handleJoin({ action: 'check', code: ' kq7-4f2 ' }, fake, NOW)).resolves.toEqual({
      ok: true,
      locationName: 'Burbank',
      addedBy: 'Dana R.',
    });
    expect(fake.findCode).toHaveBeenCalledWith('KQ7-4F2');
  });

  it.each([
    ['code_not_found', null],
    ['code_used', { ...good, used_at: '2026-12-09T00:00:00Z' }],
    ['code_revoked', { ...good, revoked_at: '2026-12-09T00:00:00Z' }],
    ['code_expired', { ...good, expires_at: '2026-12-10T11:59:00Z' }],
  ])('reports %s and creates nothing', async (error, row) => {
    const fake = store(row);
    await expect(handleJoin({ action: 'check', code: 'AAA-111' }, fake, NOW)).resolves.toEqual({
      ok: false,
      error,
    });
    expect(fake.redeem).not.toHaveBeenCalled();
  });
});

describe('join function: redeem', () => {
  const body = {
    action: 'redeem',
    code: 'KQ7-4F2',
    name: 'Sam P.',
    username: 'sam',
    password: 'password123',
  };

  it('creates the account', async () => {
    await expect(handleJoin(body, store(good), NOW)).resolves.toEqual({ ok: true });
  });

  it('passes on the database reason', async () => {
    await expect(handleJoin(body, store(good, 'username_taken'), NOW)).resolves.toEqual({
      ok: false,
      error: 'username_taken',
    });
  });

  it('does not leak unexpected database errors', async () => {
    await expect(handleJoin(body, store(good, 'relation "x" missing'), NOW)).rejects.toThrow(
      'redeem failed',
    );
  });

  it('rejects anything else', async () => {
    await expect(handleJoin({ action: 'delete' }, store(good), NOW)).resolves.toEqual({
      ok: false,
      error: 'bad_request',
    });
    await expect(handleJoin(null, store(good), NOW)).resolves.toEqual({
      ok: false,
      error: 'bad_request',
    });
  });
});
