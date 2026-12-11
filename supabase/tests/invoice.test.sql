-- Invoices and repairs: only the admin handles invoices; a repair can be logged by the admin
-- or by a logger at that location. Starts from the demo data.
\set mg '''a0000000-0000-4000-8000-000000000001'''
\set freezer '''e0000000-0000-4000-8000-000000000001'''
\set burbank '''b0000000-0000-4000-8000-000000000001'''
\set bright '''d0000000-0000-4000-8000-000000000002'''
\set report '''f9100000-0000-4000-8000-000000000021'''
\set req '''f9200000-0000-4000-8000-000000000021'''
\set quote '''f9300000-0000-4000-8000-000000000021'''
\set paper '''f9400000-0000-4000-8000-000000000021'''
\set paper2 '''f9400000-0000-4000-8000-000000000022'''
\set paper3 '''f9400000-0000-4000-8000-000000000023'''
\set ice_invoice '''f6000000-0000-4000-8000-000000000001'''

select t.login('maria');
insert into public.problem_reports (id, org_id, location_id, equipment_id, symptom)
  values (:report, :mg, :burbank, :freezer, 0);

select t.login('dana');
insert into public.repair_requests (id, org_id, equipment_id, report_id, status)
  values (:req, :mg, :freezer, :report, 'approved');
insert into public.quotes (id, org_id, request_id, provider_id, price_cents)
  values (:quote, :mg, :req, :bright, 24000);
update public.repair_requests set chosen_quote_id = :quote where id = :req;
insert into public.bookings (org_id, equipment_id, request_id, provider_id, due_on)
  values (:mg, :freezer, :req, :bright, '2026-12-11');
select sum(total_cents) as before from public.repairs where equipment_id = :freezer \gset

select format($$select public.receive_invoice(%L, '2231', '2026-12-10', '[]', 31000, 't', 'b')$$,
  :req) as arrive \gset

select t.signed_out();
select t.fails(:'arrive', '42501', 'signed out cannot receive an invoice');
select t.login('maria');
select t.fails(:'arrive', '42501', 'a logger cannot receive an invoice');
select t.login('james');
select t.fails(:'arrive', '42501', 'a logger at another location cannot receive an invoice');

select t.login('dana');
select public.receive_invoice(:req, '2231', '2026-12-10', '[]', 31000, 't', 'b') as invoice \gset
select t.ok((select public.receive_invoice(:req, '2231', '2026-12-10', '[]', 31000, 't', 'b'))
  = :'invoice', 'the same invoice arriving twice is saved once');
select t.is(format($$select over_by_cents from public.invoices where id = %L$$, :'invoice'),
  7000, 'it is $70 over the estimate');
select t.is(format($$select count(*) from public.repair_requests
  where id = %L and status = 'invoiced'$$, :req), 1, 'the request has its invoice');

select format($$select public.accept_invoice(%L, 'Door heater strip and defrost', 7000, 24000,
  'Invoice #2231, Brightline', 'Brightline repair, Dec 10', '90-day labor guarantee.',
  '2027-03-10', null, 'How was Brightline?', 'Rate the visit')$$, :'invoice') as accept \gset

select t.login('maria');
select t.is('select count(*) from public.invoices', 0, 'maria cannot read invoices');
select t.fails(:'accept', '42501', 'maria cannot accept an invoice');

select t.login('dana');
select t.changes(:'accept', 1, 'dana accepts');
select t.changes(:'accept', 1, 'accepting again is harmless');
select t.is(format($$select sum(total_cents) from public.repairs where equipment_id = %L$$,
  :freezer), :before + 31000, 'the machine total goes up by the invoice, once');
select t.is(format($$select count(*) from public.repair_requests
  where id = %L and status = 'fixed'$$, :req), 1, 'the repair is finished');
select t.is(format($$select count(*) from public.problem_reports
  where id = %L and status = 'closed'$$, :report), 1, 'the report is closed');
select t.is(format($$select count(*) from public.bookings where request_id = %L$$, :req), 0,
  'the visit leaves the schedule');
select t.is(format($$select count(*) from public.equipment_files
  where equipment_id = %L and title = 'Invoice #2231, Brightline'$$, :freezer), 1,
  'the invoice is filed with the machine');
select t.is(format($$select count(*) from public.coverage_items
  where equipment_id = %L and title = 'Brightline repair, Dec 10'$$, :freezer), 1,
  'the guarantee is added');

-- An invoice already in the history is only marked accepted.
select count(*) as repairs from public.repairs \gset
select t.changes(format($$select public.accept_invoice(%L, 'x', null, null, 'x', null, null,
  null, null, 'How was Coolpoint?', 'b')$$, :ice_invoice), 1, 'dana accepts the ice machine one');
select t.is('select count(*) from public.repairs', :repairs, 'without adding a second repair');

-- Paper invoices.
select format($$select public.log_repair(%L, %L, 'Door gasket replaced', 'Arctic Service Co.',
  '2026-12-10', 14000, 4000, 10000, '', 'manual', null)$$, :paper, :freezer) as log1 \gset
select format($$select public.log_repair(%L, %L, 'Fan belt', 'A man with a van',
  '2026-12-10', 2000, null, null, '', 'manual', null)$$, :paper2, :freezer) as log2 \gset
select format($$select public.log_repair(%L, %L, 'X', '', '2026-12-10', 1, null, null, '',
  'manual', null)$$, :paper3, :freezer) as log3 \gset

select t.signed_out();
select t.fails(:'log1', '42501', 'signed out cannot log a repair');
select t.login('james');
select t.fails(:'log3', '42501', 'a logger at another location cannot log a repair');
select t.login('maria');
select t.changes(:'log1', 1, 'maria logs a repair at her location');
select t.is(format($$select count(*) from public.repairs
  where id = %L and provider_id is not null$$, :paper), 1, 'a known company is linked');
select t.login('dana');
select t.changes(:'log2', 1, 'dana logs one from an unknown company');
select t.is(format($$select count(*) from public.repairs
  where id = %L and provider_id is null and company_name = 'A man with a van'$$, :paper2), 1,
  'and its name is kept');

-- Reviews are the admin's.
select format($$insert into public.company_reviews (org_id, provider_id, repair_request_id, face)
  values (%L, %L, %L, 3)$$, :mg, :bright, :req) as review \gset
select t.login('maria');
select t.fails(:'review', '42501', 'a logger cannot review a company');
select t.login('dana');
select t.changes(:'review', 1, 'dana reviews the visit');
