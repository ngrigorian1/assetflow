-- Private file storage, and the one way to create an account with an access code.

-- Files live at {org_id}/{location_id}/{file name}.
insert into storage.buckets (id, name, public, file_size_limit)
values ('equipment-files', 'equipment-files', false, 10485760);

create policy "read equipment files at your location" on storage.objects
  for select to authenticated
  using (bucket_id = 'equipment-files'
         and (storage.foldername(name))[1] = public.current_org()::text
         and (public.is_admin() or (storage.foldername(name))[2] = public.current_location()::text));
create policy "upload equipment files at your location" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'equipment-files'
              and (storage.foldername(name))[1] = public.current_org()::text
              and (public.is_admin()
                   or (storage.foldername(name))[2] = public.current_location()::text));
create policy "admin replaces equipment files" on storage.objects
  for update to authenticated
  using (bucket_id = 'equipment-files'
         and (storage.foldername(name))[1] = public.current_org()::text and public.is_admin());
create policy "admin deletes equipment files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'equipment-files'
         and (storage.foldername(name))[1] = public.current_org()::text and public.is_admin());

-- Creates a sign-in for a username. People type only the username; the address is internal.
-- Not callable from the app: used by the seed and by redeem_access_code.
create function public.create_login(p_id uuid, p_username text, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(p_username) || '@login.assetflow.example';
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(),
    '', '', '', '');
  insert into auth.identities (
    user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (
    p_id, p_id::text, 'email',
    jsonb_build_object('sub', p_id::text, 'email', v_email, 'email_verified', true),
    null, now(), now());
end $$;
revoke execute on function public.create_login(uuid, text, text)
  from public, anon, authenticated, service_role;

-- Turns an unused code into a logger account, all or nothing.
-- Only the server (service role) may call it: the app reaches it through an Edge Function,
-- so nothing is granted to signed-out users.
create function public.redeem_access_code(
  p_code text, p_name text, p_username text, p_password text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_code public.access_codes;
  v_user uuid := gen_random_uuid();
  v_username text := lower(trim(coalesce(p_username, '')));
begin
  -- Lock the row so one code cannot be used twice at the same moment.
  select * into v_code from public.access_codes
    where code = upper(trim(coalesce(p_code, ''))) for update;
  if not found then raise exception 'code_not_found'; end if;
  if v_code.used_at is not null then raise exception 'code_used'; end if;
  if v_code.revoked_at is not null then raise exception 'code_revoked'; end if;
  if v_code.expires_at <= now() then raise exception 'code_expired'; end if;
  if length(trim(coalesce(p_name, ''))) = 0 then raise exception 'name_required'; end if;
  if v_username !~ '^[a-z0-9._]{3,30}$' then raise exception 'username_invalid'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'password_too_short'; end if;
  if exists (select 1 from public.profiles where username = v_username) then
    raise exception 'username_taken';
  end if;

  perform public.create_login(v_user, v_username, p_password);
  insert into public.profiles (id, org_id, role, display_name, username, location_id)
    values (v_user, v_code.org_id, 'logger', trim(p_name), v_username, v_code.location_id);
  update public.access_codes set used_by = v_user, used_at = now() where code = v_code.code;
  return v_user;
end $$;
revoke execute on function public.redeem_access_code(text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.redeem_access_code(text, text, text, text) to service_role;
