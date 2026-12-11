-- Adding a machine: who looks after a location, and one save for the machine, files and jobs.

-- A location's manager is its longest-standing active logger. A logger cannot read other
-- profiles, so this hands out only the id and name, and only for a location they may see.
create function public.location_manager(p_location uuid)
returns table (id uuid, display_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name
  from public.profiles p
  where p.location_id = p_location and p.org_id = public.current_org()
    and p.role = 'logger' and not p.disabled
    and (public.is_admin() or p_location = public.current_location())
  order by p.created_at, p.username
  limit 1
$$;
revoke execute on function public.location_manager(uuid) from public, anon;
grant execute on function public.location_manager(uuid) to authenticated, service_role;

-- All or nothing. Runs with the caller's own rights, so row-level security decides who may.
-- Jobs a person can do go to the location's manager; technician jobs stay unassigned.
create function public.add_equipment(
  p_id uuid, p_location uuid, p_details jsonb, p_files jsonb, p_jobs jsonb
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_org uuid := public.current_org();
  v_manager uuid := (select m.id from public.location_manager(p_location) m);
begin
  insert into public.equipment (
    id, org_id, location_id, name, model, serial, type, category, kind,
    purchased_on, store, price_cents, warranty_ends_on)
  values (
    p_id, v_org, p_location, trim(p_details ->> 'name'), p_details ->> 'model',
    p_details ->> 'serial', p_details ->> 'type',
    (p_details ->> 'category')::public.equipment_category,
    (p_details ->> 'kind')::public.machine_kind,
    (p_details ->> 'purchased_on')::date, p_details ->> 'store',
    (p_details ->> 'price_cents')::integer, (p_details ->> 'warranty_ends_on')::date);

  insert into public.equipment_files (org_id, equipment_id, kind, storage_path, title, document_date)
  select v_org, p_id, f.kind, f.storage_path, f.title, f.document_date
  from jsonb_to_recordset(p_files)
    as f(kind public.file_kind, storage_path text, title text, document_date date);

  insert into public.upkeep_tasks (
    org_id, equipment_id, title, frequency, needs_technician, assignee_id, first_due)
  select v_org, p_id, j.title, j.frequency, j.needs_technician,
         case when j.needs_technician then null else v_manager end, j.first_due
  from jsonb_to_recordset(p_jobs)
    as j(title text, frequency public.upkeep_frequency, needs_technician boolean, first_due date);

  return p_id;
end $$;
revoke execute on function public.add_equipment(uuid, uuid, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.add_equipment(uuid, uuid, jsonb, jsonb, jsonb)
  to authenticated, service_role;
