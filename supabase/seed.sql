-- Demo data from DEMO_DATA.md. "Today" is Thursday, Dec 10, 2026.
-- Running this wipes every row in the app's tables, then loads the same data again.
-- psql variable: demo_password (set by scripts/db.sh).

begin;
set local client_min_messages = warning;

-- Data first, then the sign-ins it pointed at.
truncate public.organizations cascade;
delete from auth.users where email like '%@login.assetflow.example';

insert into public.organizations (id, name, assetflow_email) values
  ('a0000000-0000-4000-8000-000000000001', 'Maple Grill', 'maplegrill@jobs.assetflow.example');

insert into public.locations (id, org_id, name, address, created_at) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'Burbank', '4120 W Olive Ave, Burbank, CA 91505', '2024-01-01'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
   'Glendale', '218 N Brand Blvd, Glendale, CA 91203', '2024-01-02'),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001',
   'Pasadena', '96 E Colorado Blvd, Pasadena, CA 91105', '2024-01-03');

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

-- Equipment: 01 freezer, 02 mixer, 03 hood, 04 dish machine, 05 water heater (Burbank);
-- 06 exhaust fan, 07 prep fridge, 08 ice machine, 09 fryer (Glendale).
-- Only the freezer has a replacement price (set just after the machines are added).
insert into public.equipment
  (id, org_id, location_id, name, model, serial, type, category, kind, area,
   purchased_on, store, price_cents, warranty_ends_on, next_service_on, created_at)
select ('e0000000-0000-4000-8000-0000000000' || v.n)::uuid,
       'a0000000-0000-4000-8000-000000000001'::uuid,
       ('b0000000-0000-4000-8000-00000000000' || v.loc)::uuid,
       v.name, v.model, v.serial, v.type, v.category::public.equipment_category,
       v.kind::public.machine_kind, v.area, v.bought::date, v.store, v.price::int,
       v.warranty::date, v.service::date, timestamptz '2024-03-14' + v.n::int * interval '1 minute'
from (values
  ('01', 1, 'Walk-in freezer', 'WF-2200', '40918-C', null, 'refrigeration_ice', 'cold', 'back kitchen',
   '2024-03-14', null, 130000, '2026-06-30', null),
  ('02', 1, 'KitchenAid 7-qt mixer', '7QT-4410', 'W31822094', 'Food prep', 'food_prep', 'mixer', null,
   '2025-03-14', 'Kitchen Supply Co.', 52900, '2028-03-14', null),
  ('03', 1, 'Kitchen hood', null, null, null, 'other', 'other', null,
   null, null, null, null, null),
  ('04', 1, 'Dish machine', null, null, null, 'dishwashing', 'other', null,
   null, null, null, '2028-01-15', null),
  ('05', 1, 'Water heater', null, null, null, 'dishwashing', 'other', null,
   null, null, null, null, '2027-01-06'),
  ('06', 2, 'Kitchen exhaust fan', null, null, null, 'other', 'other', null,
   null, null, null, null, null),
  ('07', 2, 'Prep refrigerator', null, null, null, 'refrigeration_ice', 'cold', null,
   null, null, null, '2027-08-15', null),
  ('08', 2, 'Ice machine', null, null, null, 'refrigeration_ice', 'ice', null,
   null, null, null, null, null),
  ('09', 2, 'Fryer', null, null, null, 'cooking', 'fryer', null,
   null, null, null, '2025-12-31', null)
) as v(n, loc, name, model, serial, type, category, kind, area, bought, store, price, warranty, service);

update public.equipment
   set replacement_cents = 240000, next_repair_cents = 40000
 where id = 'e0000000-0000-4000-8000-000000000001';

-- Freezer documents. The files themselves are uploaded by later milestones.
insert into public.equipment_files
  (id, org_id, equipment_id, kind, storage_path, title, document_date, amount_cents)
select ('f1000000-0000-4000-8000-00000000000' || v.n)::uuid,
       'a0000000-0000-4000-8000-000000000001'::uuid,
       'e0000000-0000-4000-8000-000000000001'::uuid,
       v.kind::public.file_kind,
       'a0000000-0000-4000-8000-000000000001/b0000000-0000-4000-8000-000000000001/seed/' || v.file,
       v.title, v.day::date, v.cents::int
from (values
  (1, 'invoice', 'invoice-door-gasket.pdf', 'Invoice door gasket', '2026-10-03', 14000),
  (2, 'invoice', 'invoice-fan-motor.pdf', 'Invoice fan motor', '2026-06-12', 41500),
  (3, 'invoice', 'invoice-diagnostic.pdf', 'Invoice diagnostic', '2026-02-20', 58500),
  (4, 'receipt', 'purchase-receipt.pdf', 'Purchase receipt', '2024-03-14', 130000),
  (5, 'manual', 'equipment-manual.pdf', 'Equipment manual', '2024-03-14', null)
) as v(n, kind, file, title, day, cents);

insert into public.coverage_items
  (org_id, equipment_id, title, covered, ends_on, detail, source_document_id, position)
values
  ('a0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001',
   'Replacement fan motor (parts)', true, '2026-12-20', 'Covered until Dec 20, 2026',
   'f1000000-0000-4000-8000-000000000002', 1),
  ('a0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001',
   'Labor on that repair', false, null, 'Not covered. The invoice lists no labor guarantee.',
   'f1000000-0000-4000-8000-000000000002', 2),
  ('a0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001',
   'Manufacturer warranty', false, '2026-06-30', 'Ended Jun 30, 2026, per the receipt',
   'f1000000-0000-4000-8000-000000000004', 3);

-- Companies: 01 Arctic, 02 Brightline, 03 Coolpoint (saved); 04 ProChill, 05 Valley, 06 Metro (nearby).
insert into public.providers
  (id, org_id, name, email, phone, source, is_usual, rating, distance_miles) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'Arctic Service Co.', 'service@arcticservice.example', '(818) 555-0142', 'saved', true, null, null),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
   'Brightline Refrigeration', 'dispatch@brightline.example', '(818) 555-0177', 'saved', false, null, null),
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001',
   'Coolpoint Service', 'service@coolpoint.example', '(626) 555-0119', 'saved', false, null, null),
  ('d0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001',
   'ProChill Burbank', 'hello@prochillburbank.example', '(818) 555-0163', 'nearby', false, 4.7, 3),
  ('d0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000001',
   'Valley Cold Systems', 'quotes@valleycold.example', null, 'nearby', false, 4.4, 6),
  ('d0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000001',
   'Metro Restaurant Repair', 'service@metrorepair.example', null, 'nearby', false, 4.5, 8);

insert into public.company_reviews (org_id, provider_id, face, note, created_at) values
  ('a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 3,
   'Fast and honest. Told us the fan motor price before starting.', '2026-10-03'),
  ('a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000003', 2,
   'Good diagnosis, but the invoice came in higher than the quote.', '2026-11-05'),
  ('a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 4,
   'On time, tidy, and checked the whole unit for free.', '2026-03-18');

insert into public.service_agreements
  (id, org_id, equipment_id, provider_id, visits_per_year, next_visit) values
  ('a5000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000008', 'd0000000-0000-4000-8000-000000000003', 2, '2027-01-14'),
  -- The exhaust fan shows "Under contract"; the demo data names no company.
  ('a5000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000006', null, null, null);

insert into public.repairs
  (id, org_id, equipment_id, provider_id, issue, repaired_on, total_cents, parts_cents,
   labor_cents, parts_warranty_until, source) values
  ('f2000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001',
   'Door gasket replaced', '2026-10-03', 14000, 4000, 10000, null, 'email'),
  ('f2000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001',
   'Evaporator fan motor', '2026-06-12', 41500, 11500, 30000, '2026-12-20', 'email'),
  ('f2000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000003',
   'Diagnostic and thermostat', '2026-02-20', 58500, null, null, null, 'email'),
  ('f2000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000008', 'd0000000-0000-4000-8000-000000000003',
   'Water inlet valve replaced', '2026-11-05', 31000, 6000, 22000, null, 'email'),
  ('f2000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000007', 'd0000000-0000-4000-8000-000000000002',
   'Door seal replaced', '2026-03-18', 16500, 4500, 12000, null, 'email');

-- Open repair 1: the freezer is running warm. Maria reported it and did 2 steps.
insert into public.problem_reports
  (id, org_id, location_id, equipment_id, symptom, reported_by, steps_done, status, created_at) values
  ('f3000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'b0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 0,
   'c0000000-0000-4000-8000-000000000002',
   '[{"title":"Check the door is fully closed","done":true},
     {"title":"Clear anything blocking the vents","done":true},
     {"title":"Wait 30 minutes, then read the display","done":false},
     {"title":"Note when it started","done":false}]',
   'open', now() - interval '2 hours');

-- Open repair 2: the ice machine invoice is $70 over Coolpoint's $240 quote.
insert into public.repair_requests
  (id, org_id, equipment_id, sent_at, status, approved_at, created_at) values
  ('f4000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000008', '2026-11-02 17:00+00', 'invoiced',
   '2026-11-03 17:00+00', '2026-11-02 17:00+00');
insert into public.request_recipients (org_id, request_id, provider_id, status) values
  ('a0000000-0000-4000-8000-000000000001', 'f4000000-0000-4000-8000-000000000001',
   'd0000000-0000-4000-8000-000000000003', 'replied');
insert into public.quotes (id, org_id, request_id, provider_id, price_cents, lines, created_at) values
  ('f5000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'f4000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000003', 24000,
   '[{"label":"Visit fee","cents":3000},{"label":"Labor","cents":15000},{"label":"Parts","cents":6000}]',
   '2026-11-02 20:00+00');
update public.repair_requests set chosen_quote_id = 'f5000000-0000-4000-8000-000000000001'
  where id = 'f4000000-0000-4000-8000-000000000001';
update public.repairs set request_id = 'f4000000-0000-4000-8000-000000000001'
  where id = 'f2000000-0000-4000-8000-000000000004';
insert into public.invoices
  (id, org_id, equipment_id, provider_id, request_id, repair_id, invoice_date, total_cents,
   estimate_cents, lines, flagged_over_estimate, over_by_cents, decision) values
  ('f6000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000008', 'd0000000-0000-4000-8000-000000000003',
   'f4000000-0000-4000-8000-000000000001', 'f2000000-0000-4000-8000-000000000004',
   '2026-11-05', 31000, 24000,
   '[{"label":"Visit fee","cents":3000},{"label":"Labor","cents":22000},{"label":"Parts","cents":6000}]',
   true, 7000, 'open');

-- The fan motor invoice, already paid. "Ask Arctic about the fan motor" attaches it.
insert into public.invoices
  (id, org_id, equipment_id, provider_id, repair_id, invoice_number, invoice_date, total_cents,
   lines, decision) values
  ('f6000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
   'e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001',
   'f2000000-0000-4000-8000-000000000002', '4471', '2026-06-12', 41500,
   '[{"label":"Parts","cents":11500},{"label":"Labor","cents":30000}]', 'accepted');

-- Upkeep: 01 coils, 02 gasket, 03 defrost, 04 gas, 05 ice filter, 06 ice service,
-- 07 hood, 08 descale.
insert into public.upkeep_tasks
  (id, org_id, equipment_id, title, frequency, needs_technician, assignee_id, first_due,
   covered_by_agreement_id)
select ('f7000000-0000-4000-8000-00000000000' || v.n)::uuid,
       'a0000000-0000-4000-8000-000000000001'::uuid,
       ('e0000000-0000-4000-8000-00000000000' || v.machine)::uuid,
       v.title, v.frequency::public.upkeep_frequency, v.who is null,
       ('c0000000-0000-4000-8000-00000000000' || v.who)::uuid, v.due::date, v.agreement::uuid
from (values
  (1, 1, 'Clean condenser coils', 'Every 3 months', 2, '2026-12-11', null),
  (2, 1, 'Check door gasket', 'Monthly', 2, '2026-12-08', null),
  (3, 1, 'Defrost and clean interior', 'Every 6 months', null, '2027-01-15', null),
  (4, 9, 'Gas line safety check', 'Yearly', null, '2026-12-13', null),
  (5, 8, 'Replace ice machine filter', 'Every 6 months', 3, '2026-12-18', null),
  (6, 8, 'Ice machine service visit', 'Every 6 months', null, '2027-01-14',
   'a5000000-0000-4000-8000-000000000001'),
  (7, 3, 'Hood cleaning visit', 'Every 3 months', null, '2026-12-29', null),
  (8, 4, 'Dish machine descale', 'Every 3 months', 2, '2027-01-06', null)
) as v(n, machine, title, frequency, who, due, agreement);

-- The hood cleaning is already booked.
insert into public.bookings (org_id, equipment_id, upkeep_task_id, due_on) values
  ('a0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000003',
   'f7000000-0000-4000-8000-000000000007', '2026-12-29');

insert into public.notifications
  (org_id, location_id, user_id, kind, title, body, ref_type, ref_id, read_at, created_at) values
  ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', null,
   'problem', 'Maria S. reported a problem', 'Walk-in freezer is running warm',
   'problem_report', 'f3000000-0000-4000-8000-000000000001', null, now() - interval '2 hours'),
  ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', null,
   'maintenance', 'Maintenance due Friday', 'Clean condenser coils · Burbank',
   'upkeep_task', 'f7000000-0000-4000-8000-000000000001', now() - interval '20 hours',
   now() - interval '1 day'),
  ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001',
   'c0000000-0000-4000-8000-000000000002',
   'maintenance', 'Clean condenser coils on Friday', 'Walk-in freezer · Burbank',
   'upkeep_task', 'f7000000-0000-4000-8000-000000000001', null, now() - interval '1 day');

commit;
