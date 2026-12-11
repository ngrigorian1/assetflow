-- Organizations, locations, people and access codes.
-- Rule for every table: enable RLS, add policies, revoke everything, then grant
-- select/insert/update/delete to signed-in users. Nothing is ever granted to anon.

create type public.user_role as enum ('admin', 'logger');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  assetflow_email text not null unique
);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  address text not null check (length(trim(address)) > 0),
  created_at timestamptz not null default now(),
  unique (id, org_id)
);
create unique index locations_name_per_org on public.locations (org_id, lower(name));

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  org_id uuid not null references public.organizations (id) on delete cascade,
  role public.user_role not null,
  display_name text not null check (length(trim(display_name)) > 0),
  -- Usernames are unique across the whole product, because people sign in with only a username.
  username text not null unique check (username ~ '^[a-z0-9._]{3,30}$'),
  location_id uuid,
  can_add_equipment boolean not null default false,
  disabled boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, org_id),
  foreign key (location_id, org_id) references public.locations (id, org_id),
  check (role = 'admin' or location_id is not null)
);
create index profiles_org on public.profiles (org_id);

-- Who is asking? Disabled people get null, so every policy below shuts them out.
create function public.current_org() returns uuid
language sql stable security definer set search_path = '' as
$$ select org_id from public.profiles where id = auth.uid() and not disabled $$;

create function public.current_role() returns public.user_role
language sql stable security definer set search_path = '' as
$$ select role from public.profiles where id = auth.uid() and not disabled $$;

create function public.current_location() returns uuid
language sql stable security definer set search_path = '' as
$$ select location_id from public.profiles where id = auth.uid() and not disabled $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce(public.current_role() = 'admin', false) $$;

create function public.can_add_equipment() returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce(
  (select role = 'admin' or can_add_equipment
     from public.profiles where id = auth.uid() and not disabled),
  false) $$;

revoke execute on function
  public.current_org(), public.current_role(), public.current_location(),
  public.is_admin(), public.can_add_equipment()
  from public, anon;
grant execute on function
  public.current_org(), public.current_role(), public.current_location(),
  public.is_admin(), public.can_add_equipment()
  to authenticated, service_role;

-- organizations
alter table public.organizations enable row level security;
create policy "members read their organization" on public.organizations
  for select to authenticated using (id = public.current_org());
revoke all on public.organizations from anon, authenticated;
grant select, insert, update, delete on public.organizations to authenticated, service_role;

-- locations
alter table public.locations enable row level security;
create policy "admin reads all locations, logger reads own" on public.locations
  for select to authenticated
  using (org_id = public.current_org() and (public.is_admin() or id = public.current_location()));
create policy "admin adds locations" on public.locations
  for insert to authenticated with check (org_id = public.current_org() and public.is_admin());
create policy "admin edits locations" on public.locations
  for update to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
create policy "admin deletes locations" on public.locations
  for delete to authenticated using (org_id = public.current_org() and public.is_admin());
revoke all on public.locations from anon, authenticated;
grant select, insert, update, delete on public.locations to authenticated, service_role;

-- profiles: created only by the seed or by redeem_access_code.
alter table public.profiles enable row level security;
create policy "admin reads the team, logger reads self" on public.profiles
  for select to authenticated
  using (org_id = public.current_org() and (public.is_admin() or id = auth.uid()));
create policy "admin manages loggers" on public.profiles
  for update to authenticated
  using (org_id = public.current_org() and public.is_admin() and role = 'logger')
  with check (org_id = public.current_org() and public.is_admin() and role = 'logger');
revoke all on public.profiles from anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated, service_role;

-- access codes: admin only.
create table public.access_codes (
  code text primary key check (code = upper(code)),
  org_id uuid not null references public.organizations (id) on delete cascade,
  location_id uuid not null,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references public.profiles (id) on delete set null,
  used_at timestamptz,
  revoked_at timestamptz,
  foreign key (location_id, org_id) references public.locations (id, org_id) on delete cascade,
  foreign key (created_by, org_id) references public.profiles (id, org_id) on delete cascade
);
alter table public.access_codes enable row level security;
create policy "admin manages access codes" on public.access_codes
  for all to authenticated
  using (org_id = public.current_org() and public.is_admin())
  with check (org_id = public.current_org() and public.is_admin());
revoke all on public.access_codes from anon, authenticated;
grant select, insert, update, delete on public.access_codes to authenticated, service_role;
