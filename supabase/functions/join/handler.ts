// What the "join" function does, separate from Deno so it can be unit tested.
// Two actions, both open to signed-out people:
//   check  : is this code good? Returns the location and who created it.
//   redeem : create the logger account (the database does it all or nothing).

export type CodeRow = {
  used_at: string | null;
  revoked_at: string | null;
  expires_at: string;
  location: { name: string } | null;
  creator: { display_name: string } | null;
};

export type JoinStore = {
  findCode(code: string): Promise<CodeRow | null>;
  /** Returns the database's error message, or null on success. */
  redeem(input: {
    code: string;
    name: string;
    username: string;
    password: string;
  }): Promise<string | null>;
};

export type JoinResult =
  { ok: true; locationName?: string; addedBy?: string } | { ok: false; error: string };

const KNOWN_ERRORS = [
  'code_not_found',
  'code_used',
  'code_revoked',
  'code_expired',
  'name_required',
  'username_invalid',
  'username_taken',
  'password_too_short',
];

const text = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.slice(0, max) : '';

export async function handleJoin(
  body: unknown,
  store: JoinStore,
  now: Date = new Date(),
): Promise<JoinResult> {
  const input = (body ?? {}) as Record<string, unknown>;
  const code = text(input.code, 20).trim().toUpperCase();

  if (input.action === 'check') {
    const row = code ? await store.findCode(code) : null;
    if (!row?.location || !row.creator) return { ok: false, error: 'code_not_found' };
    if (row.used_at) return { ok: false, error: 'code_used' };
    if (row.revoked_at) return { ok: false, error: 'code_revoked' };
    if (new Date(row.expires_at) <= now) return { ok: false, error: 'code_expired' };
    return { ok: true, locationName: row.location.name, addedBy: row.creator.display_name };
  }

  if (input.action === 'redeem') {
    const message = await store.redeem({
      code,
      name: text(input.name, 80),
      username: text(input.username, 40),
      password: text(input.password, 200),
    });
    if (message === null) return { ok: true };
    const known = KNOWN_ERRORS.find((error) => message.includes(error));
    if (known) return { ok: false, error: known };
    throw new Error('redeem failed');
  }

  return { ok: false, error: 'bad_request' };
}
