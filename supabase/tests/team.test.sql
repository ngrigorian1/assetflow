-- What the Team screen and Add a location do. Starts from the demo data.
\set mg '''a0000000-0000-4000-8000-000000000001'''
\set burbank '''b0000000-0000-4000-8000-000000000001'''
\set dana '''c0000000-0000-4000-8000-000000000001'''

-- Only the admin adds locations and access codes.
select t.login('maria');
select t.fails(format($$insert into public.access_codes (code, org_id, location_id, created_by)
  values ('AAA-222', %L, %L, auth.uid())$$, :mg, :burbank), '42501',
  'a logger cannot make an access code, even for their own location');
select t.fails(format($$insert into public.locations (org_id, name, address)
  values (%L, 'Maria''s', '1 Main St')$$, :mg), '42501', 'a logger cannot add a location');
select t.signed_out();
select t.fails(format($$insert into public.locations (org_id, name, address)
  values (%L, 'Nobody''s', '1 Main St')$$, :mg), '42501', 'signed out cannot add a location');

select t.login('dana');
select t.changes(format($$insert into public.locations (org_id, name, address)
  values (%L, 'Studio City', '12 Ventura Blvd')$$, :mg), 1, 'the admin adds a location');
select t.fails(format($$insert into public.locations (org_id, name, address)
  values (%L, 'burbank', '1 Main St')$$, :mg), '23505',
  'a name already used is refused, whatever the capitals');
select t.fails(format($$insert into public.locations (org_id, name, address)
  values (%L, 'No address', '  ')$$, :mg), '23514', 'an address is required');
select t.changes(format($$insert into public.access_codes (code, org_id, location_id, created_by)
  values ('AAA-222', %L, %L, auth.uid())$$, :mg, :burbank), 1, 'the admin makes a Burbank code');

-- Someone joins with it and sees Burbank only.
select t.server();
select public.redeem_access_code('AAA-222', 'Sam P.', 'sam', 'password123');
select t.login('sam');
select t.is('select count(*) from public.locations', 1, 'the new logger sees one location');
select t.is(format('select count(*) from public.equipment where location_id <> %L', :burbank), 0,
  'the new logger sees no other location''s equipment');
select t.is('select count(*) from public.equipment', 5, 'the new logger sees Burbank equipment');

-- Removing access, then Undo.
select t.login('dana');
select t.changes($$update public.profiles set disabled = true where username = 'sam'$$, 1,
  'the admin removes access');
select t.login('sam');
select t.is('select count(*) from public.profiles', 0,
  'a removed person cannot even load their profile, so sign-in is refused');
select t.is('select count(*) from public.equipment', 0, 'a removed person sees no equipment');
select t.changes($$update public.profiles set disabled = false where username = 'sam'$$, 0,
  'a removed person cannot restore themselves');
select t.login('dana');
select t.changes($$update public.profiles set disabled = false where username = 'sam'$$, 1,
  'the admin presses Undo');
select t.login('sam');
select t.is('select count(*) from public.equipment', 5, 'access is back');

-- Permission switch.
select t.changes($$update public.profiles set can_add_equipment = true where username = 'sam'$$, 0,
  'a logger cannot give themselves permission to add equipment');
select t.login('dana');
select t.changes($$update public.profiles set can_add_equipment = true where username = 'sam'$$, 1,
  'the admin lets them add equipment');
select t.owner();
