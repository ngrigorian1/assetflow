-- Demo data from DEMO_DATA.md. "Today" is Thursday, Dec 10, 2026.
-- Running this wipes every row in the app's tables, then loads the same data again.
-- psql variables: demo_password and email_domain (set by scripts/db.sh).
--
-- The story: Home shows a walk-in cooler waiting for quotes, a dishwasher repair to
-- review and a fryer repair that is booked (with its service brief). The ice machine is
-- healthy, so Maria can report "not making ice" live.

begin;
set local client_min_messages = warning;

-- Data first, then the sign-ins it pointed at.
truncate public.organizations cascade;
delete from auth.users where email like '%@login.assetflow.example';

insert into public.organizations (id, name, assetflow_email) values
  ('a0000000-0000-4000-8000-000000000001', 'Maple Grill', 'maplegrill@' || :'email_domain');

insert into public.locations (id, org_id, name, address, created_at) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'Burbank', '4120 W Olive Ave, Burbank, CA 91505', '2024-01-01'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
   'Glendale', '218 N Brand Blvd, Glendale, CA 91203', '2024-01-02');

select public.create_login('c0000000-0000-4000-8000-000000000001', 'dana', :'demo_password');
select public.create_login('c0000000-0000-4000-8000-000000000002', 'maria', :'demo_password');
select public.create_login('c0000000-0000-4000-8000-000000000003', 'james', :'demo_password');

insert into public.profiles (id, org_id, role, display_name, username, location_id, can_add_equipment) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'admin', 'Dana R.', 'dana', null, true),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
   'logger', 'Maria S.', 'maria', 'b0000000-0000-4000-8000-000000000001', true),
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001',
   'logger', 'James T.', 'james', 'b0000000-0000-4000-8000-000000000002', false);

insert into public.access_codes (code, org_id, location_id, created_by) values
  ('KQ7-4F2', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001');

-- Equipment: 01 ice machine, 02 walk-in cooler, 03 mixer (Burbank);
-- 04 fryer, 05 dishwasher (Glendale).
insert into public.equipment
  (id, org_id, location_id, name, model, serial, type, category, kind, area,
   purchased_on, store, price_cents, warranty_ends_on, created_at)
select ('e0000000-0000-4000-8000-0000000000' || v.n)::uuid,
       'a0000000-0000-4000-8000-000000000001'::uuid,
       ('b0000000-0000-4000-8000-00000000000' || v.loc)::uuid,
       v.name, v.model, v.serial, v.type, v.category::public.equipment_category,
       v.kind::public.machine_kind, v.area, v.bought::date, v.store, v.price::int,
       v.warranty::date, timestamptz '2024-03-14' + v.n::int * interval '1 minute'
from (values
  ('01', 1, 'Ice machine', 'Hoshizaki KM-515MAJ', 'M21984-07K', null, 'refrigeration_ice', 'ice',
   'bar', '2023-04-18', 'WebstaurantStore', 389900, '2028-04-18'),
  ('02', 1, 'Walk-in cooler', 'True TWT-48', '9114382', null, 'refrigeration_ice', 'cold',
   'back kitchen', '2021-08-02', 'Restaurant Depot', 319500, '2024-08-02'),
  ('03', 1, 'Stand mixer', 'Hobart HL200', '31-1488-216', null, 'food_prep', 'mixer',
   'prep area', '2025-03-14', 'Kitchen Supply Co.', 289900, '2027-03-14'),
  ('04', 2, 'Fryer', 'Pitco SG14', 'G19JD043112', null, 'cooking', 'fryer',
   'cook line', '2022-06-10', 'Restaurant Depot', 134900, '2023-06-10'),
  ('05', 2, 'Dishwasher', 'Hobart LXeR', '23-1190-554', null, 'dishwashing', 'other',
   'dish station', '2024-01-22', 'Kitchen Supply Co.', 649900, '2027-01-22')
) as v(n, loc, name, model, serial, type, category, kind, area, bought, store, price, warranty);

-- "Repair or replace" for the cooler.
update public.equipment
   set replacement_cents = 240000, next_repair_cents = 40000
 where id = 'e0000000-0000-4000-8000-000000000002';

-- The two companies Maple Grill has used. Their addresses cannot receive real email.
insert into public.providers (id, org_id, name, email, phone, source, is_usual) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'Arctic Service Co.', 'service@arcticservice.example', '(818) 555-0142', 'saved', true),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
   'Brightline Kitchen Repair', 'dispatch@brightline.example', '(818) 555-0177', 'saved', false);

insert into public.company_reviews (org_id, provider_id, face, note, created_at) values
  ('a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 4,
   'Fast and honest. Told us the price before starting.', '2026-09-16'),
  ('a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 3,
   'Good work. Arrived a little late.', '2026-07-09');

-- Past repairs.
insert into public.repairs
  (id, org_id, equipment_id, provider_id, issue, repaired_on, total_cents, parts_cents,
   labor_cents, parts_warranty_until, source) values
  ('f2000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001',
   'Descaled and replaced the water filter', '2026-05-21', 18500, 4500, 14000, null, 'email'),
  ('f2000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001',
   'Evaporator fan motor replaced', '2026-09-15', 62500, 24500, 38000, '2027-09-15', 'email'),
  ('f2000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001',
   'Door gasket and thermostat', '2026-02-11', 41500, 13500, 28000, null, 'email'),
  ('f2000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000002',
   'Thermocouple replaced', '2026-07-08', 21000, 6000, 15000, null, 'email');

-- Documents. The files themselves are not stored, only their entries.
insert into public.equipment_files
  (id, org_id, equipment_id, kind, storage_path, title, document_date, amount_cents)
select ('f1000000-0000-4000-8000-00000000000' || v.n)::uuid,
       'a0000000-0000-4000-8000-000000000001'::uuid,
       ('e0000000-0000-4000-8000-00000000000' || v.machine)::uuid,
       v.kind::public.file_kind,
       'a0000000-0000-4000-8000-000000000001/b0000000-0000-4000-8000-000000000001/seed/' || v.n,
       v.title, v.day::date, v.cents::int
from (values
  (1, 1, 'receipt', 'Purchase receipt', '2023-04-18', 389900),
  (2, 1, 'manual', 'Equipment manual', '2023-04-18', null),
  (3, 1, 'invoice', 'Invoice, Arctic', '2026-05-21', 18500),
  (4, 2, 'invoice', 'Invoice fan motor', '2026-09-15', 62500),
  (5, 2, 'invoice', 'Invoice door gasket', '2026-02-11', 41500)
) as v(n, machine, kind, title, day, cents);

insert into public.coverage_items
  (org_id, equipment_id, title, covered, ends_on, detail, source_document_id, position)
values
  ('a0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001',
   'Compressor and evaporator (parts)', true, '2028-04-18',
   'Manufacturer warranty, per the receipt. Confirm with them.',
   'f1000000-0000-4000-8000-000000000001', 1),
  ('a0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001',
   'Labor', false, '2026-04-18', 'Ended Apr 18, 2026',
   'f1000000-0000-4000-8000-000000000001', 2),
  ('a0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000002',
   'Replacement fan motor (parts)', true, '2027-09-15', 'Covered until Sep 15, 2027',
   'f1000000-0000-4000-8000-000000000004', 1);

-- 1. Open: the walk-in cooler is running warm. Waiting for the manager to get quotes.
insert into public.problem_reports
  (id, org_id, location_id, equipment_id, symptom, reported_by, steps_done, status, created_at) values
  ('f3000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000002', 0,
   'c0000000-0000-4000-8000-000000000002',
   '[{"title":"Shut the door all the way","tried":"Made sure the door shuts all the way","done":true},
     {"title":"Move anything blocking the vents","tried":"Moved everything away from the vents","done":true},
     {"title":"Wipe the dust off the air vents","done":false},
     {"title":"Keep the door shut for 30 minutes","done":false}]',
   'open', now() - interval '2 hours');

-- 2. Booked: Brightline comes tomorrow for the fryer. The service brief is ready.
insert into public.problem_reports
  (id, org_id, location_id, equipment_id, symptom, detail, reported_by, steps_done, status,
   created_at) values
  ('f3000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000004', 5,
   'Pilot light keeps going out', 'c0000000-0000-4000-8000-000000000003',
   '[{"title":"Open the gas valve all the way","tried":"Opened the gas valve all the way","done":true},
     {"title":"Relight the pilot using the label steps","tried":"Relit the pilot using the label steps","done":true}]',
   'open', now() - interval '1 day');
insert into public.repair_requests
  (id, org_id, equipment_id, report_id, sent_at, status, approved_at, created_at) values
  ('f4000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000004', 'f3000000-0000-4000-8000-000000000002',
   now() - interval '22 hours', 'approved', now() - interval '3 hours',
   now() - interval '22 hours');

-- 3. Finished: Arctic fixed the dishwasher on Monday. Nobody has rated the visit yet.
insert into public.problem_reports
  (id, org_id, location_id, equipment_id, symptom, reported_by, status, created_at) values
  ('f3000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000005', 2,
   'c0000000-0000-4000-8000-000000000003', 'closed', '2026-12-03 17:00+00');
insert into public.repair_requests
  (id, org_id, equipment_id, report_id, sent_at, status, approved_at, created_at) values
  ('f4000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000005', 'f3000000-0000-4000-8000-000000000003',
   '2026-12-03 18:00+00', 'fixed', '2026-12-04 17:00+00', '2026-12-03 18:00+00');

insert into public.request_recipients (org_id, request_id, provider_id, status)
select 'a0000000-0000-4000-8000-000000000001'::uuid,
       ('f4000000-0000-4000-8000-00000000000' || v.request)::uuid,
       ('d0000000-0000-4000-8000-00000000000' || v.company)::uuid, 'replied'
from (values (1, 1), (1, 2), (2, 1)) as v(request, company);

insert into public.quotes
  (id, org_id, request_id, provider_id, price_cents, fee_text, earliest_visit, parts_included,
   terms, raw_email, created_at) values
  ('f5000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'f4000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 24000,
   '$79 visit fee included', 'Tomorrow, 9 to 11 am', 'yes', '90-day guarantee on parts and labor',
   'We can come tomorrow between 9 and 11. $240 including the $79 visit and a new thermocouple if needed. 90-day guarantee.',
   now() - interval '20 hours'),
  ('f5000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
   'f4000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 31000,
   '$95 visit fee', 'Monday morning', 'no', '30-day labor guarantee',
   'We can be there Monday morning. About $310 with a $95 visit fee. Parts are extra.',
   now() - interval '18 hours'),
  ('f5000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001',
   'f4000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 27500,
   '$85 visit fee included', 'Monday morning', 'yes', '90-day labor guarantee',
   'We can come Monday morning. $275 including the drain pump seal. 90-day labor guarantee.',
   '2026-12-04 01:00+00');
update public.repair_requests set chosen_quote_id = 'f5000000-0000-4000-8000-000000000001'
  where id = 'f4000000-0000-4000-8000-000000000001';
update public.repair_requests set chosen_quote_id = 'f5000000-0000-4000-8000-000000000003'
  where id = 'f4000000-0000-4000-8000-000000000002';

-- The emails behind those offers.
insert into public.messages (org_id, request_id, provider_id, direction, subject, body, created_at)
select q.org_id, q.request_id, q.provider_id, 'out',
       e.name || ' repair, ' || l.name || ': quote request',
       'Hello,' || chr(10) || chr(10) || 'Our ' || lower(e.name) || ' in ' || l.name ||
       ' needs a repair. Please reply with your price, your earliest visit, and whether parts are included.' ||
       chr(10) || chr(10) || 'Thank you,' || chr(10) || 'Dana R.',
       r.sent_at
from public.quotes q
join public.repair_requests r on r.id = q.request_id
join public.equipment e on e.id = r.equipment_id
join public.locations l on l.id = e.location_id;
insert into public.messages (org_id, request_id, provider_id, direction, body, created_at)
select org_id, request_id, provider_id, 'in', raw_email, created_at from public.quotes;

insert into public.bookings (org_id, equipment_id, request_id, provider_id, due_on, visit_text)
values
  ('a0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000004',
   'f4000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002',
   '2026-12-11', 'Tomorrow, 9 to 11 am');

insert into public.repairs
  (id, org_id, equipment_id, provider_id, request_id, issue, repaired_on, total_cents,
   parts_cents, labor_cents, source) values
  ('f2000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000001',
   'f4000000-0000-4000-8000-000000000002', 'Drain pump seal replaced', '2026-12-07', 27500,
   6500, 21000, 'email');
insert into public.invoices
  (id, org_id, equipment_id, provider_id, request_id, repair_id, invoice_number, invoice_date,
   total_cents, estimate_cents, lines, decision) values
  ('f6000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000001',
   'f4000000-0000-4000-8000-000000000002', 'f2000000-0000-4000-8000-000000000005', '5208',
   '2026-12-07', 27500, 27500,
   '[{"label":"Visit fee","cents":8500},{"label":"Labor","cents":12500},{"label":"Parts","cents":6500}]',
   'accepted');

-- Upkeep. Nothing is overdue, so Home stays about the repairs.
insert into public.upkeep_tasks
  (id, org_id, equipment_id, title, frequency, needs_technician, assignee_id, first_due)
select ('f7000000-0000-4000-8000-00000000000' || v.n)::uuid,
       'a0000000-0000-4000-8000-000000000001'::uuid,
       ('e0000000-0000-4000-8000-00000000000' || v.machine)::uuid,
       v.title, v.frequency::public.upkeep_frequency, v.who is null,
       ('c0000000-0000-4000-8000-00000000000' || v.who)::uuid, v.due::date
from (values
  (1, 1, 'Replace water filter', 'Every 6 months', 2, '2026-12-18'),
  (2, 2, 'Clean condenser coils', 'Every 3 months', 2, '2026-12-15'),
  (3, 4, 'Boil out the fry pot', 'Monthly', 3, '2026-12-21'),
  (4, 5, 'Dishwasher descale', 'Every 3 months', 3, '2027-01-06'),
  (5, 1, 'Ice machine deep clean', 'Every 6 months', null, '2027-01-14')
) as v(n, machine, title, frequency, who, due);

insert into public.notifications
  (org_id, location_id, user_id, kind, title, body, ref_type, ref_id, read_at, created_at) values
  ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', null,
   'problem', 'Maria S. reported a problem', 'Walk-in cooler is running warm',
   'problem_report', 'f3000000-0000-4000-8000-000000000001', null, now() - interval '2 hours'),
  ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', null,
   'booking', 'Your service brief is ready', 'One minute to read before Brightline arrives',
   'service_brief', 'f4000000-0000-4000-8000-000000000001', null, now() - interval '3 hours');

commit;
