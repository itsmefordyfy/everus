-- EverUs (2026-11-23): Ask Evy's free messages (owner: "Evy should have a 3 message quota for free users, similar to
-- CarMind"). A person without EverUs Pro may send 3 chat messages to Evy, ever: they never renew. Pro is unchanged (the
-- couple's daily fair use, everus_ai_take).
--
-- Counted per person: the Supabase user the phone signs in as (its anonymous identity, kept in the Keychain, so a
-- reinstall or unlinking and linking again keeps the count). Each counted message is a `unit` the server names from the
-- chat's id and how many questions it holds, so asking the same question again (a retry, "ask again") reuses its unit
-- and is never counted twice.
--
--   everus_ai_free_begin     before Gemini is asked: allowed (a new unit reserved, or a known one reused) or refused
--   everus_ai_free_complete  the answer was delivered: the unit counts for good
--   everus_ai_free_release   Gemini failed: the reservation is given back
--   everus_ai_free_usage     how many are used, counting nothing
--
-- A reservation older than 5 minutes is a request that died: it doesn't count and is cleared. Concurrent requests for
-- one person are serialized with an advisory lock, so two at once can't both take the last message. Only the server's
-- secret key (service role) can use any of it. Safe to run more than once. Paste it into the Supabase SQL Editor.

create table if not exists public.everus_ai_free (
  user_id uuid not null references auth.users (id) on delete cascade,
  unit text not null check (unit ~ '^[A-Za-z0-9_-]{1,80}$'),
  status text not null default 'pending' check (status in ('pending', 'completed')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (user_id, unit)
);

alter table public.everus_ai_free enable row level security;
revoke all on table public.everus_ai_free from public, anon, authenticated;
grant all on table public.everus_ai_free to service_role;

-- The units that count: completed ones and reservations still in flight.
create or replace function public.everus_ai_free_count(p_user uuid)
returns int
language sql stable security definer set search_path = public, pg_temp
as $$
  select count(*)::int from public.everus_ai_free f
  where f.user_id = p_user and (f.status = 'completed' or f.started_at > now() - interval '5 minutes');
$$;

create or replace function public.everus_ai_free_begin(p_user uuid, p_unit text, p_limit int)
returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  v_used int;
begin
  if p_user is null then raise exception 'bad_user' using errcode = 'P0001'; end if;
  if p_unit is null or p_unit !~ '^[A-Za-z0-9_-]{1,80}$' then raise exception 'bad_unit' using errcode = 'P0001'; end if;
  if p_limit is null or p_limit < 0 then raise exception 'bad_limit' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('everus:ai-free:' || p_user::text, 0));
  -- Requests that died long ago give their reservation back.
  delete from public.everus_ai_free f
  where f.user_id = p_user and f.status = 'pending' and f.started_at <= now() - interval '5 minutes';
  -- The same question again (a retry, or asking again after an answer): its unit, never a second one.
  if exists (select 1 from public.everus_ai_free f where f.user_id = p_user and f.unit = p_unit) then
    return jsonb_build_object('allowed', true, 'reused', true, 'used', public.everus_ai_free_count(p_user), 'limit', p_limit);
  end if;
  v_used := public.everus_ai_free_count(p_user);
  if v_used >= p_limit then
    return jsonb_build_object('allowed', false, 'used', v_used, 'limit', p_limit);
  end if;
  insert into public.everus_ai_free (user_id, unit) values (p_user, p_unit);
  return jsonb_build_object('allowed', true, 'reused', false, 'used', v_used + 1, 'limit', p_limit);
end;
$$;

-- Counts for good. An upsert, so a unit a parallel failure released still counts once its answer arrived.
create or replace function public.everus_ai_free_complete(p_user uuid, p_unit text)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
begin
  if p_user is null or p_unit is null or p_unit !~ '^[A-Za-z0-9_-]{1,80}$' then raise exception 'bad_args' using errcode = 'P0001'; end if;
  insert into public.everus_ai_free as f (user_id, unit, status, completed_at)
  values (p_user, p_unit, 'completed', now())
  on conflict (user_id, unit) do update set status = 'completed', completed_at = coalesce(f.completed_at, now());
end;
$$;

-- Gives a reservation back (Gemini couldn't answer); a completed unit is never released.
create or replace function public.everus_ai_free_release(p_user uuid, p_unit text)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
begin
  delete from public.everus_ai_free f where f.user_id = p_user and f.unit = p_unit and f.status = 'pending';
end;
$$;

create or replace function public.everus_ai_free_usage(p_user uuid, p_limit int)
returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_build_object('used', public.everus_ai_free_count(p_user), 'limit', p_limit);
$$;

-- Server only.
revoke all on function public.everus_ai_free_count(uuid) from public, anon, authenticated;
revoke all on function public.everus_ai_free_begin(uuid, text, int) from public, anon, authenticated;
revoke all on function public.everus_ai_free_complete(uuid, text) from public, anon, authenticated;
revoke all on function public.everus_ai_free_release(uuid, text) from public, anon, authenticated;
revoke all on function public.everus_ai_free_usage(uuid, int) from public, anon, authenticated;
grant execute on function public.everus_ai_free_count(uuid) to service_role;
grant execute on function public.everus_ai_free_begin(uuid, text, int) to service_role;
grant execute on function public.everus_ai_free_complete(uuid, text) to service_role;
grant execute on function public.everus_ai_free_release(uuid, text) to service_role;
grant execute on function public.everus_ai_free_usage(uuid, int) to service_role;
