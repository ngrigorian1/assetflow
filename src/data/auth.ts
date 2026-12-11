// Everything that talks to Supabase about accounts.
import { FunctionsFetchError } from '@supabase/supabase-js';

import {
  AUTH_ERRORS,
  AuthError,
  normalizeUsername,
  usernameToEmail,
  type AuthErrorCode,
  type JoinForm,
} from '@/logic/auth';
import type { Role } from '@/logic/devTools';

import { getSupabase } from './supabase';

export type Profile = {
  id: string;
  orgId: string;
  role: Role;
  name: string;
  username: string;
  locationId: string | null;
  locationName: string | null;
  canAddEquipment: boolean;
};

export type CodePreview = { locationName: string; addedBy: string };

/** The signed-in person's profile. Null means they no longer have access. */
export async function loadProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select(
      'id, org_id, role, display_name, username, location_id, can_add_equipment, disabled, location:locations!profiles_location_id_org_id_fkey(name)',
    )
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new AuthError('offline');
  // The database hides every row from a removed person, their own included.
  if (!data || data.disabled) return null;
  return {
    id: data.id,
    orgId: data.org_id,
    role: data.role,
    name: data.display_name,
    username: data.username,
    locationId: data.location_id,
    locationName: (data.location as unknown as { name: string } | null)?.name ?? null,
    canAddEquipment: data.role === 'admin' || data.can_add_equipment,
  };
}

export async function signInWithUsername(username: string, password: string): Promise<Profile> {
  if (!normalizeUsername(username) || !password) throw new AuthError('missing_login');
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(username),
    password,
  });
  if (error) throw new AuthError(error.status === 400 ? 'wrong_login' : 'offline');
  const profile = await loadProfile(data.user.id);
  if (!profile) {
    await signOut();
    throw new AuthError('no_access');
  }
  return profile;
}

/** Signs this phone out. Works with no connection. */
export async function signOut(): Promise<void> {
  await getSupabase().auth.signOut({ scope: 'local' });
}

type JoinResponse = { ok: boolean; error?: string; locationName?: string; addedBy?: string };

async function callJoin(body: Record<string, string>): Promise<JoinResponse> {
  const { data, error } = await getSupabase().functions.invoke<JoinResponse>('join', { body });
  if (error || !data) {
    if (!(error instanceof FunctionsFetchError)) {
      console.warn('The join function did not answer. Is it deployed? (npm run deploy:functions)');
    }
    throw new AuthError('offline');
  }
  if (!data.ok) {
    throw new AuthError(
      data.error && data.error in AUTH_ERRORS ? (data.error as AuthErrorCode) : 'offline',
    );
  }
  return data;
}

/** Looks up an access code before the account is created. */
export async function checkAccessCode(code: string): Promise<CodePreview> {
  const { locationName = '', addedBy = '' } = await callJoin({ action: 'check', code });
  return { locationName, addedBy };
}

export async function createAccount(form: JoinForm): Promise<void> {
  await callJoin({
    action: 'redeem',
    code: form.code,
    name: form.name.trim(),
    username: normalizeUsername(form.username),
    password: form.password,
  });
}
