-- Problem reports, requests to companies, their replies, bookings, invoices,
-- service history, reviews and notifications.

create type public.report_status as enum ('open', 'closed', 'resolved_by_steps');
create type public.request_status as enum
  ('draft', 'sent', 'replied', 'approved', 'invoiced', 'fixed', 'closed');
create type public.recipient_status as enum ('sent', 'replied', 'declined');
create type public.parts_included as enum ('yes', 'no', 'up_to_amount', 'unknown');
create type public.repair_source as enum ('email', 'photo', 'manual');
create type public.invoice_decision as enum ('open', 'accepted', 'asked');
create type public.message_direction as enum ('out', 'in');

create table public.problem_reports (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  location_id uuid not null,
  equipment_id uuid not null,
  symptom smallint not null check (symptom between 0 and 5),
  detail text,
  photo_path text,
  reported_by uuid not null default auth.uid(),
  steps_done jsonb not null default '[]' check (jsonb_typeof(steps_done) = 'array'),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  unique (id, org_id),
  -- "Something else" needs a description.
  check (symptom <> 5 or length(trim(coalesce(detail, ''))) > 0),
  foreign key (location_id, org_id) references public.locations (id, org_id),
  foreign key (equipment_id, org_id) references public.equipment (id, org_id) on delete cascade,
  -- The machine must really be at that location.
  foreign key (equipment_id, location_id)
    references public.equipment (id, location_id) on update cascade on delete cascade,
  foreign key (reported_by, org_id) references public.profiles (id, org_id)
);
create index problem_reports_location on public.problem_reports (org_id, location_id);
alter table public.problem_reports enable row level security;
create policy "admin reads all reports, logger reads own location" on public.problem_reports
  for select to authenticated
  using (org_id = public.current_org()
         and (public.is_admin() or location_id = public.current_location()));
create policy "report a problem at a location you belong to" on public.problem_reports
  for insert to authenticated
  with check (org_id = public.current_org() and reported_by = auth.uid()
              and (public.is_admin() or location_id = public.current_location()));
create policy "admin or reporter updates a report" on public.problem_reports
  for update to authenticated
  using (org_id = public.current_org()
         and (public.is_admin()
              or (reported_by = auth.uid() and location_id = public.current_location())))
  with check (org_id = public.current_org()
              and (public.is_admin()
                   or (reported_by = auth.uid() and location_id = public.current_location())));
create policy "admin deletes reports" on public.problem_reports
  for delete to authenticated using (org_id = public.current_org() and public.is_admin());
revoke all on public.problem_reports from anon, authenticated;
grant select, insert, update, delete on public.problem_reports to authenticated, service_role;

-- A logger may only tick steps, or close their report with "It's working now".
create function public.guard_report_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.current_role() = 'logger' then
    if (to_jsonb(new) - 'steps_done' - 'status') is distinct from
       (to_jsonb(old) - 'steps_done' - 'status') then
      raise exception 'Loggers can only update the steps on a report' using errcode = '42501';
    end if;
    if new.status is distinct from old.status
       and not (old.status = 'open' and new.status = 'resolved_by_steps') then
      raise exception 'Loggers cannot change a report to that status' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger guard_report_update before update on public.problem_reports
  for each row execute function public.guard_report_update();

create table public.repair_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  equipment_id uuid not null,
  report_id uuid references public.problem_reports (id) on delete set null,
  upkeep_task_id uuid references public.upkeep_tasks (id) on delete set null,
  priority text,
  needed_by date,
  email_subject text,
  email_body text,
  sent_at timestamptz,
  status public.request_status not null default 'draft',
  chosen_quote_id uuid,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, org_id),
  foreign key (equipment_id, org_id) references public.equipment (id, org_id) on delete cascade
);
create index repair_requests_equipment on public.repair_requests (equipment_id);
alter table public.repair_requests enable row level security;
create policy "read requests for visible equipment" on public.repair_requests
  for select to authenticated
  using (org_id = public.current_org() and public.can_see_equipment(equipment_id));
create policy "admin adds requests" on public.repair_requests
  for insert to authenticated with check (org_id = public.current_org() and public.is_admin());
create policy "admin edits requests" on public.repair_requests
  for update to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
create policy "admin deletes requests" on public.repair_requests
  for delete to authenticated using (org_id = public.current_org() and public.is_admin());
revoke all on public.repair_requests from anon, authenticated;
grant select, insert, update, delete on public.repair_requests to authenticated, service_role;

create table public.request_recipients (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  request_id uuid not null,
  provider_id uuid not null,
  status public.recipient_status not null default 'sent',
  unique (request_id, provider_id),
  foreign key (request_id, org_id) references public.repair_requests (id, org_id) on delete cascade,
  foreign key (provider_id, org_id) references public.providers (id, org_id)
);
alter table public.request_recipients enable row level security;
-- Loggers see who was asked and whether they replied, never prices.
create policy "read recipients of visible requests" on public.request_recipients
  for select to authenticated
  using (org_id = public.current_org()
         and exists (select 1 from public.repair_requests r where r.id = request_id));
create policy "admin manages recipients" on public.request_recipients
  for insert to authenticated with check (org_id = public.current_org() and public.is_admin());
create policy "admin edits recipients" on public.request_recipients
  for update to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
create policy "admin deletes recipients" on public.request_recipients
  for delete to authenticated using (org_id = public.current_org() and public.is_admin());
revoke all on public.request_recipients from anon, authenticated;
grant select, insert, update, delete on public.request_recipients to authenticated, service_role;

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  request_id uuid not null,
  provider_id uuid not null,
  price_cents integer check (price_cents >= 0),
  fee_text text,
  earliest_visit text,
  parts_included public.parts_included not null default 'unknown',
  terms text,
  lines jsonb not null default '[]',
  needs_human_reading boolean not null default false,
  raw_email text,
  created_at timestamptz not null default now(),
  unique (id, org_id),
  unique (request_id, provider_id),
  foreign key (request_id, org_id) references public.repair_requests (id, org_id) on delete cascade,
  foreign key (provider_id, org_id) references public.providers (id, org_id)
);
alter table public.quotes enable row level security;
create policy "admin manages quotes" on public.quotes
  for all to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
revoke all on public.quotes from anon, authenticated;
grant select, insert, update, delete on public.quotes to authenticated, service_role;

alter table public.repair_requests
  add foreign key (chosen_quote_id) references public.quotes (id) on delete set null;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  request_id uuid,
  provider_id uuid not null,
  direction public.message_direction not null,
  from_assistant boolean not null default false,
  subject text,
  body text not null,
  provider_message_id text unique,
  created_at timestamptz not null default now(),
  foreign key (request_id, org_id) references public.repair_requests (id, org_id) on delete cascade,
  foreign key (provider_id, org_id) references public.providers (id, org_id)
);
create index messages_request on public.messages (request_id);
alter table public.messages enable row level security;
create policy "admin manages messages" on public.messages
  for all to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
revoke all on public.messages from anon, authenticated;
grant select, insert, update, delete on public.messages to authenticated, service_role;

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  equipment_id uuid not null,
  request_id uuid references public.repair_requests (id) on delete cascade,
  upkeep_task_id uuid references public.upkeep_tasks (id) on delete cascade,
  provider_id uuid,
  due_on date not null,
  visit_text text,
  created_at timestamptz not null default now(),
  foreign key (equipment_id, org_id) references public.equipment (id, org_id) on delete cascade,
  foreign key (provider_id, org_id) references public.providers (id, org_id)
);
alter table public.bookings enable row level security;
create policy "read bookings for visible equipment" on public.bookings
  for select to authenticated
  using (org_id = public.current_org() and public.can_see_equipment(equipment_id));
create policy "admin adds bookings" on public.bookings
  for insert to authenticated with check (org_id = public.current_org() and public.is_admin());
create policy "admin edits bookings" on public.bookings
  for update to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
create policy "admin deletes bookings" on public.bookings
  for delete to authenticated using (org_id = public.current_org() and public.is_admin());
revoke all on public.bookings from anon, authenticated;
grant select, insert, update, delete on public.bookings to authenticated, service_role;

create table public.repairs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  equipment_id uuid not null,
  request_id uuid references public.repair_requests (id) on delete set null,
  provider_id uuid,
  issue text not null check (length(trim(issue)) > 0),
  repaired_on date not null,
  total_cents integer not null check (total_cents >= 0),
  parts_cents integer check (parts_cents >= 0),
  labor_cents integer check (labor_cents >= 0),
  warranty_note text,
  parts_warranty_until date,
  source public.repair_source not null default 'manual',
  created_at timestamptz not null default now(),
  unique (id, org_id),
  foreign key (equipment_id, org_id) references public.equipment (id, org_id) on delete cascade,
  foreign key (provider_id, org_id) references public.providers (id, org_id)
);
create index repairs_equipment on public.repairs (equipment_id);
alter table public.repairs enable row level security;
create policy "read history of visible equipment" on public.repairs
  for select to authenticated
  using (org_id = public.current_org() and public.can_see_equipment(equipment_id));
create policy "log a repair on visible equipment" on public.repairs
  for insert to authenticated
  with check (org_id = public.current_org() and public.can_see_equipment(equipment_id));
create policy "admin edits repairs" on public.repairs
  for update to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
create policy "admin deletes repairs" on public.repairs
  for delete to authenticated using (org_id = public.current_org() and public.is_admin());
revoke all on public.repairs from anon, authenticated;
grant select, insert, update, delete on public.repairs to authenticated, service_role;

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  equipment_id uuid not null,
  provider_id uuid,
  request_id uuid references public.repair_requests (id) on delete set null,
  repair_id uuid references public.repairs (id) on delete set null,
  invoice_number text,
  invoice_date date not null,
  total_cents integer not null check (total_cents >= 0),
  estimate_cents integer check (estimate_cents >= 0),
  lines jsonb not null default '[]',
  flagged_over_estimate boolean not null default false,
  over_by_cents integer not null default 0 check (over_by_cents >= 0),
  decision public.invoice_decision not null default 'open',
  created_at timestamptz not null default now(),
  foreign key (equipment_id, org_id) references public.equipment (id, org_id) on delete cascade,
  foreign key (provider_id, org_id) references public.providers (id, org_id)
);
alter table public.invoices enable row level security;
create policy "admin manages invoices" on public.invoices
  for all to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
revoke all on public.invoices from anon, authenticated;
grant select, insert, update, delete on public.invoices to authenticated, service_role;

-- Post-visit reviews. The latest one is the company's current rating.
create table public.company_reviews (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  provider_id uuid not null,
  repair_request_id uuid references public.repair_requests (id) on delete set null,
  face smallint not null check (face between 0 and 4),
  note text,
  created_at timestamptz not null default now(),
  foreign key (provider_id, org_id) references public.providers (id, org_id) on delete cascade
);
alter table public.company_reviews enable row level security;
create policy "admin manages reviews" on public.company_reviews
  for all to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
revoke all on public.company_reviews from anon, authenticated;
grant select, insert, update, delete on public.company_reviews to authenticated, service_role;

-- user_id set: for that person. user_id empty: for every admin.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  location_id uuid,
  user_id uuid,
  kind text not null check (kind in ('reply', 'invoice', 'maintenance', 'problem', 'booking')),
  title text not null,
  body text not null,
  ref_type text,
  ref_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (location_id, org_id) references public.locations (id, org_id) on delete cascade,
  foreign key (user_id, org_id) references public.profiles (id, org_id) on delete cascade
);
create index notifications_user on public.notifications (org_id, user_id);
alter table public.notifications enable row level security;
create policy "read your notifications" on public.notifications
  for select to authenticated
  using (org_id = public.current_org()
         and (user_id = auth.uid() or (user_id is null and public.is_admin())));
create policy "mark your notifications read" on public.notifications
  for update to authenticated
  using (org_id = public.current_org()
         and (user_id = auth.uid() or (user_id is null and public.is_admin())))
  with check (org_id = public.current_org()
              and (user_id = auth.uid() or (user_id is null and public.is_admin())));
create policy "admin adds notifications" on public.notifications
  for insert to authenticated with check (org_id = public.current_org() and public.is_admin());
create policy "admin deletes notifications" on public.notifications
  for delete to authenticated using (org_id = public.current_org() and public.is_admin());
revoke all on public.notifications from anon, authenticated;
grant select, insert, update, delete on public.notifications to authenticated, service_role;
