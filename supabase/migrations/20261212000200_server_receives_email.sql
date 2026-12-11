-- Real emails arrive through the ingest-email function, which runs as the server (the
-- service role) after checking Resend's signature. Let it record replies and invoices.

create or replace function public.record_reply(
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
  if not (public.is_admin() or coalesce(auth.role(), '') = 'service_role') then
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

create or replace function public.receive_invoice(
  p_request uuid,
  p_number text,
  p_date date,
  p_lines jsonb,
  p_total integer,
  p_title text,
  p_body text
) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_request public.repair_requests;
  v_quote public.quotes;
  v_invoice uuid;
begin
  if not (public.is_admin() or coalesce(auth.role(), '') = 'service_role') then
    raise exception 'Only an admin can receive an invoice' using errcode = '42501';
  end if;
  select * into v_request from public.repair_requests where id = p_request for update;
  if not found then
    raise exception 'No such request' using errcode = '42501';
  end if;
  select id into v_invoice from public.invoices where request_id = p_request limit 1;
  if found then
    return v_invoice;
  end if;
  if v_request.status <> 'approved' then
    raise exception 'That repair is not booked' using errcode = '23514';
  end if;
  select * into v_quote from public.quotes where id = v_request.chosen_quote_id;

  insert into public.invoices
    (org_id, equipment_id, provider_id, request_id, invoice_number, invoice_date, total_cents,
     estimate_cents, lines, flagged_over_estimate, over_by_cents)
  values
    (v_request.org_id, v_request.equipment_id, v_quote.provider_id, p_request, p_number, p_date,
     p_total, v_quote.price_cents, p_lines, coalesce(p_total > v_quote.price_cents, false),
     greatest(coalesce(p_total - v_quote.price_cents, 0), 0))
  returning id into v_invoice;
  update public.repair_requests set status = 'invoiced' where id = p_request;

  insert into public.notifications
    (org_id, location_id, user_id, kind, title, body, ref_type, ref_id)
  select v_request.org_id, e.location_id, null, 'invoice', p_title, p_body, 'invoice', v_invoice
  from public.equipment e where e.id = v_request.equipment_id;
  return v_invoice;
end $$;
