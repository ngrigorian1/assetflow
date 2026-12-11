// Asking companies for service: what the request is about, and sending it.
import * as Crypto from 'expo-crypto';

import type { MachineKind, Symptom } from '@/integrations/types';

import type { Profile } from './auth';
import { deliverEmail, pretendEmail } from './email';
import { idForNearby, type NearbyCompany } from './providers';
import { getPersonName, getReport } from './reports';
import { getSupabase } from './supabase';
import { getAssetFlowEmail } from './team';

export type ServiceJob = {
  /** The problem report's id, or the upkeep task's. */
  sourceId: string;
  machine: {
    id: string;
    name: string;
    kind: MachineKind;
    model: string | null;
    serial: string | null;
    locationName: string;
    locationAddress: string;
    repairCount: number;
    lastRepairOn: string | null;
  };
  /** The AssetFlow address the emails come from. */
  from: string;
} & (
  | {
      kind: 'repair';
      symptom: Symptom;
      detail: string | null;
      completedSteps: string[];
      /** Who did the steps, when it was not the person asking. */
      stepsBy: string | null;
    }
  | { kind: 'upkeep'; title: string }
);

async function repairJob(id: string, profile: Profile): Promise<ServiceJob | null> {
  const report = await getReport(id);
  if (!report) return null;
  const [stepsBy, from] = await Promise.all([
    report.reportedBy === profile.id ? null : getPersonName(report.reportedBy),
    getAssetFlowEmail(profile.orgId),
  ]);
  const { history, ...machine } = report.machine;
  return {
    kind: 'repair',
    sourceId: report.id,
    machine: { ...machine, lastRepairOn: history[0]?.slice(0, 10) ?? null },
    from,
    symptom: report.symptom,
    detail: report.detail,
    completedSteps: report.steps.filter((s) => s.done).map((s) => s.tried ?? s.title),
    stepsBy,
  };
}

async function upkeepJob(id: string, profile: Profile): Promise<ServiceJob | null> {
  const { data, error } = await getSupabase()
    .from('upkeep_tasks')
    .select(
      `id, title, equipment:equipment!upkeep_tasks_equipment_id_org_id_fkey(id, name, kind, model,
         serial, location:locations!equipment_location_id_org_id_fkey(name, address),
         repairs!repairs_equipment_id_org_id_fkey(repaired_on))`,
    )
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  type Record = {
    id: string;
    title: string;
    equipment: {
      id: string;
      name: string;
      kind: MachineKind;
      model: string | null;
      serial: string | null;
      location: { name: string; address: string | null } | null;
      repairs: { repaired_on: string }[];
    };
  };
  const row = data as unknown as Record;
  const { location, repairs, ...machine } = row.equipment;
  return {
    kind: 'upkeep',
    sourceId: row.id,
    title: row.title,
    machine: {
      ...machine,
      locationName: location?.name ?? '',
      locationAddress: location?.address ?? '',
      repairCount: repairs.length,
      lastRepairOn:
        repairs
          .map((r) => r.repaired_on)
          .sort()
          .at(-1) ?? null,
    },
    from: await getAssetFlowEmail(profile.orgId),
  };
}

/** Null if this person may not see it. */
export const getServiceJob = (id: string, upkeep: boolean, profile: Profile) =>
  upkeep ? upkeepJob(id, profile) : repairJob(id, profile);

/** A saved company has an id; one just found nearby gets it when the email is sent. */
export type Recipient = { name: string; email: string } & (
  { id: string } | { id?: undefined; found: NearbyCompany }
);

export type Outgoing = {
  orgId: string;
  job: ServiceJob;
  neededBy: string | null;
  subject: string;
  body: string;
  to: Recipient[];
};

const IN_PROGRESS = ['draft', 'sent', 'replied', 'approved'];

/**
 * Emails each company separately and records it. Returns the names that did not get it;
 * the request stays a draft until everyone has, and trying again only emails the rest.
 */
export async function sendRequest(
  { orgId, job, neededBy, subject, body, to }: Outgoing,
  onSending: (index: number) => Promise<void> | void,
  /** Demo mode's "Simulate sending emails": everything is recorded, nothing leaves. */
  { simulate = false } = {},
): Promise<{ requestId: string; failed: string[] }> {
  const db = getSupabase();
  const sourceColumn = job.kind === 'repair' ? 'report_id' : 'upkeep_task_id';

  const existing = await db
    .from('repair_requests')
    .select('id, status')
    .eq(sourceColumn, job.sourceId)
    .in('status', IN_PROGRESS)
    .maybeSingle();
  if (existing.error) throw existing.error;
  // Already sent, for example from another phone. Never email twice.
  if (existing.data && existing.data.status !== 'draft') {
    return { requestId: existing.data.id, failed: [] };
  }

  const requestId: string = existing.data?.id ?? Crypto.randomUUID();
  const details = { needed_by: neededBy, email_subject: subject, email_body: body };
  const saved = existing.data
    ? await db.from('repair_requests').update(details).eq('id', requestId)
    : await db.from('repair_requests').insert({
        ...details,
        id: requestId,
        org_id: orgId,
        equipment_id: job.machine.id,
        [sourceColumn]: job.sourceId,
      });
  if (saved.error) throw saved.error;

  const companies = await Promise.all(
    to.map(async (company) => ({
      ...company,
      providerId: company.id ?? (await idForNearby(orgId, company.found)),
    })),
  );

  const earlier = await db
    .from('messages')
    .select('provider_id')
    .eq('request_id', requestId)
    .eq('direction', 'out');
  if (earlier.error) throw earlier.error;
  const emailed = new Set(earlier.data.map((m) => m.provider_id));

  // A retry may have a different list: drop anyone unticked who was never emailed.
  const keep = [...companies.map((c) => c.providerId), ...emailed];
  const dropped = await db
    .from('request_recipients')
    .delete()
    .eq('request_id', requestId)
    .not('provider_id', 'in', `(${keep.join(',')})`);
  if (dropped.error) throw dropped.error;
  const added = await db.from('request_recipients').upsert(
    companies.map((c) => ({ org_id: orgId, request_id: requestId, provider_id: c.providerId })),
    { onConflict: 'request_id,provider_id', ignoreDuplicates: true },
  );
  if (added.error) throw added.error;

  const failed: string[] = [];
  for (const [index, company] of companies.entries()) {
    await onSending(index);
    if (emailed.has(company.providerId)) continue;
    try {
      const { messageId } = await (simulate ? pretendEmail : deliverEmail)({
        requestId,
        to: company.email,
        subject,
        body,
        kind: job.kind === 'repair' ? 'quote_request' : 'upkeep_request',
      });
      const { error } = await db.from('messages').insert({
        org_id: orgId,
        request_id: requestId,
        provider_id: company.providerId,
        direction: 'out',
        subject,
        body,
        provider_message_id: messageId,
      });
      if (error) throw error;
    } catch {
      failed.push(company.name);
    }
  }

  if (!failed.length) {
    const { error } = await db
      .from('repair_requests')
      .update({ status: 'sent', sent_at: new Date().toISOString() })
      .eq('id', requestId);
    if (error) throw error;
  }
  return { requestId, failed };
}
