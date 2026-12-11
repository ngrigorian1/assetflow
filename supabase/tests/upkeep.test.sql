-- The Schedule: marking done, skipping, removing a job. Starts from the demo data.
\set mg '''a0000000-0000-4000-8000-000000000001'''
\set gasket '''f7000000-0000-4000-8000-000000000002'''
\set gas '''f7000000-0000-4000-8000-000000000004'''
\set filter '''f7000000-0000-4000-8000-000000000005'''
\set hood '''f7000000-0000-4000-8000-000000000007'''

-- What the app sends: recording the same date twice must not be an error.
select format($$insert into public.upkeep_exceptions (org_id, task_id, due_on, kind)
  values (%L, %L, '2026-12-08', 'done') on conflict (task_id, due_on) do nothing$$,
  :mg, :gasket) as gasket_done \gset

select t.signed_out();
select t.fails(:'gasket_done', '42501', 'signed out cannot mark a job done');
select t.fails('select count(*) from public.bookings', '42501', 'signed out cannot read bookings');

-- A logger at another location.
select t.login('james');
select t.fails(:'gasket_done', '42501', 'james cannot mark a Burbank job done');
select t.is(format('select count(*) from public.upkeep_tasks where id = %L', :gasket), 0,
  'james does not see Burbank jobs');
select t.is('select count(*) from public.bookings', 0, 'james does not see Burbank visits');
select t.changes(format('update public.upkeep_tasks set removed_at = now() where id = %L', :filter),
  0, 'a logger cannot remove even their own job');

-- The logger at the right location.
select t.login('maria');
select t.changes(:'gasket_done', 1, 'maria marks her gasket job done');
select t.changes(:'gasket_done', 0, 'a second tap records nothing new');
select t.fails(format($$insert into public.upkeep_exceptions (org_id, task_id, due_on, kind)
  values (%L, %L, '2027-03-29', 'done')$$, :mg, :hood), '42501',
  'maria cannot mark a technician job at her location done');
select t.is('select count(*) from public.bookings', 1, 'maria sees the booked hood cleaning');
select t.changes(format('update public.upkeep_tasks set removed_at = now() where id = %L', :gasket),
  0, 'maria cannot remove a job');

select t.login('dana');
select t.is(format('select count(*) from public.upkeep_exceptions where task_id = %L', :gasket), 1,
  'dana sees it was done');
select t.changes(format($$insert into public.upkeep_exceptions (org_id, task_id, due_on, kind)
  values (%L, %L, '2026-12-13', 'skipped')$$, :mg, :gas), 1, 'dana skips the gas check');
select t.changes(format('update public.upkeep_tasks set removed_at = now() where id = %L', :gasket),
  1, 'dana removes a job');
