-- A limit on AI calls, so one person (or a stolen sign-in) cannot run up the bill
-- (INTEGRATIONS 5). The table is private: the app can only ask for one more call.
create schema if not exists app_private;

create table app_private.ai_calls (
  user_id uuid not null references auth.users (id) on delete cascade,
  called_at timestamptz not null default now()
);
create index ai_calls_recent on app_private.ai_calls (user_id, called_at);
alter table app_private.ai_calls enable row level security;

-- True, and counted, if this person has made fewer than 30 calls in the last hour.
create function public.claim_ai_call() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if public.current_org() is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  -- One at a time per person, so parallel calls cannot slip past the limit.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  delete from app_private.ai_calls
    where user_id = auth.uid() and called_at < now() - interval '1 hour';
  if (select count(*) from app_private.ai_calls where user_id = auth.uid()) >= 30 then
    return false;
  end if;
  insert into app_private.ai_calls (user_id) values (auth.uid());
  return true;
end $$;
revoke execute on function public.claim_ai_call() from public, anon;
grant execute on function public.claim_ai_call() to authenticated;
