-- "Repair or replace?" (SPEC 5.5) needs to know what a new machine costs and what the next
-- repair is likely to cost. Both are empty for machines nobody has priced.
-- Row-level security and grants are the table's, so nothing new to grant.
alter table public.equipment
  add column replacement_cents integer check (replacement_cents > 0),
  add column next_repair_cents integer check (next_repair_cents > 0);

-- The demo freezer, so a database that already has data does not need a reset.
update public.equipment
   set replacement_cents = 240000, next_repair_cents = 40000
 where id = 'e0000000-0000-4000-8000-000000000001';
