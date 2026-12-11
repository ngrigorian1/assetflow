-- What the equipment screens read and write. Starts from the demo data.
\set mg '''a0000000-0000-4000-8000-000000000001'''
\set freezer '''e0000000-0000-4000-8000-000000000001'''
\set arctic '''d0000000-0000-4000-8000-000000000001'''

-- "Under contract" without showing the agreement itself.
select t.login('james');
select t.is($$select count(*) from public.equipment e where public.under_contract(e)$$, 2,
  'the Glendale logger knows which of their machines are under contract');
select t.is('select count(*) from public.service_agreements', 0,
  'but cannot read the agreements');
select t.login('maria');
select t.is($$select count(*) from public.equipment e where public.under_contract(e)$$, 0,
  'the Burbank logger learns nothing about Glendale contracts');
select t.is($$select count(*) from public.equipment_files$$, 5, 'maria sees the freezer documents');
select t.login('james');
select t.is(format('select count(*) from public.repairs where equipment_id = %L', :freezer), 0,
  'james sees nothing of the freezer history');
select t.is(format('select count(*) from public.coverage_items where equipment_id = %L', :freezer),
  0, 'james sees nothing of the freezer coverage');

-- "Ask Arctic about the fan motor" stores the sent message. Admin only.
select t.login('maria');
select t.fails(format($$insert into public.messages (org_id, provider_id, direction, subject, body)
  values (%L, %L, 'out', 'q', 'q')$$, :mg, :arctic), '42501', 'a logger cannot email a company');
select t.signed_out();
select t.fails(format($$insert into public.messages (org_id, provider_id, direction, subject, body)
  values (%L, %L, 'out', 'q', 'q')$$, :mg, :arctic), '42501', 'signed out cannot email anyone');
select t.login('dana');
select t.changes(format($$insert into public.messages (org_id, provider_id, direction, subject, body)
  values (%L, %L, 'out', 'Is the Jun 12 fan motor still covered?', 'Hello')$$, :mg, :arctic), 1,
  'the admin question is stored');
select t.is($$select count(*) from public.invoices where invoice_number = '4471'$$, 1,
  'the fan motor invoice has its number');
select t.owner();
