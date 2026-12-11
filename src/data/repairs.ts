// Finished repairs, paper invoices, and what the admin thought of each visit.
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';

import type { Context } from '@/logic/capture';
import type { PastRecord } from '@/logic/pastCompanies';

import { getSupabase } from './supabase';

export type DoneRepair = {
  id: string;
  issue: string;
  repairedOn: string;
  totalCents: number;
  machineId: string;
  machineName: string;
};

/** Newest first. `scope` comes from scopeFilter: null means every location. */
export async function listDoneRepairs(scope: string[] | null): Promise<DoneRepair[]> {
  let query = getSupabase()
    .from('repairs')
    .select(
      `id, issue, repaired_on, total_cents,
       equipment:equipment!repairs_equipment_id_org_id_fkey!inner(id, name, location_id)`,
    )
    .order('repaired_on', { ascending: false })
    .order('created_at', { ascending: false });
  if (scope) query = query.in('equipment.location_id', scope);
  const { data, error } = await query;
  if (error) throw error;
  type Record = {
    id: string;
    issue: string;
    repaired_on: string;
    total_cents: number;
    equipment: { id: string; name: string };
  };
  return (data as unknown as Record[]).map((row) => ({
    id: row.id,
    issue: row.issue,
    repairedOn: row.repaired_on,
    totalCents: row.total_cents,
    machineId: row.equipment.id,
    machineName: row.equipment.name,
  }));
}

export type NewRepair = {
  orgId: string;
  machineId: string;
  issue: string;
  company: string;
  date: string;
  totalCents: number;
  partsCents: number | null;
  laborCents: number | null;
  note: string;
  source: 'photo' | 'manual';
  photo: Context | null;
};

/** Saves a paper invoice, with its photo if there is one. */
export async function logRepair(input: NewRepair): Promise<void> {
  const db = getSupabase();
  const id = Crypto.randomUUID();
  let path: string | null = null;
  if (input.photo) {
    const machine = await db
      .from('equipment')
      .select('location_id')
      .eq('id', input.machineId)
      .single();
    if (machine.error) throw machine.error;
    // The folder decides who may read the file: {organization}/{location}/{name}.
    path = `${input.orgId}/${machine.data.location_id}/repair-${id}.jpg`;
    const bytes = await new File(input.photo.uri).bytes();
    const { error } = await db.storage
      .from('equipment-files')
      .upload(path, bytes.buffer as ArrayBuffer, { contentType: input.photo.mimeType });
    if (error) throw error;
  }
  const { error } = await db.rpc('log_repair', {
    p_id: id,
    p_equipment: input.machineId,
    p_issue: input.issue,
    p_company: input.company,
    p_date: input.date,
    p_total: input.totalCents,
    p_parts: input.partsCents,
    p_labor: input.laborCents,
    p_note: input.note,
    p_source: input.source,
    p_file_path: path,
  });
  if (error) throw error;
}

export type ReviewDue = {
  requestId: string;
  providerId: string;
  company: string;
  machineName: string;
  locationName: string;
  /** When the work was done. */
  date: string | null;
};

const REVIEW_SELECT = `id, review_skipped_at,
  equipment:equipment!repair_requests_equipment_id_org_id_fkey!inner(name, location_id,
    location:locations!equipment_location_id_org_id_fkey(name)),
  quote:quotes!repair_requests_chosen_quote_id_fkey(provider_id,
    provider:providers!quotes_provider_id_org_id_fkey(name)),
  reviews:company_reviews!company_reviews_repair_request_id_fkey(id),
  repairs!repairs_request_id_fkey(repaired_on)`;

type ReviewRecord = {
  id: string;
  review_skipped_at: string | null;
  equipment: { name: string; location: { name: string } | null };
  quote: { provider_id: string; provider: { name: string } } | null;
  reviews: { id: string }[];
  repairs: { repaired_on: string }[];
};

const toReview = (row: ReviewRecord): ReviewDue | null =>
  row.quote
    ? {
        requestId: row.id,
        providerId: row.quote.provider_id,
        company: row.quote.provider.name,
        machineName: row.equipment.name,
        locationName: row.equipment.location?.name ?? '',
        date: row.repairs[0]?.repaired_on ?? null,
      }
    : null;

/** Finished repairs nobody has rated or skipped: once per repair. */
export async function listReviewsDue(scope: string[] | null): Promise<ReviewDue[]> {
  let query = getSupabase()
    .from('repair_requests')
    .select(REVIEW_SELECT)
    .eq('status', 'fixed')
    .is('review_skipped_at', null);
  if (scope) query = query.in('equipment.location_id', scope);
  const { data, error } = await query;
  if (error) throw error;
  return (data as unknown as ReviewRecord[])
    .filter((row) => !row.reviews.length)
    .flatMap((row) => toReview(row) ?? []);
}

export async function getReviewTarget(requestId: string): Promise<ReviewDue | null> {
  const { data, error } = await getSupabase()
    .from('repair_requests')
    .select(REVIEW_SELECT)
    .eq('id', requestId)
    .maybeSingle();
  if (error) throw error;
  return data ? toReview(data as unknown as ReviewRecord) : null;
}

export async function saveReview(
  orgId: string,
  target: ReviewDue,
  face: number,
  note: string,
): Promise<void> {
  const { error } = await getSupabase()
    .from('company_reviews')
    .insert({
      org_id: orgId,
      provider_id: target.providerId,
      repair_request_id: target.requestId,
      face,
      note: note.trim() || null,
    });
  if (error) throw error;
}

/** Hides the card for this repair. Writes no review. */
export async function skipReview(requestId: string): Promise<void> {
  const { error } = await getSupabase()
    .from('repair_requests')
    .update({ review_skipped_at: new Date().toISOString() })
    .eq('id', requestId);
  if (error) throw error;
}

/** Every company with its jobs and reviews, for "Companies we have used". */
export async function listCompanyHistory(): Promise<PastRecord[]> {
  const db = getSupabase();
  const [companies, reviews] = await Promise.all([
    db.from('providers').select(
      `id, name, email, phone,
       repairs!repairs_provider_id_org_id_fkey(repaired_on,
         equipment:equipment!repairs_equipment_id_org_id_fkey(name))`,
    ),
    db.from('company_reviews').select('provider_id, face, note').order('created_at'),
  ]);
  const error = companies.error ?? reviews.error;
  if (error) throw error;
  // Oldest first, so the latest review of each company is the one kept.
  const latest = new Map((reviews.data ?? []).map((r) => [r.provider_id, r]));
  type Record = {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    repairs: { repaired_on: string; equipment: { name: string } }[];
  };
  return (companies.data as unknown as Record[]).map((c) => {
    const review = latest.get(c.id);
    return {
      id: c.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      jobs: c.repairs.map((r) => ({ date: r.repaired_on, machine: r.equipment.name })),
      review: review ? { face: review.face, note: review.note } : null,
    };
  });
}
