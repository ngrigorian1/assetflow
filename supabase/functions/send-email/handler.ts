// One email to one repair company (INTEGRATIONS 4.1). No Deno imports, so Jest can test it.

export type Recipient = {
  providerId: string;
  business: string;
  /** The part before the @ of the business's AssetFlow address. */
  mailbox: string;
};

export type Message = {
  from: string;
  to: string[];
  reply_to: string;
  subject: string;
  text: string;
};

export type SendDeps = {
  /** The company with this address, as the caller may see it. Null if there is none. */
  find(email: string): Promise<Recipient | null>;
  /** Hands the email to the mail service and returns its id. */
  send(message: Message, idempotencyKey: string | null): Promise<string>;
  /** The domain that sends and receives. A server secret. */
  domain: string;
};

export type SendResult = { status: number; body: unknown };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS = [
  'quote_request',
  'upkeep_request',
  'invoice_question',
  'coverage_question',
  'replacement_request',
  'booking_confirmation',
  'decline',
];
/** These go once per company per request, however often the button is pressed. */
const ONCE = ['quote_request', 'upkeep_request'];

/** The end of an id: short enough for an email address, still unique in practice. */
export const shortId = (id: string) => id.replaceAll('-', '').slice(-12).toLowerCase();

export async function handleSend(input: unknown, deps: SendDeps): Promise<SendResult> {
  const { requestId, to, subject, body, kind } = (input ?? {}) as Record<string, unknown>;
  if (
    !(requestId === null || (typeof requestId === 'string' && UUID.test(requestId))) ||
    typeof to !== 'string' ||
    typeof subject !== 'string' ||
    !subject.trim() ||
    /[\r\n]/.test(subject) ||
    typeof body !== 'string' ||
    !body.trim() ||
    body.length > 20_000 ||
    typeof kind !== 'string' ||
    !KINDS.includes(kind)
  ) {
    return { status: 400, body: { error: 'bad_request' } };
  }
  const email = to.trim().toLowerCase();
  // Only companies this business has saved: this is not a way to email anyone.
  const company = await deps.find(email);
  if (!company) return { status: 400, body: { error: 'unknown_company' } };

  const address = (mailbox: string) => `${mailbox}@${deps.domain}`;
  const replyTo = requestId
    ? address(`req-${shortId(requestId)}-${shortId(company.providerId)}`)
    : address(company.mailbox);
  const name = company.business.replace(/[<>"\r\n]/g, '');
  const messageId = await deps.send(
    {
      from: `AssetFlow for ${name} <${address(company.mailbox)}>`,
      to: [email],
      reply_to: replyTo,
      subject: requestId ? `${subject.trim()} [AF-${shortId(requestId)}]` : subject.trim(),
      text: `${body}\n\n--\nSent for ${name} through AssetFlow. Reply to this email.`,
    },
    requestId && ONCE.includes(kind) ? `${requestId}/${company.providerId}/${kind}` : null,
  );
  return { status: 200, body: { messageId } };
}
