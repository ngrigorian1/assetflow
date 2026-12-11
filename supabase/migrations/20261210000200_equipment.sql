-- Equipment, its files and coverage, repair companies, and upkeep.

create type public.equipment_category as enum
  ('refrigeration_ice', 'cooking', 'dishwashing', 'food_prep', 'other');
create type public.machine_kind as enum ('cold', 'ice', 'fryer', 'mixer', 'other');
create type public.file_kind as enum
  ('photo', 'receipt', 'serial', 'error', 'text', 'pdf', 'invoice', 'manual');
create type public.upkeep_frequency as enum
  ('Weekly', 'Every 2 weeks', 'Monthly', 'Every 3 months', 'Every 6 months', 'Yearly');
create type public.upkeep_exception_kind as enum ('done', 'skipped');
create type public.provider_source as enum ('saved', 'nearby');

create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  location_id uuid not null,
  name text not null check (length(trim(name)) > 0),
  model text,
  serial text,
  type text,
  category public.equipment_category not null default 'other',
  kind public.machine_kind not null default 'other',
  area text,
  purchased_on date,
  store text,
  price_cents integer check (price_cents >= 0),
  warranty_ends_on date,
  next_service_on date,
  notes text,
  created_at timestamptz not null default now(),
  unique (id, org_id),
  unique (id, location_id),
  foreign key (location_id, org_id) references public.locations (id, org_id)
);
create index equipment_location on public.equipment (org_id, location_id);
alter table public.equipment enable row level security;
create policy "admin reads all equipment, logger reads own location" on public.equipment
  for select to authenticated
  using (org_id = public.current_org()
         and (public.is_admin() or location_id = public.current_location()));
create policy "admin adds equipment, logger with permission at own location" on public.equipment
  for insert to authenticated
  with check (org_id = public.current_org() and public.can_add_equipment()
              and (public.is_admin() or location_id = public.current_location()));
create policy "admin edits equipment" on public.equipment
  for update to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
create policy "admin deletes equipment" on public.equipment
  for delete to authenticated using (org_id = public.current_org() and public.is_admin());
revoke all on public.equipment from anon, authenticated;
grant select, insert, update, delete on public.equipment to authenticated, service_role;

-- Used by every table that hangs off a machine.
create function public.can_see_equipment(p_equipment uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (
  select 1 from public.equipment e
  where e.id = p_equipment and e.org_id = public.current_org()
    and (public.is_admin() or e.location_id = public.current_location())) $$;
revoke execute on function public.can_see_equipment(uuid) from public, anon;
grant execute on function public.can_see_equipment(uuid) to authenticated, service_role;

create table public.equipment_files (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  equipment_id uuid not null,
  kind public.file_kind not null,
  storage_path text not null,
  title text,
  document_date date,
  amount_cents integer check (amount_cents >= 0),
  created_at timestamptz not null default now(),
  unique (id, org_id),
  foreign key (equipment_id, org_id) references public.equipment (id, org_id) on delete cascade
);
create index equipment_files_equipment on public.equipment_files (equipment_id);
alter table public.equipment_files enable row level security;
create policy "read files of visible equipment" on public.equipment_files
  for select to authenticated
  using (org_id = public.current_org() and public.can_see_equipment(equipment_id));
create policy "add files to visible equipment" on public.equipment_files
  for insert to authenticated
  with check (org_id = public.current_org() and public.can_see_equipment(equipment_id));
create policy "admin edits files" on public.equipment_files
  for update to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
create policy "admin deletes files" on public.equipment_files
  for delete to authenticated using (org_id = public.current_org() and public.is_admin());
revoke all on public.equipment_files from anon, authenticated;
grant select, insert, update, delete on public.equipment_files to authenticated, service_role;

create table public.coverage_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  equipment_id uuid not null,
  title text not null,
  covered boolean not null,
  ends_on date,
  detail text not null,
  source_document_id uuid references public.equipment_files (id) on delete set null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (equipment_id, org_id) references public.equipment (id, org_id) on delete cascade
);
create index coverage_items_equipment on public.coverage_items (equipment_id);
alter table public.coverage_items enable row level security;
create policy "read coverage of visible equipment" on public.coverage_items
  for select to authenticated
  using (org_id = public.current_org() and public.can_see_equipment(equipment_id));
create policy "add coverage to visible equipment" on public.coverage_items
  for insert to authenticated
  with check (org_id = public.current_org() and public.can_see_equipment(equipment_id));
create policy "admin edits coverage" on public.coverage_items
  for update to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
create policy "admin deletes coverage" on public.coverage_items
  for delete to authenticated using (org_id = public.current_org() and public.is_admin());
revoke all on public.coverage_items from anon, authenticated;
grant select, insert, update, delete on public.coverage_items to authenticated, service_role;

-- Repair companies. Loggers can see names (for history) but cannot change anything.
create table public.providers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  email text not null,
  phone text,
  trade text,
  source public.provider_source not null default 'saved',
  is_usual boolean not null default false,
  rating numeric(2, 1),
  distance_miles numeric(5, 1),
  created_at timestamptz not null default now(),
  unique (id, org_id)
);
create unique index providers_email_per_org on public.providers (org_id, lower(email));
create unique index providers_one_usual on public.providers (org_id) where is_usual;
alter table public.providers enable row level security;
create policy "members read companies" on public.providers
  for select to authenticated using (org_id = public.current_org());
create policy "admin manages companies" on public.providers
  for insert to authenticated with check (org_id = public.current_org() and public.is_admin());
create policy "admin edits companies" on public.providers
  for update to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
create policy "admin deletes companies" on public.providers
  for delete to authenticated using (org_id = public.current_org() and public.is_admin());
revoke all on public.providers from anon, authenticated;
grant select, insert, update, delete on public.providers to authenticated, service_role;

create table public.service_agreements (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  equipment_id uuid not null,
  provider_id uuid,
  visits_per_year integer check (visits_per_year > 0),
  next_visit date,
  unique (id, org_id),
  foreign key (equipment_id, org_id) references public.equipment (id, org_id) on delete cascade,
  foreign key (provider_id, org_id) references public.providers (id, org_id)
);
alter table public.service_agreements enable row level security;
create policy "admin manages service agreements" on public.service_agreements
  for all to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
revoke all on public.service_agreements from anon, authenticated;
grant select, insert, update, delete on public.service_agreements to authenticated, service_role;

create table public.upkeep_tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  equipment_id uuid not null,
  title text not null,
  frequency public.upkeep_frequency not null,
  needs_technician boolean not null default false,
  assignee_id uuid,
  first_due date not null,
  covered_by_agreement_id uuid references public.service_agreements (id) on delete set null,
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, org_id),
  foreign key (equipment_id, org_id) references public.equipment (id, org_id) on delete cascade,
  foreign key (assignee_id, org_id) references public.profiles (id, org_id),
  check (not needs_technician or assignee_id is null)
);
create index upkeep_tasks_equipment on public.upkeep_tasks (equipment_id);
alter table public.upkeep_tasks enable row level security;
create policy "read tasks of visible equipment" on public.upkeep_tasks
  for select to authenticated
  using (org_id = public.current_org() and public.can_see_equipment(equipment_id));
create policy "whoever can add equipment can add its tasks" on public.upkeep_tasks
  for insert to authenticated
  with check (org_id = public.current_org() and public.can_add_equipment()
              and public.can_see_equipment(equipment_id));
create policy "admin edits tasks" on public.upkeep_tasks
  for update to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
create policy "admin deletes tasks" on public.upkeep_tasks
  for delete to authenticated using (org_id = public.current_org() and public.is_admin());
revoke all on public.upkeep_tasks from anon, authenticated;
grant select, insert, update, delete on public.upkeep_tasks to authenticated, service_role;

create table public.upkeep_exceptions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  task_id uuid not null,
  due_on date not null,
  kind public.upkeep_exception_kind not null,
  done_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (task_id, due_on),
  foreign key (task_id, org_id) references public.upkeep_tasks (id, org_id) on delete cascade
);
alter table public.upkeep_exceptions enable row level security;
-- The sub-selects run under the task policies, so a logger only reaches their own location.
create policy "read exceptions of visible tasks" on public.upkeep_exceptions
  for select to authenticated
  using (org_id = public.current_org()
         and exists (select 1 from public.upkeep_tasks t where t.id = task_id));
-- Done: never for technician jobs; admin for any other, logger only for their own.
-- Skipped: admin only.
create policy "mark done or skip" on public.upkeep_exceptions
  for insert to authenticated
  with check (
    org_id = public.current_org() and done_by = auth.uid()
    and exists (
      select 1 from public.upkeep_tasks t
      where t.id = task_id
        and ((kind = 'done' and not t.needs_technician
              and (public.is_admin() or t.assignee_id = auth.uid()))
          or (kind = 'skipped' and public.is_admin()))));
create policy "admin edits exceptions" on public.upkeep_exceptions
  for update to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
create policy "admin deletes exceptions" on public.upkeep_exceptions
  for delete to authenticated using (org_id = public.current_org() and public.is_admin());
revoke all on public.upkeep_exceptions from anon, authenticated;
grant select, insert, update, delete on public.upkeep_exceptions to authenticated, service_role;
