// A company's reply to a repair request. The reader here is a stand-in that only finds a
// price; M13 replaces it with the AI reader and checks the email provider's signature.
// No Deno imports, so Jest can test it.

export type ReplyStore = {
  /** The company with this address among those the request was sent to. */
  findCompany(requestId: string, email: string): Promise<{ id: string; name: string } | null>;
  /** False if this company had already answered. */
  record(reply: {
    requestId: string;
    providerId: string;
    text: string;
    priceCents: number | null;
    title: string;
    body: string;
  }): Promise<boolean>;
};

export type IngestResult =
  { ok: true; recorded: boolean } | { ok: false; error: 'bad_request' | 'unknown_sender' };

/** The first dollar amount in the email, in cents. Null means a person has to read it. */
export function findPriceCents(text: string): number | null {
  const found = /\$\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{2}))?/.exec(text);
  if (!found) return null;
  return Number(found[1]!.replaceAll(',', '')) * 100 + Number(found[2] ?? 0);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_LENGTH = 20_000;

export async function handleIngest(input: unknown, store: ReplyStore): Promise<IngestResult> {
  const { requestId, from, text } = (input ?? {}) as Record<string, unknown>;
  if (
    typeof requestId !== 'string' ||
    !UUID.test(requestId) ||
    typeof from !== 'string' ||
    typeof text !== 'string' ||
    !text.trim() ||
    text.length > MAX_LENGTH
  ) {
    return { ok: false, error: 'bad_request' };
  }
  const company = await store.findCompany(requestId, from.trim().toLowerCase());
  if (!company) return { ok: false, error: 'unknown_sender' };

  const priceCents = findPriceCents(text);
  const price = priceCents === null ? null : `$${(priceCents / 100).toLocaleString('en-US')}`;
  const recorded = await store.record({
    requestId,
    providerId: company.id,
    text: text.trim(),
    priceCents,
    title: price ? `${company.name} replied: ${price}` : `${company.name} replied`,
    body: 'Read the email.',
  });
  return { ok: true, recorded };
}
