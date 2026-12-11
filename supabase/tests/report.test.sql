-- Reporting a problem: who may, what gets saved, and who is told. Starts from the demo data.
\set mg '''a0000000-0000-4000-8000-000000000001'''
\set burbank '''b0000000-0000-4000-8000-000000000001'''
\set glendale '''b0000000-0000-4000-8000-000000000002'''
\set freezer '''e0000000-0000-4000-8000-000000000001'''
\set fryer '''e0000000-0000-4000-8000-000000000009'''
\set r1 '''f9000000-0000-4000-8000-000000000001'''
\set r2 '''f9000000-0000-4000-8000-000000000002'''
\set r3 '''f9000000-0000-4000-8000-000000000003'''

select format($$insert into public.problem_reports (id, org_id, location_id, equipment_id, symptom)
  values (%L, %L, %L, %L, 2)$$, :r1, :mg, :burbank, :freezer) as at_burbank \gset
select format($$insert into public.problem_reports (id, org_id, location_id, equipment_id, symptom)
  values (%L, %L, %L, %L, 0)$$, :r2, :mg, :glendale, :fryer) as at_glendale \gset

select t.is($$select count(*) from public.notifications where kind = 'problem'$$, 1,
  'loading the demo data makes no extra notification');

-- Signed out.
select t.signed_out();
select t.fails(:'at_burbank', '42501', 'signed out cannot report a problem');
select t.fails('select public.admin_name()', '42501', 'signed out cannot ask who the admin is');

-- A logger at another location.
select t.login('james');
select t.fails(:'at_burbank', '42501', 'james cannot report on a Burbank machine');

-- A logger at the right location.
select t.login('maria');
select t.fails(:'at_glendale', '42501', 'maria can only report on Burbank machines');
select t.changes(:'at_burbank', 1, 'maria reports the freezer leaking');
select t.ok(public.admin_name() = 'Dana R.', 'maria can see who will be told');
select t.changes(format($$update public.problem_reports
  set steps_done = '[{"title":"Look for where the water collects","done":true}]'
  where id = %L$$, :r1), 1, 'her steps are saved with the report');
select t.is('select count(*) from public.notifications where ref_id = ' || quote_literal(:r1), 0,
  'the notification is for the admin, not for her');
select t.fails(format($$insert into public.problem_reports
  (org_id, location_id, equipment_id, symptom) values (%L, %L, %L, 5)$$, :mg, :burbank, :freezer),
  '23514', '"Something else" needs a description');

-- The admin is told once.
select t.login('dana');
select t.is(format($$select count(*) from public.notifications
  where ref_type = 'problem_report' and ref_id = %L and kind = 'problem'
  and title = 'Maria S. reported a problem' and body = 'Walk-in freezer is leaking'$$, :r1), 1,
  'dana is told what maria reported');
select t.is(format($$select count(*) from public.problem_reports
  where id = %L and steps_done @> '[{"done":true}]'$$, :r1), 1, 'dana sees the steps maria did');

-- The admin's own report notifies nobody.
select t.changes(format($$insert into public.problem_reports
  (id, org_id, location_id, equipment_id, symptom, detail)
  values (%L, %L, %L, %L, 5, 'Door handle is loose')$$, :r3, :mg, :glendale, :fryer), 1,
  'dana reports a problem herself');
select t.is(format('select count(*) from public.notifications where ref_id = %L', :r3), 0,
  'her own report makes no notification');
select t.owner();
