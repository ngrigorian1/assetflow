import { getSupabase } from './supabase';

export type Location = { id: string; name: string; address: string };

/** Every location this person may see (the database limits a logger to their own). */
export async function listLocations(): Promise<Location[]> {
  const { data, error } = await getSupabase()
    .from('locations')
    .select('id, name, address')
    .order('created_at');
  if (error) throw error;
  return data;
}

export class DuplicateLocationError extends Error {}

export async function addLocation(orgId: string, name: string, address: string): Promise<Location> {
  const { data, error } = await getSupabase()
    .from('locations')
    .insert({ org_id: orgId, name: name.trim(), address: address.trim() })
    .select('id, name, address')
    .single();
  // 23505: the database already has this name (it ignores capitals).
  if (error?.code === '23505') throw new DuplicateLocationError();
  if (error) throw error;
  return data;
}
