-- The equipment list says "Under contract". Service agreements (prices, companies) stay
-- admin only; this tells anyone who can see the machine just that one fact.
create function public.under_contract(machine public.equipment) returns boolean
language sql stable security definer set search_path = '' as
$$ select public.can_see_equipment(machine.id) and exists (
  select 1 from public.service_agreements a where a.equipment_id = machine.id) $$;
revoke execute on function public.under_contract(public.equipment) from public, anon;
grant execute on function public.under_contract(public.equipment) to authenticated, service_role;
