-- A problem report, or an upkeep job, can only have one request in progress at a time,
-- so tapping Send twice can never ask the companies twice. A finished or closed
-- request does not count.
create unique index repair_requests_one_per_report on public.repair_requests (report_id)
  where report_id is not null and status in ('draft', 'sent', 'replied', 'approved');

create unique index repair_requests_one_per_upkeep_task on public.repair_requests (upkeep_task_id)
  where upkeep_task_id is not null and status in ('draft', 'sent', 'replied', 'approved');
