// Demo replies. Real ones arrive by email through the ingest-email function (M13); until
// then the demo companies "answer" a few seconds after the request is sent, and the
// "Simulate reply" dev button delivers the next one by hand.
import { integrations } from '@/integrations';
import { demoReplyEmails, type DemoReply } from '@/integrations/fixtures';
import { formatMoney } from '@/logic/money';
import { shortFee, shortName, shortVisit } from '@/logic/offers';
import { addDays, today } from '@/logic/today';

import { getSupabase } from './supabase';

const replies = () =>
  demoReplyEmails(
    addDays(today(), 2).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }),
  );

export type Arrived = { requestId: string; title: string; sub: string };

type Waiting = { providerId: string; name: string; reply: DemoReply };

/** Demo companies on this request that have not answered, in the order they would. */
async function stillToReply(requestId: string): Promise<Waiting[]> {
  const { data, error } = await getSupabase()
    .from('request_recipients')
    .select('provider:providers!request_recipients_provider_id_org_id_fkey(id, name, email)')
    .eq('request_id', requestId)
    .eq('status', 'sent');
  if (error) throw error;
  const asked = (
    data as unknown as { provider: { id: string; name: string; email: string } }[]
  ).map((r) => r.provider);
  return replies().flatMap((reply) => {
    const company = asked.find((c) => c.email.toLowerCase() === reply.email);
    return company ? [{ providerId: company.id, name: company.name, reply }] : [];
  });
}

/** Reads one reply and saves it. Null if it had already arrived. */
async function deliver(
  requestId: string,
  { providerId, name, reply }: Waiting,
): Promise<Arrived | null> {
  const read = await integrations.readEmailReply(reply.text, { requestId, machineName: '' });
  const title =
    read.priceCents === null
      ? `${shortName(name)} replied`
      : `${shortName(name)} replied: ${formatMoney(read.priceCents)}`;
  const sub =
    [
      read.earliestVisit ? shortVisit(read.earliestVisit) : null,
      read.feeText ? shortFee(read.feeText) : null,
    ]
      .filter(Boolean)
      .join(' · ') || 'Read the email.';
  const { data, error } = await getSupabase().rpc('record_reply', {
    p_request: requestId,
    p_provider: providerId,
    p_text: reply.text,
    p_price_cents: read.priceCents,
    p_fee: read.feeText,
    p_visit: read.earliestVisit,
    p_parts: read.partsIncluded,
    p_terms: read.terms,
    p_needs_reading: read.needsHumanReading,
    p_follow_up_answer: reply.followUp,
    p_title: title,
    p_body: sub,
  });
  if (error) throw error;
  return data ? { requestId, title, sub } : null;
}

/** The next reply for the most recently sent request that is still waiting for one. */
export async function simulateNextReply(): Promise<Arrived | null> {
  const { data, error } = await getSupabase()
    .from('repair_requests')
    .select('id')
    .in('status', ['sent', 'replied'])
    .order('sent_at', { ascending: false });
  if (error) throw error;
  for (const { id } of data) {
    const [next] = await stillToReply(id);
    if (next) return deliver(id, next);
  }
  return null;
}

/** Demo mode: the replies trickle in after sending, while the app stays open. */
export async function scheduleDemoReplies(
  requestId: string,
  onArrive: (arrived: Arrived) => void,
): Promise<void> {
  if (process.env.EXPO_PUBLIC_DEMO !== '1') return;
  for (const waiting of await stillToReply(requestId)) {
    setTimeout(() => {
      deliver(requestId, waiting)
        .then((arrived) => arrived && onArrive(arrived))
        // The dev button can deliver it again.
        .catch(() => {});
    }, waiting.reply.afterMs);
  }
}
