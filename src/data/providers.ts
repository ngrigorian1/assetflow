// Repair companies. Only admins may add or change them; the database enforces it.
import type { Company } from '@/logic/providers';
import { companyNameFromEmail } from '@/logic/providers';

import { getSupabase } from './supabase';

type Row = {
  id: string;
  name: string;
  email: string;
  source: Company['source'];
  is_usual: boolean;
  rating: number | null;
  distance_miles: number | null;
};

/** Every company, in the order they were added. */
export async function listProviders(): Promise<Company[]> {
  const db = getSupabase();
  const [companies, repairs, reviews] = await Promise.all([
    db
      .from('providers')
      .select('id, name, email, source, is_usual, rating, distance_miles')
      .order('created_at')
      .order('id'),
    db.from('repairs').select('provider_id'),
    db.from('company_reviews').select('provider_id, face, note').order('created_at'),
  ]);
  const error = companies.error ?? repairs.error ?? reviews.error;
  if (error) throw error;
  const jobs = new Map<string, number>();
  for (const { provider_id } of repairs.data ?? []) {
    jobs.set(provider_id, (jobs.get(provider_id) ?? 0) + 1);
  }
  // Oldest first, so the latest review of each company is the one kept.
  const latest = new Map((reviews.data ?? []).map((r) => [r.provider_id, r]));
  return (companies.data as Row[]).map((row) => {
    const review = latest.get(row.id);
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      source: row.source,
      isUsual: row.is_usual,
      rating: row.rating === null ? null : Number(row.rating),
      distanceMiles: row.distance_miles === null ? null : Number(row.distance_miles),
      jobs: jobs.get(row.id) ?? 0,
      review: review ? { face: review.face, note: review.note } : null,
    };
  });
}

async function findByEmail(email: string) {
  const all = await listProviders();
  return all.find((c) => c.email.toLowerCase() === email.toLowerCase());
}

async function update(id: string, change: Record<string, unknown>): Promise<void> {
  const { data, error } = await getSupabase()
    .from('providers')
    .update(change)
    .eq('id', id)
    .select('id');
  if (error) throw error;
  // Row-level security makes a forbidden update change nothing, without an error.
  if (!data.length) throw new Error('Not allowed');
}

/** Adds a company to the saved list. One already known by that email just joins the list. */
export async function addProvider(orgId: string, email: string): Promise<void> {
  const address = email.trim();
  const known = await findByEmail(address);
  if (known) return update(known.id, { source: 'saved' });
  const { error } = await getSupabase()
    .from('providers')
    .insert({ org_id: orgId, name: companyNameFromEmail(address), email: address });
  if (error) throw error;
}

/** There is only ever one usual company, so the old one is cleared first. */
export async function makeUsual(id: string): Promise<void> {
  const { error } = await getSupabase()
    .from('providers')
    .update({ is_usual: false })
    .eq('is_usual', true)
    .neq('id', id);
  if (error) throw error;
  await update(id, { is_usual: true });
}

export type NearbyCompany = {
  name: string;
  email: string;
  phone?: string;
  rating?: number;
  distanceMiles: number;
};

/** The id of a company found nearby, saving it the first time it is asked. */
export async function idForNearby(orgId: string, company: NearbyCompany): Promise<string> {
  const known = await findByEmail(company.email);
  if (known) return known.id;
  const { data, error } = await getSupabase()
    .from('providers')
    .insert({
      org_id: orgId,
      name: company.name,
      email: company.email,
      phone: company.phone ?? null,
      rating: company.rating ?? null,
      distance_miles: company.distanceMiles,
      source: 'nearby',
    })
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}
