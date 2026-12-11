import { findPriceCents, handleIngest } from '../../supabase/functions/ingest-email/handler';

const REQUEST = 'f9200000-0000-4000-8000-000000000011';

const store = (company: { id: string; name: string } | null) => ({
  findCompany: jest.fn(async () => company),
  record: jest.fn(async () => true),
});

test('finds the first price, or none', () => {
  expect(findPriceCents('$230 flat, with parts up to $100 included.')).toBe(23000);
  expect(findPriceCents('That would be $1,250.50 all in.')).toBe(125050);
  expect(findPriceCents('We can come Saturday.')).toBeNull();
});

test('records a reply from a company that was asked', async () => {
  const fake = store({ id: 'p1', name: 'Coolpoint Service' });
  const result = await handleIngest(
    { requestId: REQUEST, from: ' Service@Coolpoint.example ', text: '$230 flat.' },
    fake,
  );
  expect(result).toEqual({ ok: true, recorded: true });
  expect(fake.findCompany).toHaveBeenCalledWith(REQUEST, 'service@coolpoint.example');
  expect(fake.record).toHaveBeenCalledWith(
    expect.objectContaining({
      providerId: 'p1',
      priceCents: 23000,
      title: 'Coolpoint Service replied: $230',
    }),
  );
});

test('ignores a sender who was not asked', async () => {
  const fake = store(null);
  expect(
    await handleIngest({ requestId: REQUEST, from: 'x@example.com', text: '$1' }, fake),
  ).toEqual({ ok: false, error: 'unknown_sender' });
  expect(fake.record).not.toHaveBeenCalled();
});

test('rejects a malformed request', async () => {
  for (const body of [null, {}, { requestId: 'x', from: 'a@b.co', text: 'hi' }]) {
    expect(await handleIngest(body, store(null))).toEqual({ ok: false, error: 'bad_request' });
  }
});
