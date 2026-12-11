// A real email arriving through Resend (INTEGRATIONS 4.2): check it really is from Resend,
// work out which repair it belongs to, read it, and save it. No Deno imports, so Jest can
// test it.

const TOLERANCE_SECONDS = 5 * 60;

const bytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

/** Resend signs "id.timestamp.body" with the webhook secret (the Svix scheme). */
export async function verifySignature(
  secret: string,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  body: string,
  nowSeconds: number,
): Promise<boolean> {
  const { id, timestamp, signature } = headers;
  if (!secret || !id || !timestamp || !signature) return false;
  // An old message sent again is refused.
  if (!(Math.abs(nowSeconds - Number(timestamp)) <= TOLERANCE_SECONDS)) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    bytes(secret.replace(/^whsec_/, '')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const signed = new TextEncoder().encode(`${id}.${timestamp}.${body}`);
  for (const part of signature.split(' ')) {
    const [version, value] = part.split(',');
    if (version !== 'v1' || !value) continue;
    try {
      if (await crypto.subtle.verify('HMAC', key, bytes(value), signed)) return true;
    } catch {
      // Not base64: try the next one.
    }
  }
  return false;
}

/** A request that could be waiting for this email. */
export type Candidate = {
  requestId: string;
  status: string;
  orgId: string;
  locationId: string;
  machineName: string;
  companies: { id: string; name: string; email: string }[];
};

export type Match = { request: Candidate; company: Candidate['companies'][number] };

const shortId = (id: string) => id.replaceAll('-', '').slice(-12).toLowerCase();

/** First the reply address, then the subject tag, then a sender with only one open repair. */
export function matchEmail(
  email: { from: string; to: string[]; subject: string },
  candidates: Candidate[],
): Match | null {
  const sender = (/<([^>]+)>/.exec(email.from)?.[1] ?? email.from).trim().toLowerCase();
  const fromThem = (c: { email: string }) => c.email.toLowerCase() === sender;

  for (const address of email.to) {
    const token = /req-([0-9a-f]{12})-([0-9a-f]{12})@/i.exec(address);
    if (!token) continue;
    const request = candidates.find((c) => shortId(c.requestId) === token[1]!.toLowerCase());
    const company = request?.companies.find((c) => shortId(c.id) === token[2]!.toLowerCase());
    if (request && company) return { request, company };
  }

  const tag = /\[AF-([0-9a-f]{12})\]/i.exec(email.subject)?.[1]?.toLowerCase();
  const tagged = tag ? candidates.find((c) => shortId(c.requestId) === tag) : undefined;
  const taggedCompany = tagged?.companies.find(fromThem);
  if (tagged && taggedCompany) return { request: tagged, company: taggedCompany };

  const theirs = candidates.filter((c) => c.companies.some(fromThem));
  return theirs.length === 1
    ? { request: theirs[0]!, company: theirs[0]!.companies.find(fromThem)! }
    : null;
}

export type Attachment = { filename: string; mimeType: string; data: string };

export type Reply = {
  priceCents: number | null;
  feeText: string | null;
  earliestVisit: string | null;
  partsIncluded: string;
  terms: string | null;
  needsHumanReading: boolean;
};

export type Bill = {
  invoiceNumber: string | null;
  date: string | null;
  totalCents: number | null;
  lines: { label: string; amountCents: number }[];
};

export type InboundStore = {
  candidates(): Promise<Candidate[]>;
  /** The body and the PDF or photo attachments. */
  fetch(emailId: string): Promise<{ text: string; attachments: Attachment[] }>;
  /** True if this email was already saved. */
  seen(emailId: string): Promise<boolean>;
  saveMessage(match: Match, text: string, emailId: string): Promise<void>;
  readReply(text: string, machineName: string): Promise<Reply>;
  /** False if this company had already answered. */
  recordReply(match: Match, text: string, reply: Reply, title: string): Promise<boolean>;
  readInvoice(file: Attachment): Promise<Bill>;
  saveInvoice(match: Match, bill: Bill, file: Attachment, title: string): Promise<void>;
};

export type InboundResult = 'ignored' | 'unmatched' | 'duplicate' | 'reply' | 'invoice' | 'saved';

const money = (cents: number) =>
  `$${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

export async function handleInbound(event: unknown, store: InboundStore): Promise<InboundResult> {
  const { type, data } = (event ?? {}) as { type?: string; data?: Record<string, unknown> };
  if (type !== 'email.received' || typeof data?.email_id !== 'string') return 'ignored';
  const emailId = data.email_id;
  const list = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);
  const match = matchEmail(
    {
      from: String(data.from ?? ''),
      to: [...list(data.to), ...list(data.received_for)],
      subject: String(data.subject ?? ''),
    },
    await store.candidates(),
  );
  if (!match) return 'unmatched';
  if (await store.seen(emailId)) return 'duplicate';

  const email = await store.fetch(emailId);
  const text = email.text.trim().slice(0, 20_000) || '(No message text.)';
  const { request, company } = match;

  // After a booking, a file from the company is the invoice.
  const file = email.attachments[0];
  if (request.status === 'approved' && file) {
    const bill = await store.readInvoice(file);
    if (bill.totalCents !== null) {
      await store.saveInvoice(match, bill, file, `Invoice found from ${company.name}`);
      await store.saveMessage(match, text, emailId);
      return 'invoice';
    }
  }

  if (request.status === 'sent' || request.status === 'replied') {
    // If the reader fails, the email still shows up for a person to read.
    const reply = await store.readReply(text, request.machineName).catch((): Reply => ({
      priceCents: null,
      feeText: null,
      earliestVisit: null,
      partsIncluded: 'unknown',
      terms: null,
      needsHumanReading: true,
    }));
    const title =
      reply.priceCents === null
        ? `${company.name} replied`
        : `${company.name} replied: ${money(reply.priceCents)}`;
    if (await store.recordReply(match, text, reply, title)) return 'reply';
  }

  await store.saveMessage(match, text, emailId);
  return 'saved';
}
