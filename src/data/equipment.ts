import { integrations } from '@/integrations';
import type { Frequency } from '@/integrations/types';
import type { Category, Coverage, Doc, Repair, StatusInput } from '@/logic/equipment';
import { nextOpenDue } from '@/logic/upkeep';

import { getSupabase } from './supabase';

const LOCATION = 'location:locations!equipment_location_id_org_id_fkey(name)';

export type MachineRow = StatusInput & {
  id: string;
  name: string;
  category: Category;
  locationName: string;
};

type ListRecord = {
  id: string;
  name: string;
  category: Category;
  warranty_ends_on: string | null;
  next_service_on: string | null;
  under_contract: boolean;
  location: { name: string } | null;
  problem_reports: { status: string }[];
  upkeep_tasks: {
    title: string;
    first_due: string;
    frequency: Frequency;
    needs_technician: boolean;
    removed_at: string | null;
    upkeep_exceptions: { due_on: string }[];
  }[];
};

/** `scope` comes from scopeFilter: null means every location. */
export async function listMachines(scope: string[] | null): Promise<MachineRow[]> {
  let query = getSupabase()
    .from('equipment')
    .select(
      `id, name, category, warranty_ends_on, next_service_on, under_contract, ${LOCATION},
       problem_reports!problem_reports_equipment_id_org_id_fkey(status),
       upkeep_tasks!upkeep_tasks_equipment_id_org_id_fkey(title, first_due, frequency, needs_technician,
         removed_at, upkeep_exceptions!upkeep_exceptions_task_id_org_id_fkey(due_on))`,
    )
    .order('created_at');
  if (scope) query = query.in('location_id', scope);
  const { data, error } = await query;
  if (error) throw error;
  return (data as unknown as ListRecord[]).map((row) => ({
    id: row.id,
    name: row.name,
    category: row.category,
    locationName: row.location?.name ?? '',
    hasOpenRepair: row.problem_reports.some((report) => report.status === 'open'),
    upkeep: row.upkeep_tasks
      .filter((task) => !task.needs_technician && !task.removed_at)
      .map((task) => ({
        title: task.title,
        // Moves on once a repeat is marked done or skipped.
        due: nextOpenDue(
          task.first_due,
          task.frequency,
          task.upkeep_exceptions.map((e) => e.due_on),
        ),
      })),
    nextServiceOn: row.next_service_on,
    underContract: row.under_contract,
    warrantyEndsOn: row.warranty_ends_on,
  }));
}

export type Company = { id: string; name: string; email: string };

export type Machine = {
  id: string;
  name: string;
  model: string | null;
  serial: string | null;
  area: string | null;
  locationName: string;
  priceCents: number | null;
  /** What a new one costs, and the likely next repair. Null if nobody has priced it. */
  replacementCents: number | null;
  nextRepairCents: number | null;
  repairs: (Repair & { company: Company | null })[];
  coverage: Coverage[];
  documents: Doc[];
};

type MachineRecord = {
  id: string;
  name: string;
  model: string | null;
  serial: string | null;
  area: string | null;
  price_cents: number | null;
  replacement_cents: number | null;
  next_repair_cents: number | null;
  location: { name: string } | null;
  repairs: {
    id: string;
    issue: string;
    repaired_on: string;
    total_cents: number;
    parts_cents: number | null;
    labor_cents: number | null;
    parts_warranty_until: string | null;
    company_name: string | null;
    provider: Company | null;
    invoices: { estimate_cents: number | null }[] | null;
  }[];
  coverage_items: {
    id: string;
    title: string;
    covered: boolean;
    ends_on: string | null;
    detail: string;
    position: number;
  }[];
  equipment_files: {
    id: string;
    kind: string;
    title: string | null;
    document_date: string | null;
    amount_cents: number | null;
  }[];
};

/** One machine with its history, or null if this person may not see it. */
export async function getMachine(id: string): Promise<Machine | null> {
  const { data, error } = await getSupabase()
    .from('equipment')
    .select(
      `id, name, model, serial, area, price_cents, replacement_cents, next_repair_cents, ${LOCATION},
       repairs!repairs_equipment_id_org_id_fkey(id, issue, repaired_on, total_cents, parts_cents,
         labor_cents, parts_warranty_until, company_name,
         provider:providers!repairs_provider_id_org_id_fkey(id, name, email),
         invoices!invoices_repair_id_fkey(estimate_cents)),
       coverage_items!coverage_items_equipment_id_org_id_fkey(id, title, covered, ends_on, detail, position),
       equipment_files!equipment_files_equipment_id_org_id_fkey(id, kind, title, document_date, amount_cents)`,
    )
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as unknown as MachineRecord;
  return {
    id: row.id,
    name: row.name,
    model: row.model,
    serial: row.serial,
    area: row.area,
    locationName: row.location?.name ?? '',
    priceCents: row.price_cents,
    replacementCents: row.replacement_cents,
    nextRepairCents: row.next_repair_cents,
    // Newest first.
    repairs: row.repairs
      .map((r) => ({
        id: r.id,
        issue: r.issue,
        repairedOn: r.repaired_on,
        totalCents: r.total_cents,
        partsCents: r.parts_cents,
        laborCents: r.labor_cents,
        partsWarrantyUntil: r.parts_warranty_until,
        companyName: r.provider?.name ?? r.company_name,
        company: r.provider,
        estimateCents: r.invoices?.[0]?.estimate_cents ?? null,
      }))
      .sort((a, b) => b.repairedOn.localeCompare(a.repairedOn)),
    coverage: [...row.coverage_items]
      .sort((a, b) => a.position - b.position)
      .map((c) => ({
        id: c.id,
        title: c.title,
        covered: c.covered,
        endsOn: c.ends_on,
        detail: c.detail,
      })),
    documents: row.equipment_files
      .map((f) => ({
        id: f.id,
        kind: f.kind,
        title: f.title ?? 'File',
        date: f.document_date,
        amountCents: f.amount_cents,
      }))
      // Newest first; on the same day the receipt comes before the manual.
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.kind.localeCompare(a.kind)),
  };
}

export async function getInvoiceNumber(repairId: string): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from('invoices')
    .select('invoice_number')
    .eq('repair_id', repairId)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.invoice_number ?? null;
}

/** The approved price of a repair on this machine that has no accepted invoice yet. */
export async function getBookedEstimate(equipmentId: string): Promise<number | null> {
  const db = getSupabase();
  const requests = await db
    .from('repair_requests')
    .select('chosen_quote_id')
    .eq('equipment_id', equipmentId)
    .in('status', ['approved', 'invoiced']);
  if (requests.error) throw requests.error;
  const chosen = requests.data.flatMap((r) => (r.chosen_quote_id ? [r.chosen_quote_id] : []));
  if (!chosen.length) return null;
  const quotes = await db.from('quotes').select('price_cents').in('id', chosen);
  if (quotes.error) throw quotes.error;
  return quotes.data.reduce((sum, q) => sum + (q.price_cents ?? 0), 0) || null;
}

/** Emails a company one question and keeps a copy. Admin only (the database enforces it). */
export async function emailCompany(
  orgId: string,
  company: Company,
  subject: string,
  body: string,
  kind: 'coverage_question' | 'replacement_request' = 'coverage_question',
): Promise<void> {
  const { messageId } = await integrations.sendEmail({
    requestId: null,
    to: company.email,
    subject,
    body,
    kind,
  });
  const { error } = await getSupabase().from('messages').insert({
    org_id: orgId,
    provider_id: company.id,
    direction: 'out',
    subject,
    body,
    provider_message_id: messageId,
  });
  if (error) throw error;
}

export async function getBusinessName(orgId: string): Promise<string> {
  const { data, error } = await getSupabase()
    .from('organizations')
    .select('name')
    .eq('id', orgId)
    .single();
  if (error) throw error;
  return data.name;
}
