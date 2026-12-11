-- Saving a new machine with its files and upkeep jobs. Starts from the demo data.
\set burbank '''b0000000-0000-4000-8000-000000000001'''
\set glendale '''b0000000-0000-4000-8000-000000000002'''
\set pasadena '''b0000000-0000-4000-8000-000000000003'''
\set maria '''c0000000-0000-4000-8000-000000000002'''
\set new1 '''e9000000-0000-4000-8000-000000000001'''
\set new2 '''e9000000-0000-4000-8000-000000000002'''
\set new3 '''e9000000-0000-4000-8000-000000000003'''
\set details '''{"name":"Test mixer","serial":"W99999999","category":"food_prep","kind":"mixer"}'''
\set files '''[{"kind":"photo","storage_path":"x/y/z.jpg","title":"Photo 1","document_date":"2026-12-10"}]'''
\set jobs '''[{"title":"Clean the attachment hub","frequency":"Weekly","needs_technician":false,"first_due":"2026-12-17"},{"title":"Check the gear grease","frequency":"Yearly","needs_technician":true,"first_due":"2027-12-10"}]'''

select format('select public.add_equipment(%L, %L, %L, %L, %L)',
  :new1, :burbank, :details, :files, :jobs) as at_burbank \gset
select format('select public.add_equipment(%L, %L, %L, %L, %L)',
  :new2, :glendale, :details, :files, :jobs) as at_glendale \gset

-- Who may not.
select t.signed_out();
select t.fails(:'at_burbank', '42501', 'signed out cannot add equipment');
select t.fails(format('select * from public.location_manager(%L)', :burbank), '42501',
  'signed out cannot ask who manages a location');
select t.login('james');
select t.fails(:'at_glendale', '42501', 'a logger without permission cannot add equipment');
select t.is(format('select count(*) from public.location_manager(%L)', :burbank), 0,
  'a logger learns nothing about another location''s manager');
select t.login('maria');
select t.fails(:'at_glendale', '42501', 'a logger cannot add equipment at another location');

-- A logger with permission, at their own location.
select t.changes(:'at_burbank', 1, 'maria adds a mixer at Burbank');
select t.is(format('select count(*) from public.equipment where id = %L and location_id = %L and serial = %L',
  :new1, :burbank, 'W99999999'), 1, 'it is in her location with the serial she typed');
select t.is(format('select count(*) from public.equipment_files where equipment_id = %L', :new1), 1,
  'its photo is saved');
select t.is(format($$select count(*) from public.upkeep_tasks where equipment_id = %L
  and frequency = 'Weekly' and not needs_technician and assignee_id = %L$$, :new1, :maria), 1,
  'the weekly job is stored as weekly and goes to the location manager');
select t.is(format($$select count(*) from public.upkeep_tasks where equipment_id = %L
  and needs_technician and assignee_id is null$$, :new1), 1, 'the technician job has no assignee');

-- Upkeep switched off: no jobs at all.
select t.login('dana');
select t.changes(format('select public.add_equipment(%L, %L, %L, %L, %L)',
  :new2, :glendale, :details, '[]', '[]'), 1, 'the admin adds a machine at Glendale');
select t.is(format('select count(*) from public.upkeep_tasks where equipment_id = %L', :new2), 0,
  'with upkeep off, no tasks are created');

-- A location nobody manages yet.
select t.changes(format('select public.add_equipment(%L, %L, %L, %L, %L)',
  :new3, :pasadena, :details, '[]', :jobs), 1, 'the admin adds a machine at Pasadena');
select t.is(format('select count(*) from public.upkeep_tasks where equipment_id = %L and assignee_id is null',
  :new3), 2, 'with no manager, the jobs are left unassigned');

-- A bad job means nothing is saved.
select t.fails(format('select public.add_equipment(%L, %L, %L, %L, %L)',
  'e9000000-0000-4000-8000-000000000004', :burbank, :details, '[]',
  '[{"title":"x","frequency":"Daily","needs_technician":false,"first_due":"2027-01-01"}]'),
  '22P02', 'an unknown frequency is refused');
select t.is($$select count(*) from public.equipment where id = 'e9000000-0000-4000-8000-000000000004'$$,
  0, 'and no half-saved machine is left behind');
select t.owner();
