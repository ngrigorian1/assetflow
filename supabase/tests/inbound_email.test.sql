-- The server (service role) may record an invoice that arrived by email; nobody new may.
do $$ begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  set local role service_role;
  begin
    perform public.receive_invoice('00000000-0000-4000-8000-000000000000', '1', '2026-12-10',
      '[]', 100, 't', 'b');
    raise exception 'should not find that request';
  exception when sqlstate '42501' then
    if sqlerrm <> 'No such request' then raise exception 'server was refused: %', sqlerrm; end if;
  end;
  reset role;
  perform set_config('request.jwt.claims',
    '{"role":"authenticated","sub":"c0000000-0000-4000-8000-000000000002"}', true);
  set local role authenticated;
  begin
    perform public.receive_invoice('00000000-0000-4000-8000-000000000000', '1', '2026-12-10',
      '[]', 100, 't', 'b');
    raise exception 'a logger recorded an invoice';
  exception when sqlstate '42501' then
    if sqlerrm <> 'Only an admin can receive an invoice' then raise exception '%', sqlerrm; end if;
  end;
  reset role;
  raise info 'ok  only the admin and the server record invoices';
end $$;
