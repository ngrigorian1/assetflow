-- Postgres lets everyone run new functions by default. Nothing should be open to signed-out users.
revoke execute on function public.guard_report_update() from public, anon;
