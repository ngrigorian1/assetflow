-- The hourly limit on AI calls.
select t.signed_out();
select t.fails('select public.claim_ai_call()', '42501', 'signed out cannot use the AI');

select t.login('maria');
select t.is('select count(*) from generate_series(1, 30) where public.claim_ai_call()', 30,
  'maria gets 30 calls in an hour');
select t.ok(not public.claim_ai_call(), 'the 31st is refused');
select t.fails('delete from app_private.ai_calls', '42501', 'she cannot reset her own count');

select t.login('james');
select t.ok(public.claim_ai_call(), 'someone at another location has their own count');

select t.login('dana');
select t.ok(public.claim_ai_call(), 'so does the admin');

select t.owner();
update app_private.ai_calls set called_at = now() - interval '2 hours';
select t.login('maria');
select t.ok(public.claim_ai_call(), 'an hour later she can again');
