-- Who can see and change what. Starts from the demo data.
\set mg '''a0000000-0000-4000-8000-000000000001'''
\set burbank '''b0000000-0000-4000-8000-000000000001'''
\set glendale '''b0000000-0000-4000-8000-000000000002'''
\set freezer '''e0000000-0000-4000-8000-000000000001'''
\set icemachine '''e0000000-0000-4000-8000-000000000008'''
\set maria '''c0000000-0000-4000-8000-000000000002'''
\set james '''c0000000-0000-4000-8000-000000000003'''

-- Extra rows so every table has something at both locations.
insert into public.equipment_files (org_id, equipment_id, kind, storage_path)
  values (:mg, :icemachine, 'photo', 'x');
insert into public.coverage_items (org_id, equipment_id, title, covered, detail)
  values (:mg, :icemachine, 'x', false, 'x');
insert into public.upkeep_exceptions (org_id, task_id, due_on, kind, done_by) values
  (:mg, 'f7000000-0000-4000-8000-000000000002', '2025-01-01', 'done', :maria),
  (:mg, 'f7000000-0000-4000-8000-000000000005', '2025-01-01', 'done', :james);
insert into public.problem_reports (org_id, location_id, equipment_id, symptom, reported_by)
  values (:mg, :glendale, :icemachine, 2, :james);
insert into public.repair_requests (id, org_id, equipment_id)
  values ('f4000000-0000-4000-8000-000000000099', :mg, :freezer);
insert into public.request_recipients (org_id, request_id, provider_id)
  values (:mg, 'f4000000-0000-4000-8000-000000000099', 'd0000000-0000-4000-8000-000000000001');
insert into public.messages (org_id, provider_id, direction, body)
  values (:mg, 'd0000000-0000-4000-8000-000000000001', 'in', 'x');
insert into public.bookings (org_id, equipment_id, due_on) values (:mg, :icemachine, '2027-01-01');

-- Structure -----------------------------------------------------------------
select t.is($$select count(*) from pg_tables
  where schemaname = 'public' and not rowsecurity$$, 0, 'every table has row-level security');
select t.is($$select count(*) from pg_tables p where schemaname = 'public'
  and tablename <> 'organizations' and not exists (
    select 1 from information_schema.columns c
    where c.table_schema = 'public' and c.table_name = p.tablename and c.column_name = 'org_id')$$,
  0, 'every table has org_id');
select t.is($$select count(*) from pg_tables, unnest(array[
    'select','insert','update','delete','truncate','references','trigger']) p
  where schemaname = 'public' and has_table_privilege('anon', format('public.%I', tablename), p)$$,
  0, 'signed-out role is granted nothing on any table');
select t.is($$select count(*) from pg_tables, unnest(array['select','insert','update','delete']) p
  where schemaname = 'public'
    and not has_table_privilege('authenticated', format('public.%I', tablename), p)$$,
  0, 'signed-in role has select, insert, update, delete on every table');
select t.is($$select count(*) from pg_proc
  where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')
    -- Supabase installs its own event trigger here; those cannot be called by anyone.
    and prorettype <> 'event_trigger'::regtype$$,
  0, 'signed-out role cannot run any function');
select t.is($$select count(*) from storage.buckets where id = 'equipment-files' and not public$$,
  1, 'file bucket exists and is private');

-- Signed out ------------------------------------------------------------------
select t.signed_out();
select t.fails(format('select * from public.%I', name), '42501', 'signed out cannot read ' || name)
from unnest(array['organizations','locations','profiles','access_codes','equipment',
  'equipment_files','coverage_items','providers','service_agreements','upkeep_tasks',
  'upkeep_exceptions','problem_reports','repair_requests','request_recipients','quotes',
  'messages','bookings','repairs','invoices','company_reviews','notifications']) name;
select t.is('select count(*) from storage.objects', 0, 'signed out sees no files');
select t.owner();
select t.is($$select count(*) from pg_tables where schemaname = 'public'$$, 21,
  'the list of tables above is complete');

-- Row counts for every table: admin, Burbank logger, Glendale logger ----------
create table t.expected (name text, dana int, maria int, james int);
grant select on t.expected to public;
insert into t.expected values
  ('organizations', 1, 1, 1),
  ('locations', 3, 1, 1),
  ('profiles', 3, 1, 1),
  ('access_codes', 1, 0, 0),
  ('equipment', 9, 5, 4),
  ('equipment_files', 6, 5, 1),
  ('coverage_items', 4, 3, 1),
  ('providers', 6, 6, 6),
  ('service_agreements', 2, 0, 0),
  ('upkeep_tasks', 8, 5, 3),
  ('upkeep_exceptions', 2, 1, 1),
  ('problem_reports', 2, 1, 1),
  ('repair_requests', 2, 1, 1),
  ('request_recipients', 2, 1, 1),
  ('quotes', 1, 0, 0),
  ('messages', 1, 0, 0),
  ('bookings', 2, 1, 1),
  ('repairs', 5, 3, 2),
  ('invoices', 2, 0, 0),
  ('company_reviews', 3, 0, 0),
  ('notifications', 2, 1, 0);
select t.login('dana');
select t.is(format('select count(*) from public.%I', name), dana, 'dana sees ' || dana || ' ' || name)
  from t.expected;
select t.is('select count(distinct location_id) from public.equipment', 2,
  'dana sees equipment at both locations');
select t.login('maria');
select t.is(format('select count(*) from public.%I', name), maria, 'maria sees ' || maria || ' ' || name)
  from t.expected;
select t.is($$select count(*) from public.equipment
  where name in ('Walk-in freezer', 'KitchenAid 7-qt mixer')$$, 2, 'maria sees the freezer and mixer');
select t.is(format('select count(*) from public.equipment where location_id <> %L', :burbank), 0,
  'maria sees no Glendale equipment');
select t.is($$select count(*) from public.profiles where username <> 'maria'$$, 0,
  'maria cannot read other people''s profiles');
select t.login('james');
select t.is(format('select count(*) from public.%I', name), james, 'james sees ' || james || ' ' || name)
  from t.expected;
select t.is(format('select count(*) from public.equipment where location_id <> %L', :glendale), 0,
  'james sees no Burbank equipment');

-- What a logger cannot change --------------------------------------------------
select t.login('maria');
select t.fails(format($$insert into public.providers (org_id, name, email)
  values (%L, 'x', 'x@x.example')$$, :mg), '42501', 'maria cannot add a company');
select t.changes($$update public.providers set name = 'x'$$, 0, 'maria cannot edit companies');
select t.changes($$delete from public.providers$$, 0, 'maria cannot delete companies');
select t.fails(format($$insert into public.access_codes (code, org_id, location_id, created_by)
  values ('ZZZ-111', %L, %L, %L)$$, :mg, :burbank, :maria), '42501',
  'maria cannot create access codes');
select t.fails(format($$insert into public.locations (org_id, name, address)
  values (%L, 'x', 'x')$$, :mg), '42501', 'maria cannot add a location');
select t.fails(format($$insert into public.repair_requests (org_id, equipment_id)
  values (%L, %L)$$, :mg, :freezer), '42501', 'maria cannot create a repair request');
select t.changes($$update public.repair_requests set status = 'closed'$$, 0,
  'maria cannot change repair requests');
select t.changes($$update public.upkeep_tasks set removed_at = now()$$, 0,
  'maria cannot remove upkeep tasks');
select t.changes($$update public.profiles set role = 'admin'$$, 0, 'maria cannot make herself admin');
select t.changes(format('update public.profiles set location_id = %L', :glendale), 0,
  'maria cannot move herself to another location');
select t.changes($$update public.profiles set org_id = gen_random_uuid()$$, 0,
  'maria cannot move herself to another organization');
select t.changes($$update public.equipment set name = 'x'$$, 0, 'maria cannot edit equipment');
select t.changes($$delete from public.repairs$$, 0, 'maria cannot delete history');

-- Problem reports ---------------------------------------------------------------
select t.changes(format($$insert into public.problem_reports
  (org_id, location_id, equipment_id, symptom) values (%L, %L, %L, 3)$$, :mg, :burbank, :freezer),
  1, 'maria can report a problem at Burbank');
select t.fails(format($$insert into public.problem_reports
  (org_id, location_id, equipment_id, symptom) values (%L, %L, %L, 3)$$, :mg, :glendale, :icemachine),
  '42501', 'maria cannot report a problem at Glendale');
select t.fails(format($$insert into public.problem_reports
  (org_id, location_id, equipment_id, symptom) values (%L, %L, %L, 3)$$, :mg, :burbank, :icemachine),
  '23503', 'a report cannot pair a Glendale machine with Burbank');
select t.fails(format($$insert into public.problem_reports
  (org_id, location_id, equipment_id, symptom, reported_by) values (%L, %L, %L, 3, %L)$$,
  :mg, :burbank, :freezer, :james), '42501', 'maria cannot report in someone else''s name');
select t.changes($$update public.problem_reports set steps_done = '[]'
  where id = 'f3000000-0000-4000-8000-000000000001'$$, 1, 'maria can tick steps on her report');
select t.fails($$update public.problem_reports set detail = 'x'
  where id = 'f3000000-0000-4000-8000-000000000001'$$, '42501', 'maria cannot rewrite her report');
select t.fails($$update public.problem_reports set status = 'closed'
  where id = 'f3000000-0000-4000-8000-000000000001'$$, '42501', 'maria cannot close a report');
select t.changes($$update public.problem_reports set status = 'resolved_by_steps'
  where id = 'f3000000-0000-4000-8000-000000000001'$$, 1, 'maria can say it is working now');

-- Adding equipment ---------------------------------------------------------------
select t.changes(format($$insert into public.equipment (org_id, location_id, name)
  values (%L, %L, 'Toaster')$$, :mg, :burbank), 1, 'maria (allowed) can add equipment at Burbank');
select t.fails(format($$insert into public.equipment (org_id, location_id, name)
  values (%L, %L, 'Toaster')$$, :mg, :glendale), '42501', 'maria cannot add equipment at Glendale');
select t.login('james');
select t.fails(format($$insert into public.equipment (org_id, location_id, name)
  values (%L, %L, 'Toaster')$$, :mg, :glendale), '42501', 'james (not allowed) cannot add equipment');

-- Mark done and skip ---------------------------------------------------------------
select t.login('maria');
select t.changes(format($$insert into public.upkeep_exceptions (org_id, task_id, due_on, kind)
  values (%L, 'f7000000-0000-4000-8000-000000000002', '2026-12-08', 'done')$$, :mg), 1,
  'maria can mark her own job done');
select t.fails(format($$insert into public.upkeep_exceptions (org_id, task_id, due_on, kind)
  values (%L, 'f7000000-0000-4000-8000-000000000005', '2026-12-18', 'done')$$, :mg), '42501',
  'maria cannot mark james''s job done');
select t.fails(format($$insert into public.upkeep_exceptions (org_id, task_id, due_on, kind)
  values (%L, 'f7000000-0000-4000-8000-000000000003', '2027-01-15', 'done')$$, :mg), '42501',
  'maria cannot mark a technician job done');
select t.fails(format($$insert into public.upkeep_exceptions (org_id, task_id, due_on, kind)
  values (%L, 'f7000000-0000-4000-8000-000000000001', '2026-12-11', 'skipped')$$, :mg), '42501',
  'maria cannot skip a job');
select t.login('dana');
select t.changes(format($$insert into public.upkeep_exceptions (org_id, task_id, due_on, kind)
  values (%L, 'f7000000-0000-4000-8000-000000000005', '2026-12-18', 'done')$$, :mg), 1,
  'dana can mark a team member''s job done');
select t.fails(format($$insert into public.upkeep_exceptions (org_id, task_id, due_on, kind)
  values (%L, 'f7000000-0000-4000-8000-000000000004', '2026-12-13', 'done')$$, :mg), '42501',
  'nobody marks a technician job done');
select t.changes(format($$insert into public.upkeep_exceptions (org_id, task_id, due_on, kind)
  values (%L, 'f7000000-0000-4000-8000-000000000004', '2026-12-13', 'skipped')$$, :mg), 1,
  'dana can skip a job');

-- Notifications ---------------------------------------------------------------------
select t.login('maria');
select t.changes($$update public.notifications set read_at = now()$$, 1,
  'maria can mark only her notification read');

-- Files in storage ----------------------------------------------------------------
select t.changes(format($$insert into storage.objects (bucket_id, name)
  values ('equipment-files', '%s/%s/test.jpg')$$, :mg, :burbank), 1,
  'maria can upload a file for Burbank');
select t.fails(format($$insert into storage.objects (bucket_id, name)
  values ('equipment-files', '%s/%s/test.jpg')$$, :mg, :glendale), '42501',
  'maria cannot upload a file for Glendale');
select t.login('james');
-- Real uploads stay in storage between demo resets, so count only what this test knows about.
select t.is(format($$select count(*) from storage.objects
  where bucket_id = 'equipment-files' and name like '%%/%s/%%'$$, :burbank), 0,
  'james cannot see Burbank files');
select t.login('dana');
select t.is(format($$select count(*) from storage.objects
  where bucket_id = 'equipment-files' and name = '%s/%s/test.jpg'$$, :mg, :burbank), 1,
  'dana can see Burbank files');

-- Admin ---------------------------------------------------------------------------
select t.changes($$update public.profiles set disabled = false where username = 'james'$$, 1,
  'dana can turn a logger''s access on or off');
select t.fails($$update public.profiles set role = 'admin' where username = 'james'$$, '42501',
  'the app cannot create another admin');

-- Another organization sees nothing of Maple Grill -----------------------------------
select t.owner();
insert into public.organizations (id, name, assetflow_email)
  values ('a0000000-0000-4000-8000-0000000000ff', 'Other Diner', 'other@jobs.assetflow.example');
select public.create_login('c0000000-0000-4000-8000-0000000000ff', 'outsider', :'demo_password');
insert into public.profiles (id, org_id, role, display_name, username)
  values ('c0000000-0000-4000-8000-0000000000ff', 'a0000000-0000-4000-8000-0000000000ff',
          'admin', 'Outsider', 'outsider');
select t.login('outsider');
select t.is(format('select count(*) from public.%I where %I = %L', name,
    case name when 'organizations' then 'id' else 'org_id' end, :mg), 0,
  'another organization sees no Maple Grill ' || name)
  from t.expected;
select t.is($$select count(*) from storage.objects$$, 0,
  'another organization sees no Maple Grill files');
select t.fails(format($$insert into public.locations (org_id, name, address)
  values (%L, 'x', 'x')$$, :mg), '42501', 'another organization cannot write into Maple Grill');

-- A disabled person sees nothing -------------------------------------------------------
select t.owner();
update public.profiles set disabled = true where username = 'maria';
select t.login('maria');
select t.is(format('select count(*) from public.%I', name), 0, 'disabled maria sees no ' || name)
  from t.expected;
select t.is($$select count(*) from storage.objects$$, 0, 'disabled maria sees no files');
select t.owner();
