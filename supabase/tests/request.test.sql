-- Asking companies for service: who may, and only one request in progress per report.
-- Starts from the demo data.
\set mg '''a0000000-0000-4000-8000-000000000001'''
\set freezer '''e0000000-0000-4000-8000-000000000001'''
\set arctic '''d0000000-0000-4000-8000-000000000001'''
\set bright '''d0000000-0000-4000-8000-000000000002'''
\set report '''f9100000-0000-4000-8000-000000000001'''
\set q1 '''f9200000-0000-4000-8000-000000000001'''
\set q2 '''f9200000-0000-4000-8000-000000000002'''
\set burbank '''b0000000-0000-4000-8000-000000000001'''

select t.login('maria');
insert into public.problem_reports (id, org_id, location_id, equipment_id, symptom)
  values (:report, :mg, :burbank, :freezer, 0);

select format($$insert into public.repair_requests (id, org_id, equipment_id, report_id)
  values (%L, %L, %L, %L)$$, :q1, :mg, :freezer, :report) as ask \gset
select format($$insert into public.repair_requests (id, org_id, equipment_id, report_id)
  values (%L, %L, %L, %L)$$, :q2, :mg, :freezer, :report) as ask_again \gset
select format($$insert into public.request_recipients (org_id, request_id, provider_id)
  values (%L, %L, %L)$$, :mg, :q1, :arctic) as to_arctic \gset
select format($$insert into public.request_recipients (org_id, request_id, provider_id)
  values (%L, %L, %L)$$, :mg, :q1, :bright) as to_bright \gset
select format($$insert into public.messages (org_id, request_id, provider_id, direction, body)
  values (%L, %L, %L, 'out', 'Hello')$$, :mg, :q1, :arctic) as write_arctic \gset

select t.signed_out();
select t.fails(:'ask', '42501', 'signed out cannot ask for service');
select t.fails('select count(*) from public.messages', '42501', 'signed out cannot read emails');

select t.login('james');
select t.fails(:'ask', '42501', 'a logger at another location cannot ask for service');

select t.login('maria');
select t.fails(:'ask', '42501', 'a logger cannot ask for service, even at her location');
select t.fails($$insert into public.providers (org_id, name, email)
  values ('a0000000-0000-4000-8000-000000000001', 'X', 'x@example.com')$$,
  '42501', 'a logger cannot add a company');

select t.login('dana');
select t.changes(:'ask', 1, 'dana asks for service');
select t.fails(:'ask_again', '23505', 'one report cannot have two requests in progress');
select t.changes(:'to_arctic', 1, 'first company added');
select t.changes(:'to_bright', 1, 'second company added');
select t.fails(:'to_arctic', '23505', 'a company is only asked once per request');
select t.changes(:'write_arctic', 1, 'the email to that company is kept');

select t.login('maria');
select t.is(format($$select count(*) from public.repair_requests where id = %L$$, :q1), 1,
  'maria sees that a request exists for her location');
select t.is('select count(*) from public.messages', 0, 'maria cannot read the emails');

select t.login('james');
select t.is(format($$select count(*) from public.repair_requests where id = %L$$, :q1), 0,
  'james does not see a Burbank request');
select t.is(format($$select count(*) from public.request_recipients where request_id = %L$$, :q1), 0,
  'nor who was asked');

select t.login('dana');
select t.changes(format($$update public.repair_requests set status = 'closed' where id = %L$$, :q1),
  1, 'the request is closed');
select t.changes(:'ask_again', 1, 'after that the report can be sent again');
