-- Replies and approval: only the admin sees prices, records replies and approves.
-- Starts from the demo data.
\set mg '''a0000000-0000-4000-8000-000000000001'''
\set freezer '''e0000000-0000-4000-8000-000000000001'''
\set arctic '''d0000000-0000-4000-8000-000000000001'''
\set bright '''d0000000-0000-4000-8000-000000000002'''
\set cool '''d0000000-0000-4000-8000-000000000003'''
\set report '''f9100000-0000-4000-8000-000000000011'''
\set req '''f9200000-0000-4000-8000-000000000011'''
\set burbank '''b0000000-0000-4000-8000-000000000001'''

select t.login('maria');
insert into public.problem_reports (id, org_id, location_id, equipment_id, symptom)
  values (:report, :mg, :burbank, :freezer, 0);

select t.login('dana');
insert into public.repair_requests (id, org_id, equipment_id, report_id, status)
  values (:req, :mg, :freezer, :report, 'sent');
insert into public.request_recipients (org_id, request_id, provider_id)
  values (:mg, :req, :bright), (:mg, :req, :cool);

select format($$select public.record_reply(%L, %L, 'We can come tomorrow.', 18000,
  '$30 visit fee', 'Tomorrow, morning', 'no', 'Parts extra.', false, 'Parts extra.',
  'Brightline replied: $180', 'Tomorrow morning')$$, :req, :bright) as reply \gset
select format($$select public.record_reply(%L, %L, 'Hello', 100, null, null, 'unknown', null,
  false, null, 't', 'b')$$, :req, :arctic) as reply_unasked \gset

select t.signed_out();
select t.fails(:'reply', '42501', 'signed out cannot record a reply');

select t.login('maria');
select t.fails(:'reply', '42501', 'a logger cannot record a reply, even at her location');
select t.login('james');
select t.fails(:'reply', '42501', 'a logger at another location cannot record a reply');

select t.login('dana');
select t.ok((select public.record_reply(:req, :bright, 'We can come tomorrow.', 18000,
  '$30 visit fee', 'Tomorrow, morning', 'no', 'Parts extra.', false, 'Parts extra.',
  'Brightline replied: $180', 'Tomorrow morning')), 'dana records a reply');
select t.ok(not (select public.record_reply(:req, :bright, 'Again', 1, null, null, 'unknown',
  null, false, null, 't', 'b')), 'the same company replying twice changes nothing');
select t.fails(:'reply_unasked', '23503', 'a company that was not asked cannot reply');
select t.is(format($$select count(*) from public.quotes where request_id = %L$$, :req), 1,
  'one offer');
select t.is(format($$select count(*) from public.messages where request_id = %L$$, :req), 3,
  'the reply, the follow-up question and its answer are kept');
select t.is(format($$select count(*) from public.repair_requests
  where id = %L and status = 'replied'$$, :req), 1, 'the request has replies');
select t.is(format($$select count(*) from public.notifications
  where ref_id = %L and kind = 'reply'$$, :req), 1, 'the admin is told');

select id as quote from public.quotes where request_id = :req \gset
select format($$select public.approve_quote(%L, '2026-12-11', 'Brightline is booked',
  'Walk-in freezer · Burbank', 'Your service brief is ready', 'One minute')$$, :'quote')
  as approve \gset

select t.login('maria');
select t.is(format($$select count(*) from public.quotes where request_id = %L$$, :req), 0,
  'maria cannot read the offers');
select t.is(format($$select count(*) from public.request_recipients
  where request_id = %L and status = 'replied'$$, :req), 1, 'maria sees that someone replied');
select t.fails(:'approve', '42501', 'maria cannot approve');

select t.login('james');
select t.is(format($$select count(*) from public.quotes where request_id = %L$$, :req), 0,
  'james cannot read the offers');
select t.fails(:'approve', '42501', 'james cannot approve');

select t.signed_out();
select t.fails(:'approve', '42501', 'signed out cannot approve');

select t.login('dana');
select t.is(format($$select count(*) from public.quotes where request_id = %L$$, :req), 1,
  'dana reads the offers');
select t.changes(:'approve', 1, 'dana approves');
select t.changes(:'approve', 1, 'approving again is harmless');
select t.is(format($$select count(*) from public.repair_requests
  where id = %L and status = 'approved' and chosen_quote_id = %L$$, :req, :'quote'), 1,
  'the request is approved');
select t.is(format($$select count(*) from public.bookings
  where request_id = %L and due_on = '2026-12-11'$$, :req), 1, 'exactly one booking');
select t.is(format($$select count(*) from public.notifications
  where ref_id = %L and kind = 'booking' and user_id is null$$, :req), 2,
  'the admins get the booking and the brief');

select t.login('maria');
select t.is(format($$select count(*) from public.bookings where request_id = %L$$, :req), 1,
  'maria sees the visit on her schedule');
select t.is(format($$select count(*) from public.notifications
  where ref_id = %L and kind = 'booking'$$, :req), 2, 'maria is told too');

select t.login('james');
select t.is(format($$select count(*) from public.bookings where request_id = %L$$, :req), 0,
  'james does not see a Burbank booking');
