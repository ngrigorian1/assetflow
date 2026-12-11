// Simple scoped lists for the tabs. M4, M6 and M10 grow these into the real screens.
import { getSupabase } from './supabase';

export type ListRow = { id: string; title: string; locationName: string; detail?: string };

type Machine = { name: string; location_id: string; location: { name: string } | null };

const MACHINE = 'name, location_id, location:locations!equipment_location_id_org_id_fkey(name)';

/** `scope` comes from scopeFilter: null means every location. */
export async function listEquipment(scope: string[] | null): Promise<ListRow[]> {
  let query = getSupabase().from('equipment').select(`id, ${MACHINE}`).order('created_at');
  if (scope) query = query.in('location_id', scope);
  const { data, error } = await query;
  if (error) throw error;
  return (data as unknown as (Machine & { id: string })[]).map((row) => ({
    id: row.id,
    title: row.name,
    locationName: row.location?.name ?? '',
  }));
}

/** Machines with a problem reported and still open. */
export async function listOpenRepairs(scope: string[] | null): Promise<ListRow[]> {
  let query = getSupabase()
    .from('problem_reports')
    .select(`id, equipment:equipment!problem_reports_equipment_id_org_id_fkey(${MACHINE})`)
    .eq('status', 'open')
    .order('created_at', { ascending: false });
  if (scope) query = query.in('location_id', scope);
  const { data, error } = await query;
  if (error) throw error;
  return (data as unknown as { id: string; equipment: Machine }[]).map((row) => ({
    id: row.id,
    title: row.equipment.name,
    locationName: row.equipment.location?.name ?? '',
  }));
}

export async function listUpkeep(scope: string[] | null): Promise<ListRow[]> {
  let query = getSupabase()
    .from('upkeep_tasks')
    .select(`id, title, equipment:equipment!inner(${MACHINE})`)
    .is('removed_at', null)
    .order('first_due');
  if (scope) query = query.in('equipment.location_id', scope);
  const { data, error } = await query;
  if (error) throw error;
  return (data as unknown as { id: string; title: string; equipment: Machine }[]).map((row) => ({
    id: row.id,
    title: row.title,
    detail: row.equipment.name,
    locationName: row.equipment.location?.name ?? '',
  }));
}
