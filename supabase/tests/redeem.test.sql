-- Joining with an access code. Starts from the demo data.
\set mg '''a0000000-0000-4000-8000-000000000001'''
\set burbank '''b0000000-0000-4000-8000-000000000001'''
\set dana '''c0000000-0000-4000-8000-000000000001'''

insert into public.access_codes (code, org_id, location_id, created_by, revoked_at, expires_at)
values
  ('REV-000', :mg, :burbank, :dana, now(), now() + interval '7 days'),
  ('OLD-000', :mg, :burbank, :dana, null, now() - interval '1 minute'),
  ('NEW-000', :mg, :burbank, :dana, null, now() + interval '7 days');
create table t.before as select count(*) as users from auth.users;
grant select on t.before to public;

select t.signed_out();
select t.fails($$select public.redeem_access_code('KQ7-4F2', 'A', 'aaa', 'password123')$$,
  '42501', 'signed out cannot call the join function directly');
select t.login('maria');
select t.fails($$select public.redeem_access_code('KQ7-4F2', 'A', 'aaa', 'password123')$$,
  '42501', 'the app cannot call the join function directly');
select t.fails($$select public.create_login(gen_random_uuid(), 'aaa', 'password123')$$,
  '42501', 'the app cannot create sign-ins');

select t.server();
select t.fails($$select public.redeem_access_code('NOPE-00', 'A', 'newperson', 'password123')$$,
  'code_not_found', 'a wrong code fails');
select t.fails($$select public.redeem_access_code('REV-000', 'A', 'newperson', 'password123')$$,
  'code_revoked', 'a revoked code fails');
select t.fails($$select public.redeem_access_code('OLD-000', 'A', 'newperson', 'password123')$$,
  'code_expired', 'a code older than 7 days fails');
select t.fails($$select public.redeem_access_code('NEW-000', 'A', 'newperson', 'short77')$$,
  'password_too_short', 'a password under 8 characters fails');
select t.fails($$select public.redeem_access_code('NEW-000', 'A', 'Maria', 'password123')$$,
  'username_taken', 'a username already taken fails');
select t.fails($$select public.redeem_access_code('NEW-000', '  ', 'newperson', 'password123')$$,
  'name_required', 'a blank name fails');
select t.owner();
select t.is('select count(*) from auth.users', (select users from t.before),
  'failed attempts create no sign-in');

select t.server();
select public.redeem_access_code(' kq7-4f2 ', 'Sam P.', 'Sam', 'password123');
select t.owner();
select t.is(format($$select count(*) from public.profiles where username = 'sam'
  and role = 'logger' and display_name = 'Sam P.' and org_id = %L and location_id = %L
  and not can_add_equipment and not disabled$$, :mg, :burbank), 1,
  'a valid code creates a logger in the right organization and location');
select t.is($$select count(*) from auth.users u join auth.identities i on i.user_id = u.id
  where u.email = 'sam@login.assetflow.example'
    and u.encrypted_password = extensions.crypt('password123', u.encrypted_password)$$, 1,
  'the new sign-in works with the chosen password');
select t.is($$select count(*) from public.access_codes c join public.profiles p on p.id = c.used_by
  where c.code = 'KQ7-4F2' and c.used_at is not null and p.username = 'sam'$$, 1,
  'the code is marked used');
select t.server();
select t.fails($$select public.redeem_access_code('KQ7-4F2', 'B', 'second', 'password123')$$,
  'code_used', 'a code works only once');
select t.owner();
select t.login('sam');
select t.is('select count(*) from public.equipment', 5, 'the new logger sees Burbank equipment only');
select t.owner();
