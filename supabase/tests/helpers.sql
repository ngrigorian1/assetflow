-- Test helpers. Created inside the test transaction, so they vanish on rollback.
create schema t;
grant usage on schema t to public;

-- Act as a signed-in person.
create function t.login(p_username text) returns void language plpgsql as $$
declare v_id uuid;
begin
  perform set_config('role', 'none', true);
  select id into strict v_id from auth.users
    where email = p_username || '@login.assetflow.example';
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create function t.signed_out() returns void language plpgsql as $$
begin
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'anon', true);
end $$;

create function t.server() returns void language plpgsql as $$
begin
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'service_role', true);
end $$;

-- Back to the database owner.
create function t.owner() returns void language plpgsql as $$
begin
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

create function t.ok(p_condition boolean, p_label text) returns void language plpgsql as $$
begin
  if p_condition is not true then raise exception 'FAIL: %', p_label; end if;
  raise info 'ok - %', p_label;
end $$;

create function t.is(p_sql text, p_expected bigint, p_label text) returns void language plpgsql as $$
declare v bigint;
begin
  execute p_sql into v;
  if v is distinct from p_expected then
    raise exception 'FAIL: % (expected %, got %)', p_label, p_expected, v;
  end if;
  raise info 'ok - %', p_label;
end $$;

-- How many rows a write touched. Row-level security makes forbidden updates touch 0.
create function t.changes(p_sql text, p_expected bigint, p_label text) returns void
language plpgsql as $$
declare v bigint;
begin
  execute p_sql;
  get diagnostics v = row_count;
  if v <> p_expected then
    raise exception 'FAIL: % (expected % rows changed, got %)', p_label, p_expected, v;
  end if;
  raise info 'ok - %', p_label;
end $$;

-- The statement must fail with this error code or message.
create function t.fails(p_sql text, p_error text, p_label text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlstate = p_error or position(p_error in sqlerrm) > 0 then
      raise info 'ok - %', p_label;
      return;
    end if;
    raise exception 'FAIL: % (wrong error: % %)', p_label, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL: % (it was allowed)', p_label;
end $$;
