import * as Crypto from 'expo-crypto';

import { codeFromBytes } from '@/logic/accessCode';

import { getSupabase } from './supabase';

export type Member = {
  id: string;
  name: string;
  locationName: string;
  canAddEquipment: boolean;
};

/** Loggers who still have access. Removed people are left out. */
export async function listLoggers(): Promise<Member[]> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select(
      'id, display_name, can_add_equipment, location:locations!profiles_location_id_org_id_fkey(name)',
    )
    .eq('role', 'logger')
    .eq('disabled', false)
    .order('created_at')
    .order('display_name');
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    name: row.display_name,
    locationName: (row.location as unknown as { name: string } | null)?.name ?? '',
    canAddEquipment: row.can_add_equipment,
  }));
}

async function updateLogger(id: string, change: Record<string, boolean>): Promise<void> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .update(change)
    .eq('id', id)
    .select('id');
  if (error) throw error;
  // Row-level security makes a forbidden update change nothing, without an error.
  if (!data.length) throw new Error('Not allowed');
}

export const setCanAddEquipment = (id: string, allowed: boolean) =>
  updateLogger(id, { can_add_equipment: allowed });

/** A removed person cannot sign in and sees nothing. Undo by passing false. */
export const setRemoved = (id: string, removed: boolean) => updateLogger(id, { disabled: removed });

export async function createAccessCode(
  orgId: string,
  locationId: string,
  userId: string,
): Promise<string> {
  // Try again in the unlikely case the code is already taken.
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = codeFromBytes(Crypto.getRandomBytes(32));
    if (!code) continue;
    const { error } = await getSupabase()
      .from('access_codes')
      .insert({ code, org_id: orgId, location_id: locationId, created_by: userId });
    if (!error) return code;
    if (error.code !== '23505') throw error;
  }
  throw new Error('Could not make a code');
}

/** The one address every email to repair companies is sent from. */
export async function getAssetFlowEmail(orgId: string): Promise<string> {
  const { data, error } = await getSupabase()
    .from('organizations')
    .select('assetflow_email')
    .eq('id', orgId)
    .single();
  if (error) throw error;
  return data.assetflow_email;
}
