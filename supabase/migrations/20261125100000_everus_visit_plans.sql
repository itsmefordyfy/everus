-- EverUs (2026-11-25): the Visit planner's synced table (visit_plans, EverUs Pro) is allowed through everus_push.
-- Without this the server answers `bad_table` for it and the app keeps the plans waiting on the phone (they are never
-- dropped, see `features/couple/sync/engine.ts`), so run this before, or soon after, the app version that has the planner.
-- Nothing else on the server changes (rows are JSON in everus_records, and everus_pull / everus_can_see already treat
-- an unknown table like any other shared one). Safe to re-run (create or replace, same body as 20261123200000 apart from the list).
create or replace function public.everus_push(p_records jsonb)
returns int
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  v_me record;
  r record;
  v_old record;
  v_at timestamptz;
  v_data jsonb;
  v_applied int := 0;
  v_tables constant text[] := array[
    'couple_profile', 'people', 'milestones', 'memories', 'memory_media', 'albums', 'album_memories',
    'answers', 'answer_reactions', 'challenge_runs', 'challenge_days', 'plans', 'plan_votes',
    'notes', 'note_reads', 'note_reactions', 'capsules', 'capsule_items', 'capsule_opens',
    'budgets', 'budget_entries', 'savings_accounts', 'savings_entries', 'visit_plans'];
  -- What a tombstone keeps: the ids the reveal and ownership rules read, never content.
  v_tomb_keys constant text[] := array['member_id', 'gate', 'from_member', 'created_by', 'capsule_id'];
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  select m.couple_id, m.member_id into v_me from public.everus_members m where m.user_id = auth.uid();
  if not found then raise exception 'not_member' using errcode = 'P0001'; end if;
  if p_records is null or jsonb_typeof(p_records) <> 'array' then raise exception 'bad_batch' using errcode = 'P0001'; end if;
  if jsonb_array_length(p_records) > 500 then raise exception 'batch_too_large' using errcode = 'P0001'; end if;

  for r in
    select x.tbl, x.id, x.data, x.updated_at, coalesce(x.deleted, false) as deleted
    from jsonb_to_recordset(p_records) as x(tbl text, id text, data jsonb, updated_at text, updated_by text, deleted boolean)
  loop
    if r.tbl is null or not (r.tbl = any (v_tables)) then
      raise exception 'bad_table' using errcode = 'P0001', detail = coalesce(r.tbl, '') || '/' || coalesce(r.id, '');
    end if;
    v_at := public.everus_ts(r.updated_at);
    if r.id is null or char_length(r.id) not between 1 and 200 or v_at is null
       or (r.data is not null and jsonb_typeof(r.data) <> 'object')
       or (not r.deleted and r.data is null)
       or octet_length(coalesce(r.data, '{}'::jsonb)::text) > 262144 then
      raise exception 'bad_record' using errcode = 'P0001', detail = r.tbl || '/' || coalesce(r.id, '');
    end if;
    if not r.deleted and (
         (r.tbl = 'answers' and jsonb_typeof(r.data -> 'gate') is distinct from 'string')
      or (r.tbl = 'notes' and r.data ? 'deliver_at' and r.data ->> 'deliver_at' is not null and public.everus_ts(r.data ->> 'deliver_at') is null)
      or (r.tbl = 'capsules' and r.data ? 'unlock_at' and r.data ->> 'unlock_at' is not null and public.everus_ts(r.data ->> 'unlock_at') is null)) then
      raise exception 'bad_record' using errcode = 'P0001', detail = r.tbl || '/' || r.id;
    end if;
    if v_at > now() + interval '5 minutes' then v_at := now(); end if;

    select s.data, s.updated_at, s.updated_by, s.deleted into v_old
    from public.everus_records s
    where s.couple_id = v_me.couple_id and s.tbl = r.tbl and s.id = r.id
    for update;

    if found then
      -- Last write wins: an older or equal row changes nothing.
      if v_old.updated_at >= v_at then continue; end if;
      if not public.everus_can_see(v_me.couple_id, v_me.member_id, r.tbl, v_old.data, v_old.updated_by, v_old.deleted) then continue; end if;
      -- An answer is only ever its own member's; a note is only rewritten by its sender (the recipient
      -- may delete it once delivered, which everus_can_see above allows).
      if r.tbl = 'answers' and (v_old.data ->> 'member_id') is distinct from v_me.member_id then continue; end if;
      if r.tbl = 'notes' and not r.deleted and (v_old.data ->> 'from_member') is not null
         and (v_old.data ->> 'from_member') is distinct from v_me.member_id then continue; end if;
    end if;
    if not r.deleted and r.tbl = 'answers' and (r.data ->> 'member_id') is distinct from v_me.member_id then continue; end if;
    if not r.deleted and r.tbl = 'notes' and (r.data ->> 'from_member') is distinct from v_me.member_id then continue; end if;

    if r.deleted then
      select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into v_data
      from jsonb_each(coalesce(v_old.data, r.data, '{}'::jsonb)) e
      where e.key = any (v_tomb_keys) and jsonb_typeof(e.value) = 'string';
      -- A tombstone for a row the server never had still names its owner, so the owner can write it again.
      if r.tbl = 'answers' and not v_data ? 'member_id' then v_data := v_data || jsonb_build_object('member_id', v_me.member_id); end if;
      if r.tbl = 'notes' and not v_data ? 'from_member' then v_data := v_data || jsonb_build_object('from_member', v_me.member_id); end if;
    else
      v_data := r.data;
    end if;

    insert into public.everus_records as s (couple_id, tbl, id, data, updated_at, updated_by, deleted, server_at)
    values (v_me.couple_id, r.tbl, r.id, v_data, v_at, v_me.member_id, r.deleted, clock_timestamp())
    on conflict (couple_id, tbl, id) do update
      set data = excluded.data, updated_at = excluded.updated_at, updated_by = excluded.updated_by,
          deleted = excluded.deleted, server_at = excluded.server_at;
    v_applied := v_applied + 1;

    -- Reveals a push causes: bump the rows that just became visible so they reach phones whose cursor
    -- is past them.
    if not r.deleted and r.tbl = 'answers' then
      -- I answered this gate: my partner's answers to it are now mine to see.
      update public.everus_records a
      set server_at = clock_timestamp()
      where a.couple_id = v_me.couple_id and a.tbl = 'answers' and not a.deleted
        and (a.data ->> 'gate') = (r.data ->> 'gate')
        and (a.data ->> 'member_id') is distinct from v_me.member_id;
    elsif not r.deleted and r.tbl = 'capsules'
          and coalesce(public.everus_ts(r.data ->> 'unlock_at'), '-infinity'::timestamptz) <= now() then
      -- The capsule is (now) open: its items are everyone's to see.
      update public.everus_records i
      set server_at = clock_timestamp()
      where i.couple_id = v_me.couple_id and i.tbl = 'capsule_items' and not i.deleted
        and (i.data ->> 'capsule_id') = r.id;
    end if;
  end loop;
  return v_applied;
end;
$$;
