-- Reporting a problem: tell the admins, and let a logger see who will be told.

-- The "Your manager has been told" screen names the admin. A logger cannot read other
-- profiles, so this hands out only the name of their own organization's first admin.
create function public.admin_name() returns text
language sql stable security definer set search_path = '' as $$
  select p.display_name
  from public.profiles p
  where p.org_id = public.current_org() and p.role = 'admin' and not p.disabled
  order by p.created_at, p.username
  limit 1
$$;
revoke execute on function public.admin_name() from public, anon;
grant execute on function public.admin_name() to authenticated, service_role;

-- A logger's report makes one notification for the admins. Loggers cannot write
-- notifications themselves, so the database does it. Admins and the seed make none.
create function public.notify_problem_report() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_reporter text;
  v_machine text;
begin
  if public.current_role() = 'logger' then
    select display_name into v_reporter from public.profiles where id = new.reported_by;
    select name into v_machine from public.equipment where id = new.equipment_id;
    insert into public.notifications
      (org_id, location_id, user_id, kind, title, body, ref_type, ref_id)
    values (
      new.org_id, new.location_id, null, 'problem',
      v_reporter || ' reported a problem',
      case new.symptom
        when 0 then v_machine || ' is running warm'
        when 1 then v_machine || ' won''t turn on'
        when 2 then v_machine || ' is leaking'
        when 3 then v_machine || ' is making an odd noise'
        when 4 then v_machine || ' is showing an error'
        else v_machine || ': ' || trim(new.detail)
      end,
      'problem_report', new.id);
  end if;
  return new;
end $$;
revoke execute on function public.notify_problem_report() from public, anon;

create trigger notify_problem_report after insert on public.problem_reports
  for each row execute function public.notify_problem_report();
