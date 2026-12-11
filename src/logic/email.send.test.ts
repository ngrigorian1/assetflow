/** @jest-environment node */
import { createHmac } from 'node:crypto';

import {
  handleInbound,
  matchEmail,
  verifySignature,
  type Candidate,
} from '../../supabase/functions/ingest-email/inbound';
import { handleSend } from '../../supabase/functions/send-email/handler';

const REQUEST = 'f9200000-0000-4000-8000-0000000000aa';
const COMPANY = 'd0000000-0000-4000-8000-0000000000bb';

const sender = () => ({
  domain: 'mail.test',
  find: jest.fn(async (email: string) =>
    email === 'fix@co.test'
      ? { providerId: COMPANY, business: 'Maple Grill', mailbox: 'maplegrill' }
      : null,
  ),
  send: jest.fn(async () => 'sent-1'),
});

const email = {
  requestId: REQUEST,
  to: 'Fix@co.test',
  subject: 'Ice machine repair',
  body: 'Hello',
  kind: 'quote_request',
};

test('sends one email that replies come back to', async () => {
  const deps = sender();
  expect(await handleSend(email, deps)).toEqual({ status: 200, body: { messageId: 'sent-1' } });
  expect(deps.send).toHaveBeenCalledWith(
    {
      from: 'AssetFlow for Maple Grill <maplegrill@mail.test>',
      to: ['fix@co.test'],
      reply_to: 'req-0000000000aa-0000000000bb@mail.test',
      subject: 'Ice machine repair [AF-0000000000aa]',
      text: 'Hello\n\n--\nSent for Maple Grill through AssetFlow. Reply to this email.',
    },
    // The same request to the same company is only ever sent once.
    `${REQUEST}/${COMPANY}/quote_request`,
  );
});

test('only emails companies the business has saved', async () => {
  const deps = sender();
  expect((await handleSend({ ...email, to: 'else@x.test' }, deps)).status).toBe(400);
  expect((await handleSend({ ...email, subject: 'a\nBcc: x' }, deps)).status).toBe(400);
  expect(deps.send).not.toHaveBeenCalled();
});

const secret = `whsec_${Buffer.from('a secret').toString('base64')}`;
const signed = (body: string, timestamp: string) => ({
  id: 'msg_1',
  timestamp,
  signature: `v1,${createHmac('sha256', 'a secret').update(`msg_1.${timestamp}.${body}`).digest('base64')}`,
});

test('accepts only a fresh message signed with our secret', async () => {
  expect(await verifySignature(secret, signed('{}', '1000'), '{}', 1010)).toBe(true);
  expect(await verifySignature(secret, signed('{}', '1000'), '{"x":1}', 1010)).toBe(false);
  const other = `whsec_${Buffer.from('other').toString('base64')}`;
  expect(await verifySignature(other, signed('{}', '1000'), '{}', 1010)).toBe(false);
  // Replayed an hour later.
  expect(await verifySignature(secret, signed('{}', '1000'), '{}', 4600)).toBe(false);
});

const candidate: Candidate = {
  requestId: REQUEST,
  status: 'sent',
  orgId: 'o',
  locationId: 'l',
  machineName: 'Ice machine',
  companies: [{ id: COMPANY, name: 'Fixers', email: 'fix@co.test' }],
};

test('matches by reply address, then subject, then sender', () => {
  const none = { from: 'x@y.test', to: [], subject: '' };
  expect(
    matchEmail({ ...none, to: ['req-0000000000aa-0000000000bb@mail.test'] }, [candidate]),
  ).not.toBeNull();
  expect(
    matchEmail({ ...none, from: 'Fix <fix@co.test>', subject: 'Re: x [AF-0000000000aa]' }, [
      candidate,
    ]),
  ).not.toBeNull();
  expect(matchEmail({ ...none, from: 'fix@co.test' }, [candidate])).not.toBeNull();
  // Two open repairs with the same company and nothing to tell them apart.
  expect(
    matchEmail({ ...none, from: 'fix@co.test' }, [candidate, { ...candidate, requestId: 'b' }]),
  ).toBeNull();
  expect(matchEmail(none, [candidate])).toBeNull();
});

const inbox = (
  status: string,
  attachments: { filename: string; mimeType: string; data: string }[],
) => ({
  candidates: jest.fn(async () => [{ ...candidate, status }]),
  fetch: jest.fn(async () => ({ text: '$230 flat.', attachments })),
  seen: jest.fn(async () => false),
  saveMessage: jest.fn(async () => {}),
  readReply: jest.fn(async () => ({
    priceCents: 23000,
    feeText: null,
    earliestVisit: null,
    partsIncluded: 'unknown',
    terms: null,
    needsHumanReading: false,
  })),
  recordReply: jest.fn(async () => true),
  readInvoice: jest.fn(async () => ({
    invoiceNumber: '1',
    date: null,
    totalCents: 26000,
    lines: [],
  })),
  saveInvoice: jest.fn(async () => {}),
});

const event = {
  type: 'email.received',
  data: { email_id: 'e1', from: 'fix@co.test', to: [], subject: '' },
};

test('reads a reply and records the price', async () => {
  const store = inbox('sent', []);
  expect(await handleInbound(event, store)).toBe('reply');
  expect(store.recordReply).toHaveBeenCalledWith(
    expect.anything(),
    '$230 flat.',
    expect.objectContaining({ priceCents: 23000 }),
    'Fixers replied: $230',
  );
});

test('still shows a reply the AI could not read', async () => {
  const store = inbox('sent', []);
  store.readReply.mockRejectedValueOnce(new Error('down'));
  expect(await handleInbound(event, store)).toBe('reply');
  expect(store.recordReply).toHaveBeenCalledWith(
    expect.anything(),
    expect.anything(),
    expect.objectContaining({ needsHumanReading: true }),
    'Fixers replied',
  );
});

test('reads an attached invoice once the repair is booked', async () => {
  const store = inbox('approved', [{ filename: 'a.pdf', mimeType: 'application/pdf', data: '' }]);
  expect(await handleInbound(event, store)).toBe('invoice');
  expect(store.saveInvoice).toHaveBeenCalled();
});

test('does nothing twice, or for strangers', async () => {
  const store = inbox('sent', []);
  store.seen.mockResolvedValueOnce(true);
  expect(await handleInbound(event, store)).toBe('duplicate');
  expect(
    await handleInbound({ ...event, data: { ...event.data, from: 'who@x.test' } }, store),
  ).toBe('unmatched');
  expect(store.recordReply).not.toHaveBeenCalled();
});
