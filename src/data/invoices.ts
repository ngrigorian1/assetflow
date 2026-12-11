// Invoices from companies. Only an admin can read or act on them; the database enforces it.
import { integrations } from '@/integrations';
import { demoInvoiceEmail } from '@/integrations/fixtures';
import type { Frequency } from '@/integrations/types';
import { shortDate } from '@/logic/dates';
import { guaranteeEnds, type Line } from '@/logic/invoice';
import { formatMoney } from '@/logic/money';
import { shortName } from '@/logic/offers';
import { today } from '@/logic/today';
import { nextOpenDue } from '@/logic/upkeep';

import { getSupabase } from './supabase';

export type Invoice = {
  id: string;
  requestId: string | null;
  machine: { id: string; name: string; serial: string | null; locationName: string };
  company: { id: string; name: string; email: string };
  number: string | null;
  date: string;
  totalCents: number;
  estimateCents: number | null;
  overByCents: number;
  lines: Line[];
  /** The approved quote, line by line. Empty when the quote was a single price. */
  quoteLines: Line[];
  /** The quote's guarantee wording, if any. */
  terms: string | null;
  /** Already in the machine's repair history. */
  attached: boolean;
  accepted: boolean;
};

const SELECT = `id, request_id, repair_id, invoice_number, invoice_date, total_cents,
  estimate_cents, over_by_cents, lines, decision,
  equipment:equipment!invoices_equipment_id_org_id_fkey!inner(id, name, serial, location_id,
    location:locations!equipment_location_id_org_id_fkey(name)),
  provider:providers!invoices_provider_id_org_id_fkey(id, name, email),
  request:repair_requests!invoices_request_id_fkey(
    quote:quotes!repair_requests_chosen_quote_id_fkey(lines, terms))`;

type Record = {
  id: string;
  request_id: string | null;
  repair_id: string | null;
  invoice_number: string | null;
  invoice_date: string;
  total_cents: number;
  estimate_cents: number | null;
  over_by_cents: number;
  lines: Line[];
  decision: 'open' | 'accepted' | 'asked';
  equipment: {
    id: string;
    name: string;
    serial: string | null;
    location: { name: string } | null;
  };
  provider: Invoice['company'] | null;
  request: { quote: { lines: Line[]; terms: string | null } | null } | null;
};

const toInvoice = (row: Record): Invoice => ({
  id: row.id,
  requestId: row.request_id,
  machine: {
    id: row.equipment.id,
    name: row.equipment.name,
    serial: row.equipment.serial,
    locationName: row.equipment.location?.name ?? '',
  },
  company: row.provider ?? { id: '', name: 'The company', email: '' },
  number: row.invoice_number,
  date: row.invoice_date,
  totalCents: row.total_cents,
  estimateCents: row.estimate_cents,
  overByCents: row.over_by_cents,
  lines: row.lines,
  quoteLines: row.request?.quote?.lines ?? [],
  terms: row.request?.quote?.terms ?? null,
  attached: row.repair_id !== null,
  accepted: row.decision === 'accepted',
});

/** Invoices still waiting for a decision. `scope` comes from scopeFilter. */
export async function listOpenInvoices(scope: string[] | null): Promise<Invoice[]> {
  let query = getSupabase()
    .from('invoices')
    .select(SELECT)
    .neq('decision', 'accepted')
    .order('created_at', { ascending: false });
  if (scope) query = query.in('equipment.location_id', scope);
  const { data, error } = await query;
  if (error) throw error;
  return (data as unknown as Record[]).map(toInvoice);
}

export async function getInvoice(id: string): Promise<Invoice | null> {
  const { data, error } = await getSupabase()
    .from('invoices')
    .select(SELECT)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? toInvoice(data as unknown as Record) : null;
}

/** The invoice for a repair, if one has arrived. */
export async function getInvoiceIdFor(requestId: string): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from('invoices')
    .select('id')
    .eq('request_id', requestId)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

export type Arrived = { invoiceId: string; title: string; sub: string };

/**
 * Demo only: the invoice email for a booked repair. Without a request, the most recently
 * approved one that has no invoice yet. Null if nothing is booked.
 */
export async function simulateInvoice(requestId?: string): Promise<Arrived | null> {
  let query = getSupabase()
    .from('repair_requests')
    .select(
      `id,
       equipment:equipment!repair_requests_equipment_id_org_id_fkey(name),
       quote:quotes!repair_requests_chosen_quote_id_fkey(price_cents,
         provider:providers!quotes_provider_id_org_id_fkey(name))`,
    )
    .eq('status', 'approved')
    .order('approved_at', { ascending: false })
    .limit(1);
  if (requestId) query = query.eq('id', requestId);
  const { data, error } = await query;
  if (error) throw error;
  const request = (
    data as unknown as {
      id: string;
      equipment: { name: string };
      quote: { price_cents: number; provider: { name: string } } | null;
    }[]
  )[0];
  if (!request?.quote) return null;

  const invoice = demoInvoiceEmail(request.quote.price_cents);
  const total = invoice.lines.reduce((sum, line) => sum + line.cents, 0);
  const title = `Invoice found from ${shortName(request.quote.provider.name)}`;
  const sub = `Matched to ${request.equipment.name} · ${formatMoney(total)}`;
  const result = await getSupabase().rpc('receive_invoice', {
    p_request: request.id,
    p_number: invoice.number,
    p_date: today().toISOString().slice(0, 10),
    p_lines: invoice.lines,
    p_total: total,
    p_title: title,
    p_body: sub,
  });
  if (result.error) throw result.error;
  return { invoiceId: result.data as string, title, sub };
}

/** For an upkeep visit, the repeat this invoice closes. */
async function upkeepDue(requestId: string): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from('repair_requests')
    .select(
      `task:upkeep_tasks!repair_requests_upkeep_task_id_fkey(first_due, frequency,
         exceptions:upkeep_exceptions!upkeep_exceptions_task_id_org_id_fkey(due_on))`,
    )
    .eq('id', requestId)
    .maybeSingle();
  if (error) throw error;
  const task = (
    data as unknown as {
      task: { first_due: string; frequency: Frequency; exceptions: { due_on: string }[] } | null;
    } | null
  )?.task;
  if (!task) return null;
  return nextOpenDue(
    task.first_due,
    task.frequency,
    task.exceptions.map((e) => e.due_on),
  );
}

/** Adds the repair to the machine's history (if it is not there yet) and closes it. */
export async function acceptInvoice(invoice: Invoice): Promise<void> {
  const short = shortName(invoice.company.name);
  const demo = demoInvoiceEmail(invoice.estimateCents ?? 0);
  const parts = invoice.lines
    .filter((l) => /parts/i.test(l.label))
    .reduce((sum, l) => sum + l.cents, 0);
  const document = invoice.number ? `Invoice #${invoice.number}, ${short}` : `Invoice, ${short}`;
  const { error } = await getSupabase().rpc('accept_invoice', {
    p_invoice: invoice.id,
    p_issue: invoice.number === demo.number ? demo.issue : `Repair by ${short}`,
    p_parts: parts,
    p_labor: invoice.totalCents - parts,
    p_document_title: document,
    // Only a quote that came with terms adds anything to "Warranty and coverage".
    p_coverage_title: invoice.terms ? `${short} repair, ${shortDate(invoice.date)}` : null,
    p_coverage_detail: invoice.terms
      ? `${invoice.terms.replace(/\.$/, '')} · from ${document.split(',')[0]}`
      : null,
    p_coverage_ends: guaranteeEnds(invoice.terms, invoice.date),
    p_upkeep_due: invoice.requestId ? await upkeepDue(invoice.requestId) : null,
    p_review_title: `How was ${short}?`,
    p_review_body: 'Rate the visit so you remember next time',
  });
  if (error) throw error;
}

/** Emails the company one question about their invoice. It stays flagged until accepted. */
export async function askAboutInvoice(
  orgId: string,
  invoice: Invoice,
  question: string,
): Promise<void> {
  const subject = `${invoice.machine.name} invoice${invoice.number ? ` #${invoice.number}` : ''}`;
  const { messageId } = await integrations.sendEmail({
    requestId: invoice.requestId,
    to: invoice.company.email,
    subject,
    body: question,
    kind: 'invoice_question',
  });
  const db = getSupabase();
  const saved = await db.from('messages').insert({
    org_id: orgId,
    request_id: invoice.requestId,
    provider_id: invoice.company.id,
    direction: 'out',
    subject,
    body: question,
    provider_message_id: messageId,
  });
  if (saved.error) throw saved.error;
  const marked = await db.from('invoices').update({ decision: 'asked' }).eq('id', invoice.id);
  if (marked.error) throw marked.error;
}
