// Demo mode's replies. Real ones arrive by email through the ingest-email function; these
// are written by the app when someone taps "DEMO: Simulate replies".
import { demoReply } from '@/logic/demoReplies';
import { formatMoney } from '@/logic/money';
import { shortFee, shortName, shortVisit } from '@/logic/offers';
import { addDays, today } from '@/logic/today';

import { getSupabase } from './supabase';

export type Arrived = { requestId: string; title: string; sub: string };

type Waiting = { providerId: string; name: string };

/** Who has not answered yet, and how many already have. */
async function recipients(requestId: string): Promise<{ waiting: Waiting[]; replied: number }> {
  const { data, error } = await getSupabase()
    .from('request_recipients')
    .select('status, provider:providers!request_recipients_provider_id_org_id_fkey(id, name)')
    .eq('request_id', requestId);
  if (error) throw error;
  const rows = data as unknown as { status: string; provider: { id: string; name: string } }[];
  return {
    waiting: rows
      .filter((r) => r.status === 'sent')
      .map((r) => ({ providerId: r.provider.id, name: r.provider.name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    replied: rows.filter((r) => r.status === 'replied').length,
  };
}

/** Saves one reply. Null if it had already arrived. */
async function deliver(
  requestId: string,
  { providerId, name }: Waiting,
  n: number,
): Promise<Arrived | null> {
  const weekday = addDays(today(), 2).toLocaleDateString('en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  });
  const { text, read } = demoReply(n, weekday);
  const title = `${shortName(name)} replied: ${formatMoney(read.priceCents!)}`;
  const sub = [shortVisit(read.earliestVisit!), shortFee(read.feeText!)].join(' · ');
  const { data, error } = await getSupabase().rpc('record_reply', {
    p_request: requestId,
    p_provider: providerId,
    p_text: text,
    p_price_cents: read.priceCents,
    p_fee: read.feeText,
    p_visit: read.earliestVisit,
    p_parts: read.partsIncluded,
    p_terms: read.terms,
    p_needs_reading: false,
    p_follow_up_answer: null,
    p_title: title,
    p_body: sub,
  });
  if (error) throw error;
  return data ? { requestId, title, sub } : null;
}

/** Every company still being waited on answers. Returns how many did. */
export async function simulateReplies(requestId: string): Promise<number> {
  const { waiting, replied } = await recipients(requestId);
  let count = 0;
  for (const [index, company] of waiting.entries()) {
    if (await deliver(requestId, company, replied + index)) count++;
  }
  return count;
}

/** Dev tools: the next reply for the most recently sent request still waiting for one. */
export async function simulateNextReply(): Promise<Arrived | null> {
  const { data, error } = await getSupabase()
    .from('repair_requests')
    .select('id')
    .in('status', ['sent', 'replied'])
    .order('sent_at', { ascending: false });
  if (error) throw error;
  for (const { id } of data) {
    const { waiting, replied } = await recipients(id);
    if (waiting[0]) return deliver(id, waiting[0], replied);
  }
  return null;
}
