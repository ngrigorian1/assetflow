// What happened, for this person. The database only hands over their own.
import type { Notification } from '@/logic/notifications';

import { getSupabase } from './supabase';

const NEWEST = 50;

/** Newest first. */
export async function listNotifications(): Promise<Notification[]> {
  const db = getSupabase();
  const { data, error } = await db
    .from('notifications')
    .select('id, kind, title, body, ref_type, ref_id, location_id, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(NEWEST);
  if (error) throw error;
  const reports = data.filter((n) => n.ref_type === 'problem_report').map((n) => n.ref_id);
  const sent = new Map<string, string>();
  if (reports.length) {
    const requests = await db
      .from('repair_requests')
      .select('id, report_id')
      .in('report_id', reports)
      .neq('status', 'draft');
    if (requests.error) throw requests.error;
    for (const r of requests.data) sent.set(r.report_id, r.id);
  }
  return data.map((n) => ({
    id: n.id,
    kind: n.kind,
    title: n.title,
    body: n.body,
    refType: n.ref_type,
    refId: n.ref_id,
    locationId: n.location_id,
    read: n.read_at !== null,
    createdAt: n.created_at,
    requestId: sent.get(n.ref_id) ?? null,
  }));
}

export async function markRead(id: string): Promise<void> {
  const { error } = await getSupabase()
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}
