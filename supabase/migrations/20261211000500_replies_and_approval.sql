-- A company's reply arriving, and the admin approving one. Each happens in one step, so
-- a lost connection can never leave half of it saved. Both run with the caller's own
-- rights, so row-level security still applies.

-- Saves a reply: the email, the offer read from it, and a notification. Returns false if
-- this company already answered (the same email delivered twice changes nothing).
create function public.record_reply(
  p_request uuid,
  p_provider uuid,
  p_text text,
  p_price_cents integer,
  p_fee text,
  p_visit text,
  p_parts public.parts_included,
  p_terms text,
  p_needs_reading boolean,
  -- The company's answer to AssetFlow's one automatic follow-up, if there was one.
  p_follow_up_answer text,
  p_title text,
  p_body text
) returns boolean
language plpgsql set search_path = '' as $$
declare
  v_request public.repair_requests;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can record a reply' using errcode = '42501';
  end if;
  -- Locked, so two replies at once are handled one after the other.
  select * into v_request from public.repair_requests where id = p_request for update;
  if not found then
    raise exception 'No such request' using errcode = '42501';
  end if;
  if not exists (select 1 from public.request_recipients
                 where request_id = p_request and provider_id = p_provider) then
    raise exception 'That company was not asked' using errcode = '23503';
  end if;
  if v_request.status not in ('sent', 'replied')
     or exists (select 1 from public.quotes
                where request_id = p_request and provider_id = p_provider) then
    return false;
  end if;

  insert into public.messages (org_id, request_id, provider_id, direction, body, created_at)
  values (v_request.org_id, p_request, p_provider, 'in', p_text, clock_timestamp());
  insert into public.quotes
    (org_id, request_id, provider_id, price_cents, fee_text, earliest_visit, parts_included,
     terms, needs_human_reading, raw_email)
  values
    (v_request.org_id, p_request, p_provider, p_price_cents, p_fee, p_visit, p_parts,
     p_terms, p_needs_reading, p_text);
  if p_follow_up_answer is not null then
    insert into public.messages
      (org_id, request_id, provider_id, direction, from_assistant, body, created_at)
    values (v_request.org_id, p_request, p_provider, 'out', true,
            'Thanks. Are parts included, and is there a labor guarantee?', clock_timestamp());
    insert into public.messages (org_id, request_id, provider_id, direction, body, created_at)
    values (v_request.org_id, p_request, p_provider, 'in', p_follow_up_answer, clock_timestamp());
  end if;
  update public.request_recipients set status = 'replied'
    where request_id = p_request and provider_id = p_provider;
  update public.repair_requests set status = 'replied' where id = p_request;

  insert into public.notifications
    (org_id, location_id, user_id, kind, title, body, ref_type, ref_id)
  select v_request.org_id, e.location_id, null, 'reply', p_title, p_body,
         'repair_request', p_request
  from public.equipment e where e.id = v_request.equipment_id;
  return true;
end $$;
revoke execute on function public.record_reply(uuid, uuid, text, integer, text, text,
  public.parts_included, text, boolean, text, text, text) from public, anon;
grant execute on function public.record_reply(uuid, uuid, text, integer, text, text,
  public.parts_included, text, boolean, text, text, text) to authenticated, service_role;

-- Approves one offer: marks the request, books the visit, and tells the admins and the
-- people at that location.
create function public.approve_quote(
  p_quote uuid,
  p_due_on date,
  p_booked_title text,
  p_booked_body text,
  p_brief_title text,
  p_brief_body text
) returns void
language plpgsql set search_path = '' as $$
declare
  v_quote public.quotes;
  v_request public.repair_requests;
  v_location uuid;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can approve a repair' using errcode = '42501';
  end if;
  select * into v_quote from public.quotes where id = p_quote;
  if not found then
    raise exception 'No such offer' using errcode = '42501';
  end if;
  select * into v_request from public.repair_requests where id = v_quote.request_id for update;
  -- Approving the same offer again (a double tap, a retry) is fine and changes nothing.
  if v_request.status = 'approved' and v_request.chosen_quote_id = p_quote then
    return;
  end if;
  if v_request.status not in ('sent', 'replied') then
    raise exception 'This request is already settled' using errcode = '23514';
  end if;
  if v_quote.price_cents is null then
    raise exception 'That reply has no price to approve' using errcode = '23514';
  end if;

  update public.repair_requests
    set status = 'approved', chosen_quote_id = p_quote, approved_at = now()
    where id = v_request.id;
  insert into public.bookings
    (org_id, equipment_id, request_id, upkeep_task_id, provider_id, due_on, visit_text)
  values (v_request.org_id, v_request.equipment_id, v_request.id, v_request.upkeep_task_id,
          v_quote.provider_id, p_due_on, v_quote.earliest_visit);

  select location_id into v_location from public.equipment where id = v_request.equipment_id;
  insert into public.notifications
    (org_id, location_id, user_id, kind, title, body, ref_type, ref_id)
  select v_request.org_id, v_location, who.user_id, 'booking', note.title, note.body,
         note.ref_type, v_request.id
  from (
    -- No user means "the admins".
    select null::uuid as user_id
    union all
    select p.id from public.profiles p
    where p.org_id = v_request.org_id and p.role = 'logger'
      and p.location_id = v_location and not p.disabled
  ) who
  cross join (values
    (p_booked_title, p_booked_body, 'repair_request'),
    (p_brief_title, p_brief_body, 'service_brief')
  ) as note (title, body, ref_type);
end $$;
revoke execute on function public.approve_quote(uuid, date, text, text, text, text)
  from public, anon;
grant execute on function public.approve_quote(uuid, date, text, text, text, text)
  to authenticated, service_role;
