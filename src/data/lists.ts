// Simple scoped list for the Schedule tab. M10 grows it into the real screen.
import { getSupabase } from './supabase';

export type ListRow = { id: string; title: string; locationName: string; detail?: string };

type Machine = { name: string; location_id: string; location: { name: string } | null };

const MACHINE = 'name, location_id, location:locations!equipment_location_id_org_id_fkey(name)';

/** `scope` comes from scopeFilter: null means every location. */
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
