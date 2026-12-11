-- Closing the loop: an invoice arriving, accepting it, logging a paper one, and reviews.
-- Every function runs with the caller's own rights, so row-level security still applies.

-- A paper invoice can name a company that is not on the saved list.
alter table public.repairs add column company_name text;

-- "Skip for now" on the review card.
alter table public.repair_requests add column review_skipped_at timestamptz;

-- An invoice emailed for an approved repair. Returns its id. The same repair only ever
-- gets one this way, so a repeat delivery changes nothing.
create function public.receive_invoice(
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
  if not public.is_admin() then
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
revoke execute on function public.receive_invoice(uuid, text, date, jsonb, integer, text, text)
  from public, anon;
grant execute on function public.receive_invoice(uuid, text, date, jsonb, integer, text, text)
  to authenticated, service_role;

-- Accepts an invoice. If it is not in the machine's history yet, adds the repair, the
-- document and what is now under guarantee. Then the repair is finished.
create function public.accept_invoice(
  p_invoice uuid,
  p_issue text,
  p_parts integer,
  p_labor integer,
  p_document_title text,
  p_coverage_title text,
  p_coverage_detail text,
  p_coverage_ends date,
  -- For an upkeep visit: the repeat that has now been done.
  p_upkeep_due date,
  p_review_title text,
  p_review_body text
) returns void
language plpgsql set search_path = '' as $$
declare
  v_invoice public.invoices;
  v_request public.repair_requests;
  v_location uuid;
  v_repair uuid;
  v_file uuid;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can accept an invoice' using errcode = '42501';
  end if;
  select * into v_invoice from public.invoices where id = p_invoice for update;
  if not found then
    raise exception 'No such invoice' using errcode = '42501';
  end if;
  if v_invoice.decision = 'accepted' then
    return;
  end if;
  select location_id into v_location from public.equipment where id = v_invoice.equipment_id;

  v_repair := v_invoice.repair_id;
  if v_repair is null then
    insert into public.repairs
      (org_id, equipment_id, request_id, provider_id, issue, repaired_on, total_cents,
       parts_cents, labor_cents, source)
    values
      (v_invoice.org_id, v_invoice.equipment_id, v_invoice.request_id, v_invoice.provider_id,
       p_issue, v_invoice.invoice_date, v_invoice.total_cents, p_parts, p_labor, 'email')
    returning id into v_repair;
    insert into public.equipment_files
      (org_id, equipment_id, kind, storage_path, title, document_date, amount_cents)
    values
      (v_invoice.org_id, v_invoice.equipment_id, 'invoice',
       v_invoice.org_id || '/' || v_location || '/invoice-' || v_invoice.id || '.pdf',
       p_document_title, v_invoice.invoice_date, v_invoice.total_cents)
    returning id into v_file;
    if p_coverage_title is not null then
      insert into public.coverage_items
        (org_id, equipment_id, title, covered, ends_on, detail, source_document_id, position)
      select v_invoice.org_id, v_invoice.equipment_id, p_coverage_title, true, p_coverage_ends,
             p_coverage_detail, v_file, coalesce(min(c.position), 0) - 1
      from public.coverage_items c where c.equipment_id = v_invoice.equipment_id;
    end if;
  end if;
  update public.invoices set repair_id = v_repair, decision = 'accepted' where id = p_invoice;

  if v_invoice.request_id is null then
    return;
  end if;
  select * into v_request from public.repair_requests where id = v_invoice.request_id;
  update public.repair_requests set status = 'fixed' where id = v_request.id;
  update public.problem_reports set status = 'closed'
    where id = v_request.report_id and status = 'open';
  -- The visit has happened, so it leaves the Schedule.
  delete from public.bookings where request_id = v_request.id;
  if v_request.upkeep_task_id is not null and p_upkeep_due is not null then
    insert into public.upkeep_exceptions (org_id, task_id, due_on, kind)
    values (v_request.org_id, v_request.upkeep_task_id, p_upkeep_due, 'done')
    on conflict (task_id, due_on) do nothing;
  end if;
  insert into public.notifications
    (org_id, location_id, user_id, kind, title, body, ref_type, ref_id)
  values (v_request.org_id, v_location, null, 'invoice', p_review_title, p_review_body,
          'review', v_request.id);
end $$;
revoke execute on function public.accept_invoice(uuid, text, integer, integer, text, text, text,
  date, date, text, text) from public, anon;
grant execute on function public.accept_invoice(uuid, text, integer, integer, text, text, text,
  date, date, text, text) to authenticated, service_role;

-- A paper invoice, photographed or typed. The admin, or a logger at the machine's location.
create function public.log_repair(
  p_id uuid,
  p_equipment uuid,
  p_issue text,
  p_company text,
  p_date date,
  p_total integer,
  p_parts integer,
  p_labor integer,
  p_note text,
  p_source public.repair_source,
  -- The photo, already uploaded, or null.
  p_file_path text
) returns void
language plpgsql set search_path = '' as $$
declare
  v_org uuid := public.current_org();
  v_provider uuid;
begin
  select id into v_provider from public.providers
    where org_id = v_org and lower(name) = lower(trim(p_company)) limit 1;
  insert into public.repairs
    (id, org_id, equipment_id, provider_id, company_name, issue, repaired_on, total_cents,
     parts_cents, labor_cents, warranty_note, source)
  values
    (p_id, v_org, p_equipment, v_provider, nullif(trim(p_company), ''), trim(p_issue), p_date,
     p_total, p_parts, p_labor, nullif(trim(p_note), ''), p_source);
  if p_file_path is not null then
    insert into public.equipment_files
      (org_id, equipment_id, kind, storage_path, title, document_date, amount_cents)
    values
      (v_org, p_equipment, 'invoice', p_file_path,
       concat_ws(', ', 'Invoice', nullif(trim(p_company), '')), p_date, p_total);
  end if;
end $$;
revoke execute on function public.log_repair(uuid, uuid, text, text, date, integer, integer,
  integer, text, public.repair_source, text) from public, anon;
grant execute on function public.log_repair(uuid, uuid, text, text, date, integer, integer,
  integer, text, public.repair_source, text) to authenticated, service_role;
