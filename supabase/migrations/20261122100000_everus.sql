-- EverUs (2026-11-22). Design: docs/superpowers/specs/2026-11-22-everus-app-design.md
--
-- This Supabase project is shared with the owner's other apps (CarMind, Pawfetti, Bubblie, ...).
-- Everything here is EverUs' own and named `everus_…` (tables, functions), `everus: …` (policies) or
-- `everus-media` (the storage bucket). Nothing of another app is created, altered or dropped.
--
-- Model: two phones, each with a Supabase anonymous identity, link by QR into a couple of at most two
-- members. The phones' shared tables sync as JSON rows in everus_records (one row per phone row,
-- last write wins on the phone's updated_at, pages by the server's clock `server_at`).
--
-- Security model:
--   * Row-level security on every table and NO policies for anon / authenticated, and their table
--     privileges revoked: a client reads and writes only through the SECURITY DEFINER functions below,
--     which check auth.uid() and membership. The server routes use the service role.
--   * Invite codes are 32 random bytes (64 hex), stored only as their SHA-256, single use, 10 minutes.
--   * Reveals are enforced here, in everus_pull, not by the app:
--       - answers: a partner's answer is returned only once the caller has answered the same `gate`;
--       - capsule_items: returned only to their writer until the capsule's `unlock_at` has passed;
--       - notes: a note whose `deliver_at` is still ahead is returned only to its sender.
--     A row that becomes visible later is "bumped" (its server_at moved to now) so that a phone whose
--     cursor is already past it receives it on its next pull (see everus_push and everus_release).
--   * Storage: private bucket `everus-media`, objects at `<couple_id>/<file>`, readable and writable only
--     by that couple's members.
--
-- Safe to run more than once. Paste it whole into the SQL Editor, then run the check at the end.

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------

-- A couple: at most two members. plus_until / ai_until are written by the server route (api/couple)
-- after it confirmed the payer's entitlement with RevenueCat. released_through is the release scan's
-- watermark (everus_release): every gated row whose release moment is at or before it was bumped.
create table if not exists public.everus_couples (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  plus_until timestamptz,
  ai_until timestamptz,
  payer_user uuid references auth.users (id) on delete set null,
  released_through timestamptz not null default now()
);

-- member_id is the phone's own member id (it is written into rows: answers.member_id, notes.from_member,
-- updated_by, ...). A reconnect hands the old member_id to the new phone's user.
create table if not exists public.everus_members (
  couple_id uuid not null references public.everus_couples (id) on delete cascade,
  member_id text not null check (member_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  push_token text check (push_token is null or char_length(push_token) between 1 and 256),
  joined_at timestamptz not null default now(),
  primary key (couple_id, member_id)
);

-- Codes shown as QR. The inviter's member id and name travel with the invite so a link can create the
-- couple when the inviter has none yet.
create table if not exists public.everus_invites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  member_id text not null check (member_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  display_name text not null check (char_length(display_name) between 1 and 60),
  code_hash bytea not null unique,
  kind text not null check (kind in ('link', 'reconnect')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null
);
create index if not exists everus_invites_user_idx on public.everus_invites (user_id, created_at);

-- The couple's shared rows. tbl is one of the synced tables (checked in everus_push).
create table if not exists public.everus_records (
  couple_id uuid not null references public.everus_couples (id) on delete cascade,
  tbl text not null,
  id text not null check (char_length(id) between 1 and 200),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null,
  updated_by text not null,
  deleted boolean not null default false,
  server_at timestamptz not null default clock_timestamp(),
  primary key (couple_id, tbl, id)
);
create index if not exists everus_records_pull_idx on public.everus_records (couple_id, server_at, tbl, id);
-- The reveal checks: "has this member answered this gate?"
create index if not exists everus_records_answer_gate_idx on public.everus_records (couple_id, (data ->> 'gate')) where tbl = 'answers';
-- "this capsule's items"
create index if not exists everus_records_capsule_item_idx on public.everus_records (couple_id, (data ->> 'capsule_id')) where tbl = 'capsule_items';

-- AI companion requests per couple per UTC day (fair use), written only by the server route.
create table if not exists public.everus_ai_usage (
  couple_id uuid not null references public.everus_couples (id) on delete cascade,
  day date not null,
  count int not null default 0,
  primary key (couple_id, day)
);

-- ---------------------------------------------------------------------------------------------
-- Internal helpers (not callable by clients)
-- ---------------------------------------------------------------------------------------------

-- A timestamp out of a JSON field, or null when missing or not a timestamp (never raises, so one bad
-- value can't break a pull). The app sends ISO 8601 with a zone ("2026-12-25T00:00:00.000Z").
create or replace function public.everus_ts(p_value text)
returns timestamptz
language plpgsql stable set search_path = public, pg_temp
as $$
begin
  if p_value is null or btrim(p_value) = '' then return null; end if;
  return p_value::timestamptz;
exception when others then
  return null;
end;
$$;

-- Whether member p_me may see a stored row (the server-enforced reveals). Tombstones always are, so the
-- phones remove what was deleted; a tombstone keeps no content (see everus_push).
create or replace function public.everus_can_see(p_couple uuid, p_me text, p_tbl text, p_data jsonb, p_updated_by text, p_deleted boolean)
returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select case
    when p_deleted then true
    when p_tbl = 'answers' then
      (p_data ->> 'member_id') is not distinct from p_me
      or exists (
        select 1 from public.everus_records a
        where a.couple_id = p_couple and a.tbl = 'answers' and not a.deleted
          and (a.data ->> 'gate') = (p_data ->> 'gate')
          and (a.data ->> 'member_id') = p_me)
    when p_tbl = 'capsule_items' then
      p_updated_by = p_me
      or (p_data ->> 'created_by') is not distinct from p_me
      or exists (
        select 1 from public.everus_records c
        where c.couple_id = p_couple and c.tbl = 'capsules' and c.id = (p_data ->> 'capsule_id') and not c.deleted
          and coalesce(public.everus_ts(c.data ->> 'unlock_at'), '-infinity'::timestamptz) <= now())
    when p_tbl = 'notes' then
      p_updated_by = p_me
      or (p_data ->> 'from_member') is not distinct from p_me
      or coalesce(public.everus_ts(p_data ->> 'deliver_at'), '-infinity'::timestamptz) <= now()
    else true
  end;
$$;

-- The release step, run at the start of every pull: rows whose release moment (a note's deliver_at, a
-- capsule's unlock_at) fell between the couple's watermark and now get server_at = now, so they reach
-- phones whose cursor already passed them. Releases caused by a push (an answer, a capsule unlocked by
-- an edit) are bumped by everus_push. The couple row is locked so two pulls don't race the watermark.
create or replace function public.everus_release(p_couple uuid)
returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_mark timestamptz;
  v_now timestamptz := now();
  v_notes int;
  v_items int;
begin
  select c.released_through into v_mark from public.everus_couples c where c.id = p_couple for update;
  if not found then return 0; end if;
  if v_mark >= v_now then return 0; end if;

  update public.everus_records r
  set server_at = clock_timestamp()
  where r.couple_id = p_couple and r.tbl = 'notes' and not r.deleted
    and public.everus_ts(r.data ->> 'deliver_at') > v_mark
    and public.everus_ts(r.data ->> 'deliver_at') <= v_now;
  get diagnostics v_notes = row_count;

  update public.everus_records r
  set server_at = clock_timestamp()
  from public.everus_records c
  where r.couple_id = p_couple and r.tbl = 'capsule_items' and not r.deleted
    and c.couple_id = p_couple and c.tbl = 'capsules' and c.id = (r.data ->> 'capsule_id') and not c.deleted
    and public.everus_ts(c.data ->> 'unlock_at') > v_mark
    and public.everus_ts(c.data ->> 'unlock_at') <= v_now;
  get diagnostics v_items = row_count;

  update public.everus_couples c set released_through = greatest(c.released_through, v_now) where c.id = p_couple;
  return v_notes + v_items;
end;
$$;

-- Whether the caller may touch a storage object: its first folder is a couple they belong to.
create or replace function public.everus_media_allowed(p_name text)
returns boolean
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare
  v_folder text := (storage.foldername(p_name))[1];
begin
  if v_folder is null or v_folder !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return public.everus_is_member(v_folder::uuid);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- The app's functions (authenticated). Errors are raised with a stable code as the message,
-- errcode P0001, e.g. raise exception 'already_linked'.
-- ---------------------------------------------------------------------------------------------

create or replace function public.everus_is_member(p_couple uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from public.everus_members m where m.couple_id = p_couple and m.user_id = auth.uid());
$$;

-- { couple_id, member_id, members: [{ member_id, display_name, is_me }], plus_until, ai_until }
-- or { couple_id: null } when the caller is in no couple.
create or replace function public.everus_state()
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_me record;
  v_couple record;
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  select m.couple_id, m.member_id into v_me from public.everus_members m where m.user_id = v_uid;
  if not found then return jsonb_build_object('couple_id', null); end if;
  select c.plus_until, c.ai_until into v_couple from public.everus_couples c where c.id = v_me.couple_id;
  return jsonb_build_object(
    'couple_id', v_me.couple_id,
    'member_id', v_me.member_id,
    'members', (
      select coalesce(jsonb_agg(jsonb_build_object('member_id', m.member_id, 'display_name', m.display_name, 'is_me', m.user_id = v_uid) order by m.joined_at, m.member_id), '[]'::jsonb)
      from public.everus_members m where m.couple_id = v_me.couple_id),
    'plus_until', v_couple.plus_until,
    'ai_until', v_couple.ai_until);
end;
$$;

-- A new QR code. kind 'link' (connect with a partner) or 'reconnect' (the partner's new phone takes the
-- partner's place; only when the caller's couple has two members). Returns { code, expires_at, kind }:
-- the code (64 hex) is shown once and only its SHA-256 is kept.
create or replace function public.everus_create_invite(p_kind text, p_member_id text, p_name text)
returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_me record;
  v_count int := 0;
  v_member text := p_member_id;
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
  v_code text;
  v_expires timestamptz := now() + interval '10 minutes';
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if p_kind is null or p_kind not in ('link', 'reconnect') then raise exception 'bad_kind' using errcode = 'P0001'; end if;

  select m.couple_id, m.member_id, m.display_name into v_me from public.everus_members m where m.user_id = v_uid;
  if found then
    select count(*) into v_count from public.everus_members m where m.couple_id = v_me.couple_id;
    -- In a couple the member id is the couple's, never the one the phone sends.
    v_member := v_me.member_id;
    v_name := coalesce(v_name, v_me.display_name);
  end if;
  if p_kind = 'reconnect' and v_count <> 2 then raise exception 'not_linked' using errcode = 'P0001'; end if;
  if p_kind = 'link' and v_count >= 2 then raise exception 'already_linked' using errcode = 'P0001'; end if;
  if v_member is null or v_member !~ '^[A-Za-z0-9_-]{1,64}$' then raise exception 'bad_member' using errcode = 'P0001'; end if;
  if v_name is null or char_length(v_name) > 60 then raise exception 'bad_name' using errcode = 'P0001'; end if;

  -- Housekeeping: the caller's long-dead codes.
  delete from public.everus_invites i where i.user_id = v_uid and i.expires_at < now() - interval '1 day';
  -- The Connect screen makes a fresh code every 10 minutes while it is shown; 10 in 10 minutes is plenty.
  if (select count(*) from public.everus_invites i where i.user_id = v_uid and i.created_at > now() - interval '10 minutes') >= 10 then
    raise exception 'too_many_invites' using errcode = 'P0001';
  end if;

  v_code := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.everus_invites (user_id, member_id, display_name, code_hash, kind, expires_at)
  values (v_uid, v_member, v_name, extensions.digest(v_code, 'sha256'), p_kind, v_expires);
  return jsonb_build_object('code', v_code, 'expires_at', v_expires, 'kind', p_kind);
end;
$$;

-- What a scanned code is, before connecting ("Connect with <name>?"): { display_name, kind, expires_at },
-- or null for an unknown, used or expired code. Reveals nothing else.
create or replace function public.everus_invite_preview(p_code text)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare
  v_code text := lower(btrim(coalesce(p_code, '')));
  v_inv record;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if v_code !~ '^[0-9a-f]{64}$' then return null; end if;
  select i.display_name, i.kind, i.expires_at into v_inv
  from public.everus_invites i
  where i.code_hash = extensions.digest(v_code, 'sha256') and i.used_at is null and i.expires_at > now();
  if not found then return null; end if;
  return jsonb_build_object('display_name', v_inv.display_name, 'kind', v_inv.kind, 'expires_at', v_inv.expires_at);
end;
$$;

-- Accepts a scanned code. Returns { couple_id, member_id, partner: { member_id, display_name } }; on a
-- reconnect member_id is the replaced member's (the new phone takes it back). A retry by the same user
-- of a code they already used returns the same answer.
create or replace function public.everus_accept_invite(p_code text, p_member_id text, p_name text)
returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := lower(btrim(coalesce(p_code, '')));
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
  v_inv record;
  v_inviter record;
  v_caller record;
  v_other record;
  v_couple uuid;
  v_member text;
  v_inviter_count int := 0;
  v_caller_count int := 0;
begin
  if v_uid is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if v_code !~ '^[0-9a-f]{64}$' then raise exception 'invalid_code' using errcode = 'P0001'; end if;

  select * into v_inv from public.everus_invites i where i.code_hash = extensions.digest(v_code, 'sha256') for update;
  if not found then raise exception 'invalid_code' using errcode = 'P0001'; end if;
  if v_inv.user_id = v_uid then raise exception 'own_code' using errcode = 'P0001'; end if;

  -- Both people's memberships change together: lock them in a fixed order (no deadlock between two accepts).
  perform pg_advisory_xact_lock(hashtextextended('everus:' || least(v_uid, v_inv.user_id)::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('everus:' || greatest(v_uid, v_inv.user_id)::text, 0));

  select m.couple_id, m.member_id, m.display_name into v_inviter from public.everus_members m where m.user_id = v_inv.user_id;
  if found then select count(*) into v_inviter_count from public.everus_members m where m.couple_id = v_inviter.couple_id; end if;
  select m.couple_id, m.member_id, m.display_name into v_caller from public.everus_members m where m.user_id = v_uid;
  if found then select count(*) into v_caller_count from public.everus_members m where m.couple_id = v_caller.couple_id; end if;

  if v_inv.used_at is not null then
    -- A retry of a connect that already worked (the answer was lost on the way back).
    if v_inv.used_by = v_uid and v_caller.couple_id is not null and v_caller.couple_id = v_inviter.couple_id then
      v_couple := v_caller.couple_id;
      v_member := v_caller.member_id;
    else
      raise exception 'code_used' using errcode = 'P0001';
    end if;
  elsif v_inv.expires_at <= now() then
    raise exception 'code_expired' using errcode = 'P0001';
  elsif v_inv.kind = 'link' then
    if v_name is null or char_length(v_name) > 60 then raise exception 'bad_name' using errcode = 'P0001'; end if;
    if p_member_id is null or p_member_id !~ '^[A-Za-z0-9_-]{1,64}$' then raise exception 'bad_member' using errcode = 'P0001'; end if;
    if v_inviter_count >= 2 then raise exception 'already_linked' using errcode = 'P0001'; end if;
    if v_caller.couple_id is not null then
      if v_caller.couple_id = v_inviter.couple_id then
        raise exception 'already_linked' using errcode = 'P0001';
      end if;
      if v_caller_count >= 2 then raise exception 'already_linked' using errcode = 'P0001'; end if;
      -- Alone in a couple of one: move them (that couple and its rows are dropped).
      delete from public.everus_couples c where c.id = v_caller.couple_id;
    end if;
    if v_inviter.couple_id is null then
      insert into public.everus_couples default values returning id into v_couple;
      insert into public.everus_members (couple_id, member_id, user_id, display_name)
      values (v_couple, v_inv.member_id, v_inv.user_id, v_inv.display_name);
      v_inviter.member_id := v_inv.member_id;
    else
      v_couple := v_inviter.couple_id;
    end if;
    if p_member_id = v_inviter.member_id then raise exception 'bad_member' using errcode = 'P0001'; end if;
    insert into public.everus_members (couple_id, member_id, user_id, display_name)
    values (v_couple, p_member_id, v_uid, v_name);
    v_member := p_member_id;
  else
    -- Reconnect: the caller takes over the inviter's partner's place (and member id).
    if v_inviter_count <> 2 then raise exception 'not_linked' using errcode = 'P0001'; end if;
    if v_name is not null and char_length(v_name) > 60 then raise exception 'bad_name' using errcode = 'P0001'; end if;
    v_couple := v_inviter.couple_id;
    select m.member_id, m.user_id into v_other from public.everus_members m where m.couple_id = v_couple and m.user_id <> v_inv.user_id;
    if v_caller.couple_id is not null and v_caller.couple_id <> v_couple then
      if v_caller_count >= 2 then raise exception 'already_linked' using errcode = 'P0001'; end if;
      delete from public.everus_couples c where c.id = v_caller.couple_id;
    end if;
    update public.everus_members m
    set user_id = v_uid, display_name = coalesce(v_name, m.display_name), push_token = null, joined_at = now()
    where m.couple_id = v_couple and m.member_id = v_other.member_id;
    v_member := v_other.member_id;
  end if;

  if v_inv.used_at is null then
    update public.everus_invites i set used_at = now(), used_by = v_uid where i.id = v_inv.id;
  end if;

  return jsonb_build_object(
    'couple_id', v_couple,
    'member_id', v_member,
    'partner', (
      select jsonb_build_object('member_id', m.member_id, 'display_name', m.display_name)
      from public.everus_members m where m.couple_id = v_couple and m.member_id <> v_member));
end;
$$;

-- A batch of changed rows: [{ tbl, id, data, updated_at, updated_by, deleted }], at most 500.
-- A row replaces the stored one only when its updated_at is newer (equal or older is ignored).
-- updated_by is always stored as the caller's member id (the client's value is not trusted).
-- updated_at more than 5 minutes ahead of the server is stored as the server's now.
-- A deleted row is stored as a tombstone that keeps no content (only the ids the reveal rules need).
-- Ownership: answers and notes are written only by their own member (member_id / from_member); a
-- stored row the caller can't see (a locked capsule item, an undelivered note) can't be overwritten.
-- Such rows are skipped, as an older row is. Returns how many rows were applied.
-- Malformed input raises (detail = '<tbl>/<id>' when a single row is at fault).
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
    'notes', 'note_reads', 'note_reactions', 'capsules', 'capsule_items', 'capsule_opens'];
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

-- One page of the couple's rows after a cursor (server_at, tbl, id), oldest first, at most p_limit
-- (default 500, max 1000), only rows the caller may see (the reveals above); tombstones always.
-- Start with (null, null, null); the next page's cursor is the last row's (server_at, tbl, id).
-- Runs the release step first, so notes and capsule items that came due are included.
create or replace function public.everus_pull(p_since timestamptz, p_after_tbl text, p_after_id text, p_limit int)
returns table (tbl text, id text, data jsonb, updated_at timestamptz, updated_by text, deleted boolean, server_at timestamptz)
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me record;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  select m.couple_id, m.member_id into v_me from public.everus_members m where m.user_id = auth.uid();
  if not found then raise exception 'not_member' using errcode = 'P0001'; end if;

  perform public.everus_release(v_me.couple_id);

  return query
    select r.tbl, r.id, r.data, r.updated_at, r.updated_by, r.deleted, r.server_at
    from public.everus_records r
    where r.couple_id = v_me.couple_id
      and (r.server_at, r.tbl, r.id) > (coalesce(p_since, '-infinity'::timestamptz), coalesce(p_after_tbl, ''), coalesce(p_after_id, ''))
      and public.everus_can_see(v_me.couple_id, v_me.member_id, r.tbl, r.data, r.updated_by, r.deleted)
    order by r.server_at, r.tbl, r.id
    limit least(greatest(coalesce(p_limit, 500), 1), 1000);
end;
$$;

-- Leaves the couple. The couple ends for both: its rows, members, invites and AI usage are deleted
-- (each phone keeps its own copy as an archive). Storage objects under <couple_id>/ are NOT deleted
-- here (SQL can't remove the files themselves): the server route (api/couple) removes them with the
-- service role, using the couple_id returned. Returns { ok: true, couple_id } (couple_id null when the
-- caller was in no couple; calling it again is harmless).
create or replace function public.everus_unlink()
returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  v_couple uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  select m.couple_id into v_couple from public.everus_members m where m.user_id = auth.uid();
  if v_couple is null then return jsonb_build_object('ok', true, 'couple_id', null); end if;
  delete from public.everus_invites i
  where i.user_id in (select m.user_id from public.everus_members m where m.couple_id = v_couple);
  delete from public.everus_couples c where c.id = v_couple;
  return jsonb_build_object('ok', true, 'couple_id', v_couple);
end;
$$;

-- The caller's Expo push token (null clears it). Read only by the server route to notify the partner.
create or replace function public.everus_set_push_token(p_token text)
returns void
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  v_token text := nullif(btrim(coalesce(p_token, '')), '');
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if v_token is not null and char_length(v_token) > 256 then raise exception 'bad_token' using errcode = 'P0001'; end if;
  update public.everus_members m set push_token = v_token where m.user_id = auth.uid();
  if not found then raise exception 'not_member' using errcode = 'P0001'; end if;
end;
$$;

-- Everything of the caller's on the server: unlink (the couple and its rows) and their invites.
-- Deleting the anonymous auth user itself is the server route's job. Returns { ok: true, couple_id }.
create or replace function public.everus_delete_me()
returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  v_result := public.everus_unlink();
  delete from public.everus_invites i where i.user_id = auth.uid();
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Server only (service_role)
-- ---------------------------------------------------------------------------------------------

-- Counts one AI request for a couple today (UTC) if under p_limit. Returns { allowed, used, limit };
-- a refused request is not counted.
create or replace function public.everus_ai_take(p_couple uuid, p_limit int)
returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_used int;
begin
  if p_couple is null or not exists (select 1 from public.everus_couples c where c.id = p_couple) then
    raise exception 'no_couple' using errcode = 'P0001';
  end if;
  if p_limit is null or p_limit < 0 then raise exception 'bad_limit' using errcode = 'P0001'; end if;
  insert into public.everus_ai_usage as u (couple_id, day, count)
  select p_couple, v_day, 1 where p_limit > 0
  on conflict (couple_id, day) do update set count = u.count + 1 where u.count < p_limit
  returning u.count into v_used;
  if v_used is not null then
    return jsonb_build_object('allowed', true, 'used', v_used, 'limit', p_limit);
  end if;
  select u.count into v_used from public.everus_ai_usage u where u.couple_id = p_couple and u.day = v_day;
  return jsonb_build_object('allowed', false, 'used', coalesce(v_used, 0), 'limit', p_limit);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Row-level security and privileges
-- ---------------------------------------------------------------------------------------------

alter table public.everus_couples enable row level security;
alter table public.everus_members enable row level security;
alter table public.everus_invites enable row level security;
alter table public.everus_records enable row level security;
alter table public.everus_ai_usage enable row level security;

-- No client reads or writes a table directly (no policies, no privileges); the server uses the service role.
revoke all on table
  public.everus_couples, public.everus_members, public.everus_invites, public.everus_records, public.everus_ai_usage
from public, anon, authenticated;
grant all on table
  public.everus_couples, public.everus_members, public.everus_invites, public.everus_records, public.everus_ai_usage
to service_role;

-- Functions: nothing for anon; the app's for signed-in users; the rest for the server only.
do $$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as sig from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname like 'everus\_%'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn.sig);
    execute format('grant execute on function %s to service_role', fn.sig);
  end loop;
end;
$$;
grant execute on function
  public.everus_is_member(uuid),
  public.everus_media_allowed(text),
  public.everus_state(),
  public.everus_create_invite(text, text, text),
  public.everus_invite_preview(text),
  public.everus_accept_invite(text, text, text),
  public.everus_push(jsonb),
  public.everus_pull(timestamptz, text, text, int),
  public.everus_unlink(),
  public.everus_set_push_token(text),
  public.everus_delete_me()
to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Storage: photos, videos and voice notes, private to the couple, at <couple_id>/<file>
-- ---------------------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('everus-media', 'everus-media', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "everus: couple reads media" on storage.objects;
create policy "everus: couple reads media" on storage.objects
  for select to authenticated using (bucket_id = 'everus-media' and public.everus_media_allowed(name));

drop policy if exists "everus: couple adds media" on storage.objects;
create policy "everus: couple adds media" on storage.objects
  for insert to authenticated with check (bucket_id = 'everus-media' and public.everus_media_allowed(name));

drop policy if exists "everus: couple replaces media" on storage.objects;
create policy "everus: couple replaces media" on storage.objects
  for update to authenticated
  using (bucket_id = 'everus-media' and public.everus_media_allowed(name))
  with check (bucket_id = 'everus-media' and public.everus_media_allowed(name));

drop policy if exists "everus: couple removes media" on storage.objects;
create policy "everus: couple removes media" on storage.objects
  for delete to authenticated using (bucket_id = 'everus-media' and public.everus_media_allowed(name));

notify pgrst, 'reload schema';

-- Check (run after): every row should say true.
--   select 'tables' as what, count(*) = 5 as ok from pg_tables where schemaname = 'public' and tablename like 'everus\_%' and rowsecurity
--   union all select 'no policies on the tables', count(*) = 0 from pg_policies where schemaname = 'public' and tablename like 'everus\_%'
--   union all select 'functions', count(*) = 15 from pg_proc where pronamespace = 'public'::regnamespace and proname like 'everus\_%'
--   union all select 'bucket', count(*) = 1 from storage.buckets where id = 'everus-media' and not public
--   union all select 'storage policies', count(*) = 4 from pg_policies where schemaname = 'storage' and policyname like 'everus:%'
--   union all select 'no client reads records', not has_table_privilege('authenticated', 'public.everus_records', 'select') and not has_table_privilege('anon', 'public.everus_records', 'select')
--   union all select 'the app can pull', has_function_privilege('authenticated', 'public.everus_pull(timestamptz, text, text, int)', 'execute')
--   union all select 'anon calls nothing', not has_function_privilege('anon', 'public.everus_state()', 'execute')
--   union all select 'ai metering is the server''s', not has_function_privilege('authenticated', 'public.everus_ai_take(uuid, int)', 'execute')
--   union all select 'pgcrypto', exists (select 1 from pg_proc where proname = 'gen_random_bytes' and pronamespace = 'extensions'::regnamespace);
