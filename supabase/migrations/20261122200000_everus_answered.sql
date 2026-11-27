-- EverUs (2026-11-22): "your partner answered" without revealing the answer.
--
-- Home's nudge ("Leo answered — your turn") and Connect's daily question card need to know that the partner
-- has answered a day's question the caller hasn't, but everus_pull hides the partner's answer row until the
-- caller answers the same gate (the reveal rule in 20261122100000_everus.sql). This function returns only the
-- gate names ('daily:YYYY-MM-DD'): never a value, a member id or any other part of the row.
--
-- Run 20261122100000_everus.sql first. Safe to run more than once. Its grants are made here, so **run this file
-- again after re-running 20261122100000_everus.sql** (that file revokes every everus_ function from the app's
-- role before granting its own list, which would leave this one callable only by the server).
-- Everything here is EverUs' own (`everus_…`); nothing of another app is touched.

-- The daily gates (newest first) where the other member of the caller's couple has a live answer and the
-- caller has none, for days on or after p_since and never more than 14 days back. Raises 'not_signed_in' or
-- 'not_member' (errcode P0001) like everus_pull, so the app maps them the same way.
create or replace function public.everus_answered_gates(p_since date)
returns table (gate text)
language plpgsql stable security definer set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me record;
  v_from date := greatest(coalesce(p_since, current_date - 14), current_date - 14);
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  select m.couple_id, m.member_id into v_me from public.everus_members m where m.user_id = auth.uid();
  if not found then raise exception 'not_member' using errcode = 'P0001'; end if;

  return query
    select distinct r.data ->> 'gate' as gate
    from public.everus_records r
    join public.everus_members p
      on p.couple_id = r.couple_id and p.member_id = r.data ->> 'member_id' and p.member_id <> v_me.member_id
    where r.couple_id = v_me.couple_id
      and r.tbl = 'answers'
      and not r.deleted
      and (r.data ->> 'gate') ~ '^daily:[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      and substring(r.data ->> 'gate' from 7)::date >= v_from
      and not exists (
        select 1 from public.everus_records mine
        where mine.couple_id = v_me.couple_id
          and mine.tbl = 'answers'
          and not mine.deleted
          and mine.data ->> 'gate' = r.data ->> 'gate'
          and mine.data ->> 'member_id' = v_me.member_id
      )
    order by 1 desc;
end;
$$;

-- Nothing for anon; the app (authenticated) and the server may call it.
revoke all on function public.everus_answered_gates(date) from public, anon, authenticated;
grant execute on function public.everus_answered_gates(date) to service_role;
grant execute on function public.everus_answered_gates(date) to authenticated;

-- Check (run after): every row should say true.
--   select 'answered gates function' as what, count(*) = 1 as ok from pg_proc where pronamespace = 'public'::regnamespace and proname = 'everus_answered_gates'
--   union all select 'the app can ask', has_function_privilege('authenticated', 'public.everus_answered_gates(date)', 'execute')
--   union all select 'anon cannot ask', not has_function_privilege('anon', 'public.everus_answered_gates(date)', 'execute')
--   union all select 'only the gate comes back', (select string_agg(a, ',') from (select unnest(proargnames) a from pg_proc where proname = 'everus_answered_gates') x) = 'p_since,gate'
