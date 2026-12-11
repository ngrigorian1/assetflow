// The Schedule: upkeep jobs, what was marked done or skipped, and booked visits.
import type { Frequency } from '@/integrations/types';
import type { UpkeepException, UpkeepTask, Visit } from '@/logic/upkeep';

import { getSupabase } from './supabase';

export type Schedule = { tasks: UpkeepTask[]; exceptions: UpkeepException[]; visits: Visit[] };

type Machine = { name: string; location_id: string; location: { name: string } | null };

const MACHINE = 'name, location_id, location:locations!equipment_location_id_org_id_fkey(name)';

/** Companies have been asked. Once one is approved, its booking takes over. */
const ASKING = ['sent', 'replied'];

type TaskRecord = {
  id: string;
  title: string;
  frequency: Frequency;
  needs_technician: boolean;
  assignee_id: string | null;
  first_due: string;
  covered_by_agreement_id: string | null;
  assignee: { display_name: string } | null;
  agreement: { provider: { name: string } | null } | null;
  equipment: Machine;
  exceptions: { due_on: string; kind: 'done' | 'skipped' }[];
  requests: { id: string; status: string }[];
};

type BookingRecord = {
  id: string;
  due_on: string;
  upkeep_task_id: string | null;
  provider: { name: string } | null;
  request: { upkeep_task_id: string | null } | null;
  equipment: Machine;
};

/** `scope` comes from scopeFilter: null means every location. */
export async function getSchedule(scope: string[] | null): Promise<Schedule> {
  const db = getSupabase();
  let tasks = db
    .from('upkeep_tasks')
    .select(
      `id, title, frequency, needs_technician, assignee_id, first_due, covered_by_agreement_id,
       assignee:profiles!upkeep_tasks_assignee_id_org_id_fkey(display_name),
       agreement:service_agreements!upkeep_tasks_covered_by_agreement_id_fkey(
         provider:providers!service_agreements_provider_id_org_id_fkey(name)),
       equipment:equipment!upkeep_tasks_equipment_id_org_id_fkey!inner(${MACHINE}),
       exceptions:upkeep_exceptions!upkeep_exceptions_task_id_org_id_fkey(due_on, kind),
       requests:repair_requests!repair_requests_upkeep_task_id_fkey(id, status)`,
    )
    .is('removed_at', null);
  let bookings = db.from('bookings').select(
    `id, due_on, upkeep_task_id,
     provider:providers!bookings_provider_id_org_id_fkey(name),
     request:repair_requests!bookings_request_id_fkey(upkeep_task_id),
     equipment:equipment!bookings_equipment_id_org_id_fkey!inner(${MACHINE})`,
  );
  if (scope) {
    tasks = tasks.in('equipment.location_id', scope);
    bookings = bookings.in('equipment.location_id', scope);
  }
  const [taskResult, bookingResult] = await Promise.all([tasks, bookings]);
  if (taskResult.error) throw taskResult.error;
  if (bookingResult.error) throw bookingResult.error;

  const rows = taskResult.data as unknown as TaskRecord[];
  const booked = (bookingResult.data as unknown as BookingRecord[]).map((b) => ({
    ...b,
    taskId: b.upkeep_task_id ?? b.request?.upkeep_task_id ?? null,
  }));

  return {
    tasks: rows.map((row) => {
      const asking = row.requests.find((r) => ASKING.includes(r.status));
      return {
        id: row.id,
        title: row.title,
        frequency: row.frequency,
        needsTechnician: row.needs_technician,
        assigneeId: row.assignee_id,
        assigneeName: row.assignee?.display_name ?? null,
        firstDue: row.first_due,
        agreement: row.covered_by_agreement_id
          ? { company: row.agreement?.provider?.name ?? null }
          : null,
        equipmentName: row.equipment.name,
        locationName: row.equipment.location?.name ?? '',
        booked: booked.filter((b) => b.taskId === row.id).map((b) => b.due_on),
        finding: !!asking,
        requestId: asking?.id ?? null,
      };
    }),
    exceptions: rows.flatMap((row) =>
      row.exceptions.map((e) => ({ taskId: row.id, due: e.due_on, kind: e.kind })),
    ),
    // Bookings that are not for an upkeep job are repair visits.
    visits: booked
      .filter((b) => !b.taskId)
      .map((b) => ({
        key: b.id,
        date: b.due_on,
        company: b.provider?.name ?? null,
        equipmentName: b.equipment.name,
        locationName: b.equipment.location?.name ?? '',
      })),
  };
}

/** Marks one repeat done, or skips it. Tapping twice, or on two phones, records it once. */
export async function closeRepeat(
  orgId: string,
  taskId: string,
  due: string,
  kind: 'done' | 'skipped',
): Promise<void> {
  const { error } = await getSupabase()
    .from('upkeep_exceptions')
    .upsert(
      { org_id: orgId, task_id: taskId, due_on: due, kind },
      { onConflict: 'task_id,due_on', ignoreDuplicates: true },
    );
  if (error) throw error;
}

/** The job stops repeating. Admins only; the database changes nothing for anyone else. */
export async function removeTask(taskId: string): Promise<void> {
  const { data, error } = await getSupabase()
    .from('upkeep_tasks')
    .update({ removed_at: new Date().toISOString() })
    .eq('id', taskId)
    .select('id');
  if (error) throw error;
  if (!data.length) throw new Error('Not removed');
}
