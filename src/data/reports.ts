// Problem reports. The database decides who may see and change them.
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';

import type { MachineKind, Symptom } from '@/integrations/types';
import type { Context } from '@/logic/capture';
import type { Step } from '@/logic/report';

import { getSupabase } from './supabase';

const LOCATION = 'location:locations!equipment_location_id_org_id_fkey(name, address)';

export type ReportableMachine = {
  id: string;
  name: string;
  locationId: string;
  locationName: string;
};

/** `scope` comes from scopeFilter: null means every location. */
export async function listReportable(scope: string[] | null): Promise<ReportableMachine[]> {
  let query = getSupabase()
    .from('equipment')
    .select(`id, name, location_id, ${LOCATION}`)
    .order('created_at')
    .order('name');
  if (scope) query = query.in('location_id', scope);
  const { data, error } = await query;
  if (error) throw error;
  type Record = {
    id: string;
    name: string;
    location_id: string;
    location: { name: string } | null;
  };
  return (data as unknown as Record[]).map((row) => ({
    id: row.id,
    name: row.name,
    locationId: row.location_id,
    locationName: row.location?.name ?? '',
  }));
}

export type NewReport = {
  orgId: string;
  machine: ReportableMachine;
  symptom: Symptom;
  detail: string;
  photo: Context | null;
};

/** Saves the report and returns its id. The database tells the admin. */
export async function sendReport(input: NewReport): Promise<string> {
  const { orgId, machine, symptom, detail, photo } = input;
  const id = Crypto.randomUUID();
  let photoPath: string | null = null;
  if (photo) {
    // The folder decides who may read the file: {organization}/{location}/{name}.
    photoPath = `${orgId}/${machine.locationId}/report-${id}.jpg`;
    const bytes = await new File(photo.uri).bytes();
    const { error } = await getSupabase()
      .storage.from('equipment-files')
      .upload(photoPath, bytes.buffer as ArrayBuffer, { contentType: photo.mimeType });
    if (error) throw error;
  }
  const { error } = await getSupabase()
    .from('problem_reports')
    .insert({
      id,
      org_id: orgId,
      location_id: machine.locationId,
      equipment_id: machine.id,
      symptom,
      detail: detail.trim() || null,
      photo_path: photoPath,
    });
  if (error) throw error;
  return id;
}

export type Report = {
  id: string;
  symptom: Symptom;
  detail: string | null;
  steps: Step[];
  reportedBy: string;
  machine: {
    id: string;
    name: string;
    kind: MachineKind;
    model: string | null;
    serial: string | null;
    locationName: string;
    locationAddress: string;
    repairCount: number;
    /** Past repairs, newest first. */
    history: string[];
  };
};

type ReportRecord = {
  id: string;
  symptom: Symptom;
  detail: string | null;
  steps_done: Step[];
  reported_by: string;
  equipment: {
    id: string;
    name: string;
    kind: MachineKind;
    model: string | null;
    serial: string | null;
    location: { name: string; address: string | null } | null;
    repairs: { issue: string; repaired_on: string }[];
  };
};

/** One report with its machine, or null if this person may not see it. */
export async function getReport(id: string): Promise<Report | null> {
  const { data, error } = await getSupabase()
    .from('problem_reports')
    .select(
      `id, symptom, detail, steps_done, reported_by,
       equipment:equipment!problem_reports_equipment_id_org_id_fkey(id, name, kind, model, serial,
         ${LOCATION}, repairs!repairs_equipment_id_org_id_fkey(issue, repaired_on))`,
    )
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as unknown as ReportRecord;
  return {
    id: row.id,
    symptom: row.symptom,
    detail: row.detail,
    steps: row.steps_done,
    reportedBy: row.reported_by,
    machine: {
      id: row.equipment.id,
      name: row.equipment.name,
      kind: row.equipment.kind,
      model: row.equipment.model,
      serial: row.equipment.serial,
      locationName: row.equipment.location?.name ?? '',
      locationAddress: row.equipment.location?.address ?? '',
      repairCount: row.equipment.repairs.length,
      history: row.equipment.repairs
        .map((r) => `${r.repaired_on}: ${r.issue}`)
        .sort()
        .reverse(),
    },
  };
}

/** Saves what was tried. `resolved` closes the report: "It's working now". */
export async function saveSteps(id: string, steps: Step[], resolved: boolean): Promise<void> {
  const { data, error } = await getSupabase()
    .from('problem_reports')
    .update({ steps_done: steps, ...(resolved ? { status: 'resolved_by_steps' } : null) })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  // Row-level security makes a forbidden update change nothing, without an error.
  if (!data.length) throw new Error('Not allowed');
}

export type OpenReport = {
  id: string;
  machineName: string;
  locationName: string;
  symptom: Symptom;
  detail: string | null;
  reportedBy: string;
  /** The companies have been emailed. Null until then. */
  request: {
    id: string;
    status: string;
    /** Empty for a logger, who never sees prices. */
    prices: (number | null)[];
    booking: { company: string; visit: string | null } | null;
  } | null;
};

/** Newest first. */
export async function listOpenReports(scope: string[] | null): Promise<OpenReport[]> {
  let query = getSupabase()
    .from('problem_reports')
    .select(
      `id, symptom, detail, reported_by,
       equipment:equipment!problem_reports_equipment_id_org_id_fkey(name, ${LOCATION}),
       requests:repair_requests!repair_requests_report_id_fkey(id, status,
         quotes!quotes_request_id_org_id_fkey(price_cents),
         bookings!bookings_request_id_fkey(visit_text,
           provider:providers!bookings_provider_id_org_id_fkey(name)))`,
    )
    .eq('status', 'open')
    .order('created_at', { ascending: false });
  if (scope) query = query.in('location_id', scope);
  const { data, error } = await query;
  if (error) throw error;
  type Record = {
    id: string;
    symptom: Symptom;
    detail: string | null;
    reported_by: string;
    equipment: { name: string; location: { name: string } | null };
    requests: {
      id: string;
      status: string;
      quotes: { price_cents: number | null }[];
      bookings: { visit_text: string | null; provider: { name: string } | null }[];
    }[];
  };
  return (data as unknown as Record[]).map((row) => {
    const sent = row.requests.find((r) => r.status !== 'draft' && r.status !== 'closed');
    const booking = sent?.bookings[0];
    return {
      id: row.id,
      machineName: row.equipment.name,
      locationName: row.equipment.location?.name ?? '',
      symptom: row.symptom,
      detail: row.detail,
      reportedBy: row.reported_by,
      request: sent
        ? {
            id: sent.id,
            status: sent.status,
            prices: sent.quotes.map((q) => q.price_cents),
            booking: booking
              ? { company: booking.provider?.name ?? '', visit: booking.visit_text }
              : null,
          }
        : null,
    };
  });
}

/** A person's name. Admins can read the team; loggers can read only themselves. */
export async function getPersonName(id: string): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select('display_name')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data?.display_name ?? null;
}

/** Who a logger's report goes to. */
export async function getAdminName(): Promise<string | null> {
  const { data, error } = await getSupabase().rpc('admin_name');
  if (error) throw error;
  return data as string | null;
}

export type FixedReport = {
  id: string;
  machineName: string;
  locationName: string;
  symptom: Symptom;
  detail: string | null;
  reportedBy: string;
  requestId: string;
  /** What the repair cost, and everything spent on that machine so far. */
  costCents: number;
  spentCents: number;
};

/** Reports whose repair was done on or after `since` ("2026-12-03"), newest first. */
export async function listFixedReports(
  scope: string[] | null,
  since: string,
): Promise<FixedReport[]> {
  let query = getSupabase()
    .from('problem_reports')
    .select(
      `id, symptom, detail, reported_by,
       equipment:equipment!problem_reports_equipment_id_org_id_fkey(name, ${LOCATION},
         repairs!repairs_equipment_id_org_id_fkey(total_cents)),
       requests:repair_requests!repair_requests_report_id_fkey(id, status,
         repairs!repairs_request_id_fkey(repaired_on, total_cents))`,
    )
    .eq('status', 'closed')
    .order('created_at', { ascending: false });
  if (scope) query = query.in('location_id', scope);
  const { data, error } = await query;
  if (error) throw error;
  type Record = {
    id: string;
    symptom: Symptom;
    detail: string | null;
    reported_by: string;
    equipment: {
      name: string;
      location: { name: string } | null;
      repairs: { total_cents: number }[];
    };
    requests: {
      id: string;
      status: string;
      repairs: { repaired_on: string; total_cents: number }[];
    }[];
  };
  return (data as unknown as Record[]).flatMap((row) => {
    for (const request of row.requests) {
      const repair = request.repairs.find((r) => r.repaired_on >= since);
      if (request.status !== 'fixed' || !repair) continue;
      return [
        {
          id: row.id,
          machineName: row.equipment.name,
          locationName: row.equipment.location?.name ?? '',
          symptom: row.symptom,
          detail: row.detail,
          reportedBy: row.reported_by,
          requestId: request.id,
          costCents: repair.total_cents,
          spentCents: row.equipment.repairs.reduce((sum, r) => sum + r.total_cents, 0),
        },
      ];
    }
    return [];
  });
}
