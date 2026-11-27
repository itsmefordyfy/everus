-- EverUs server tests: linking, RLS, sync, the server-enforced reveals, unlink. Run by run.sh on a local
-- Postgres with stubs.sql and the migration applied. Each check prints "ok: ..." or raises "FAIL: ...".
-- People: Ana and Ben (a couple), Cy (a third person), Dee (Ben's new phone), Eli, Fay, Gus (others).

\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = warning;

create schema t;
grant usage on schema t to anon, authenticated, service_role;
create function t.ok(pass boolean, what text) returns void language plpgsql as $$
begin
  if pass is not true then raise exception 'FAIL: %', what; end if;
  raise warning 'ok: %', what;
end $$;
-- Passes only if the statement raises (any error).
create function t.refused(statement text, what text) returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    raise warning 'ok: % (%)', what, sqlerrm;
    return;
  end;
  raise exception 'FAIL: % (it was allowed)', what;
end $$;
-- Passes only if the statement raises exactly this code (the app maps these).
create function t.raises(statement text, code text, what text) returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlerrm = code and sqlstate = 'P0001' then
      raise warning 'ok: % (%)', what, code;
      return;
    end if;
    raise exception 'FAIL: % (raised % / %, wanted %)', what, sqlstate, sqlerrm, code;
  end;
  raise exception 'FAIL: % (it was allowed, wanted %)', what, code;
end $$;
create function t.as_user(who uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', coalesce(who::text, ''), false) $$;
-- The ids of what the caller pulls from the start (or after a cursor), as a sorted list "tbl:id".
create function t.pulled(p_since timestamptz default null, p_tbl text default null, p_id text default null) returns text language sql as $$
  select coalesce(string_agg(p.tbl || ':' || p.id, ',' order by p.tbl, p.id), '')
  from public.everus_pull(p_since, p_tbl, p_id, 1000) p
$$;
-- One record for everus_push.
create function t.rec(p_tbl text, p_id text, p_data jsonb, p_at timestamptz default clock_timestamp(), p_deleted boolean default false) returns jsonb language sql as $$
  select jsonb_build_object('tbl', p_tbl, 'id', p_id, 'data', p_data, 'updated_at', p_at, 'updated_by', 'whoever', 'deleted', p_deleted)
$$;
grant execute on all functions in schema t to anon, authenticated, service_role;

insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-000000000001', true), ('b0000000-0000-4000-8000-000000000002', true),
  ('c0000000-0000-4000-8000-000000000003', true), ('d0000000-0000-4000-8000-000000000004', true),
  ('e0000000-0000-4000-8000-000000000005', true), ('f0000000-0000-4000-8000-000000000006', true),
  ('07000000-0000-4000-8000-000000000007', true);
\set ana '''a0000000-0000-4000-8000-000000000001'''
\set ben '''b0000000-0000-4000-8000-000000000002'''
\set cy '''c0000000-0000-4000-8000-000000000003'''
\set dee '''d0000000-0000-4000-8000-000000000004'''
\set eli '''e0000000-0000-4000-8000-000000000005'''
\set fay '''f0000000-0000-4000-8000-000000000006'''
\set gus '''07000000-0000-4000-8000-000000000007'''

-- ---- Signed out (anon) gets nothing -----------------------------------------------------------
set role anon;
select t.as_user(null);
select t.refused('select * from public.everus_records', 'anon cannot read records');
select t.refused('select public.everus_state()', 'anon cannot call the app''s functions');
select t.refused('select public.everus_accept_invite(repeat(''a'', 64), ''m'', ''X'')', 'anon cannot accept a code');
reset role;

-- ---- Linking -------------------------------------------------------------------------------------
set role authenticated;
select t.as_user(:ana);
select t.ok(public.everus_state() = '{"couple_id": null}'::jsonb, 'before linking the state is { couple_id: null }');
select t.raises('select public.everus_create_invite(''friend'', ''mem-ana'', ''Ana'')', 'bad_kind', 'an unknown invite kind is refused');
select t.raises('select public.everus_create_invite(''link'', ''mem ana!'', ''Ana'')', 'bad_member', 'a malformed member id is refused');
select t.raises('select public.everus_create_invite(''link'', ''mem-ana'', ''   '')', 'bad_name', 'an empty name is refused');
select t.raises('select public.everus_create_invite(''reconnect'', ''mem-ana'', ''Ana'')', 'not_linked', 'a reconnect code needs a partner');
select public.everus_create_invite('link', 'mem-ana', ' Ana ') ->> 'code' as ana_code \gset
select t.ok(:'ana_code' ~ '^[0-9a-f]{64}$', 'a code is 64 hex characters');
select t.raises(format('select public.everus_accept_invite(%L, ''mem-ana2'', ''Ana'')', :'ana_code'), 'own_code', 'accepting your own code is refused');
reset role;
select t.ok((select code_hash from public.everus_invites where user_id = :ana) = extensions.digest(:'ana_code', 'sha256'), 'only the code''s SHA-256 is stored');
select t.ok((select expires_at - created_at from public.everus_invites where user_id = :ana) = interval '10 minutes', 'a code lasts 10 minutes');

set role authenticated;
select t.as_user(:ben);
select t.ok(public.everus_invite_preview(upper(:'ana_code')) ->> 'display_name' = 'Ana', 'a scanned code previews the inviter''s name (trimmed)');
select t.ok(public.everus_invite_preview(repeat('0', 64)) is null, 'an unknown code previews nothing');
select t.raises(format('select public.everus_accept_invite(%L, ''mem-ben'', ''Ben'')', 'not-a-code'), 'invalid_code', 'a malformed code is refused');
select t.raises(format('select public.everus_accept_invite(%L, ''mem-ben'', ''Ben'')', repeat('ab', 32)), 'invalid_code', 'an unknown code is refused');
select public.everus_accept_invite(:'ana_code', 'mem-ben', 'Ben') as linked \gset
select t.ok((:'linked'::jsonb ->> 'member_id') = 'mem-ben' and (:'linked'::jsonb #>> '{partner,member_id}') = 'mem-ana' and (:'linked'::jsonb #>> '{partner,display_name}') = 'Ana', 'accepting links the two: { couple_id, member_id, partner }');
select :'linked'::jsonb ->> 'couple_id' as couple \gset
select t.ok(public.everus_accept_invite(:'ana_code', 'mem-ben', 'Ben') = :'linked'::jsonb, 'a retry of the same accept gets the same answer');
select t.ok(public.everus_state() ->> 'member_id' = 'mem-ben' and jsonb_array_length(public.everus_state() -> 'members') = 2, 'Ben''s state names him and two members');
select t.ok(public.everus_state() -> 'members' @> '[{"member_id": "mem-ben", "display_name": "Ben", "is_me": true}, {"member_id": "mem-ana", "display_name": "Ana", "is_me": false}]', 'members say who is me');
select t.ok(public.everus_is_member(:'couple') and not public.everus_is_member(gen_random_uuid()), 'everus_is_member answers for the caller');
select t.raises('select public.everus_create_invite(''link'', ''mem-ben'', ''Ben'')', 'already_linked', 'a linked person cannot make a link code');
reset role;

set role authenticated;
select t.as_user(:cy);
select t.raises(format('select public.everus_accept_invite(%L, ''mem-cy'', ''Cy'')', :'ana_code'), 'code_used', 'a used code is refused');
select public.everus_create_invite('link', 'mem-cy', 'Cy') ->> 'code' as cy_code \gset
select public.everus_create_invite('link', 'mem-cy', 'Cy') ->> 'code' as cy_code2 \gset
reset role;
set role authenticated;
select t.as_user(:ana);
select t.raises(format('select public.everus_accept_invite(%L, ''mem-ana'', ''Ana'')', :'cy_code'), 'already_linked', 'a third person: someone already linked cannot accept their code');
reset role;
set role authenticated;
select t.as_user(:cy);
select t.raises('select public.everus_accept_invite(' || quote_literal(:'cy_code') || ', ''x'', ''x'')', 'own_code', 'Cy cannot use his own code either');
reset role;
-- A third person scanning a fresh link code of a linked person: no such code can be made (above), and an
-- older one made before linking is refused at accept.
insert into public.everus_invites (user_id, member_id, display_name, code_hash, kind, expires_at)
values (:ana, 'mem-ana', 'Ana', extensions.digest(repeat('c', 64), 'sha256'), 'link', now() + interval '5 minutes');
set role authenticated;
select t.as_user(:cy);
select t.raises(format('select public.everus_accept_invite(%L, ''mem-cy'', ''Cy'')', repeat('c', 64)), 'already_linked', 'a third person is refused: the inviter''s couple is full');
select t.ok(public.everus_state() = '{"couple_id": null}'::jsonb, 'the refused third person is in no couple');
reset role;
-- Expired code.
update public.everus_invites set expires_at = now() - interval '1 second', created_at = now() - interval '11 minutes' where code_hash = extensions.digest(:'cy_code', 'sha256');
set role authenticated;
select t.as_user(:eli);
select t.raises(format('select public.everus_accept_invite(%L, ''mem-eli'', ''Eli'')', :'cy_code'), 'code_expired', 'an expired code is refused');
select t.ok(public.everus_invite_preview(:'cy_code') is null, 'an expired code previews nothing');
reset role;
set role authenticated;
select t.as_user(:eli);
select t.raises(format('select public.everus_accept_invite(%L, ''mem-cy'', ''Eli'')', :'cy_code2'), 'bad_member', 'the joiner cannot take the inviter''s member id');
select t.ok(public.everus_state() = '{"couple_id": null}'::jsonb, 'a refused accept leaves nothing behind');
reset role;
-- Too many codes.
set role authenticated;
select t.as_user(:gus);
select public.everus_create_invite('link', 'mem-gus', 'Gus') from generate_series(1, 10);
select t.raises('select public.everus_create_invite(''link'', ''mem-gus'', ''Gus'')', 'too_many_invites', 'more than 10 codes in 10 minutes are refused');
reset role;

-- ---- RLS: no direct table access -------------------------------------------------------------------
set role authenticated;
select t.as_user(:ana);
select t.refused('select * from public.everus_records', 'a member cannot read records directly');
select t.refused('select * from public.everus_members', 'a member cannot read members directly');
select t.refused('select * from public.everus_couples', 'a member cannot read couples directly');
select t.refused('select * from public.everus_invites', 'a member cannot read invites directly');
select t.refused('select * from public.everus_ai_usage', 'a member cannot read AI usage directly');
select t.refused(format('insert into public.everus_records (couple_id, tbl, id, data, updated_at, updated_by) values (%L, ''notes'', ''x'', ''{}'', now(), ''mem-ana'')', :'couple'), 'a member cannot insert records directly');
select t.refused(format('update public.everus_couples set plus_until = now() + interval ''1 year'' where id = %L', :'couple'), 'a member cannot grant themselves Plus');
select t.refused('delete from public.everus_members', 'a member cannot delete members directly');
select t.refused(format('select public.everus_ai_take(%L, 100)', :'couple'), 'AI metering is the server''s only');
reset role;

-- ---- Push and pull ----------------------------------------------------------------------------------
set role authenticated;
select t.as_user(:ana);
select t.ok(public.everus_push(jsonb_build_array(
  t.rec('memories', 'm1', '{"title": "First date"}', '2026-11-20T10:00:00Z'),
  t.rec('couple_profile', 'profile', '{"start_date": "2020-02-29"}', '2026-11-20T10:00:00Z'))) = 2, 'a push applies its rows');
reset role;
set role authenticated;
select t.as_user(:ben);
select t.ok(t.pulled() = 'couple_profile:profile,memories:m1', 'the partner pulls them');
select t.ok((select p.updated_by from public.everus_pull(null, null, null, 10) p where p.id = 'm1') = 'mem-ana', 'updated_by is the writer''s member id, whatever the client sent');
select t.ok(public.everus_push(jsonb_build_array(t.rec('memories', 'm1', '{"title": "Older"}', '2026-11-19T10:00:00Z'))) = 0, 'LWW: an older row is ignored');
select t.ok(public.everus_push(jsonb_build_array(t.rec('memories', 'm1', '{"title": "Same time"}', '2026-11-20T10:00:00Z'))) = 0, 'LWW: an equally old row is ignored');
select t.ok((select p.data ->> 'title' from public.everus_pull(null, null, null, 10) p where p.id = 'm1') = 'First date', 'the stored row is unchanged');
select max(p.server_at) as ben_cur_at from public.everus_pull(null, null, null, 1000) p \gset
select t.ok(public.everus_push(jsonb_build_array(t.rec('memories', 'm1', '{"title": "First date!"}', '2026-11-21T10:00:00Z'))) = 1, 'LWW: a newer row wins');
reset role;
set role authenticated;
select t.as_user(:ana);
select t.ok((select string_agg(p.id || '=' || (p.data ->> 'title'), ',') from public.everus_pull(:'ben_cur_at', 'zzz', 'zzz', 1000) p) = 'm1=First date!', 'the other phone pulls only what changed after its cursor');
select t.raises('select public.everus_push(jsonb_build_array(t.rec(''journal_entries'', ''j1'', ''{"body": "private"}'')))', 'bad_table', 'the allowlist rejects a table that is not synced');
select t.raises('select public.everus_push(jsonb_build_array(t.rec(''sync_outbox'', ''x'', ''{}'')))', 'bad_table', 'the allowlist rejects bookkeeping tables');
select t.ok(public.everus_push(jsonb_build_array(t.rec('visit_plans', 'vp1', '{"starts_on": "2026-12-20"}', '2026-11-20T10:00:00Z'))) = 1, 'the allowlist takes the Visit planner''s table (20261125100000)');
select t.ok((select count(*) from public.everus_pull(null, null, null, 1000) p where p.tbl = 'visit_plans') = 1, 'a visit plan is pulled like any shared row');
select t.raises('select public.everus_push(''{"tbl": "memories"}''::jsonb)', 'bad_batch', 'a batch must be an array');
select t.raises('select public.everus_push((select jsonb_agg(t.rec(''memories'', ''bulk'' || g, ''{}'')) from generate_series(1, 501) g))', 'batch_too_large', 'a batch is at most 500 rows');
select t.raises('select public.everus_push(jsonb_build_array(jsonb_build_object(''tbl'', ''memories'', ''id'', ''m9'', ''data'', ''{}''::jsonb, ''updated_at'', ''yesterday-ish'')))', 'bad_record', 'a row without a valid updated_at is refused');
select t.raises('select public.everus_push(jsonb_build_array(t.rec(''notes'', ''n9'', ''{"from_member": "mem-ana", "deliver_at": "soon"}'')))', 'bad_record', 'a note with an unreadable deliver_at is refused');
select t.raises('select public.everus_push(jsonb_build_array(t.rec(''answers'', ''a9'', ''{"member_id": "mem-ana"}'')))', 'bad_record', 'an answer without a gate is refused');
select t.ok(public.everus_push(jsonb_build_array(t.rec('memories', 'future', '{}', now() + interval '1 day'))) = 1, 'a row from a clock far ahead is taken');
reset role;
select t.ok((select updated_at from public.everus_records where id = 'future') <= now(), 'an updated_at more than 5 minutes ahead is clamped to now');
select t.ok((select updated_at from public.everus_records where id = 'm1') = '2026-11-21T10:00:00Z', 'a normal updated_at is kept as sent');

-- Paging: (server_at, tbl, id) cursor, no row skipped or repeated.
set role authenticated;
select t.as_user(:ana);
select public.everus_push((select jsonb_agg(t.rec('plans', 'p' || g, '{}', '2026-11-20T10:00:00Z')) from generate_series(1, 5) g));
create temp table pages (n int, tbl text, id text);
do $$
declare
  c_at timestamptz; c_tbl text; c_id text; n int := 0; got int;
begin
  loop
    n := n + 1;
    insert into pages select n, p.tbl, p.id from public.everus_pull(c_at, c_tbl, c_id, 2) p;
    get diagnostics got = row_count;
    exit when got = 0 or n > 50;
    select p.server_at, p.tbl, p.id into c_at, c_tbl, c_id from public.everus_pull(c_at, c_tbl, c_id, 2) p order by p.server_at desc, p.tbl desc, p.id desc limit 1;
  end loop;
end $$;
select t.ok((select count(*) from pages) = (select count(*) from public.everus_pull(null, null, null, 1000)) and (select count(distinct (tbl, id)) from pages) = (select count(*) from pages), 'paging by the cursor returns every row once');
select t.ok((select max(n) from pages where tbl is not null) > 3, 'a small limit really pages');
select t.ok((select count(*) from public.everus_pull(null, null, null, 5000)) <= 1000 and (select count(*) from public.everus_pull(null, null, null, 0)) = 1, 'the limit is kept between 1 and 1000');
drop table pages;
reset role;

-- ---- Answers: pairs answers only within one gate ------------------------------------------------------
set role authenticated;
select t.as_user(:ana);
select t.ok(public.everus_push(jsonb_build_array(
  t.rec('answers', 'daily:2026-11-22:mem-ana', '{"gate": "daily:2026-11-22", "member_id": "mem-ana", "value": "Ana says yes"}'),
  t.rec('answers', 'daily:2026-11-23:mem-ana', '{"gate": "daily:2026-11-23", "member_id": "mem-ana", "value": "Ana tomorrow"}'))) = 2, 'Ana answers two days');
select t.ok(t.pulled() like '%answers:daily:2026-11-22:mem-ana%', 'Ana sees her own answers');
reset role;
set role authenticated;
select t.as_user(:ben);
select t.ok(t.pulled() not like '%answers:%', 'Ben sees none of Ana''s answers before he answers');
select t.ok(public.everus_push(jsonb_build_array(t.rec('memories', 'm2', '{"title": "after Ana answered"}'))) = 1, 'Ben writes something else');
select p.server_at as ben_at, p.tbl as ben_tbl, p.id as ben_id from public.everus_pull(null, null, null, 1000) p order by p.server_at desc, p.tbl desc, p.id desc limit 1 \gset
reset role;
select t.ok((select server_at from public.everus_records where id = 'daily:2026-11-22:mem-ana') < :'ben_at'::timestamptz, 'Ben''s cursor is now past Ana''s answer');
set role authenticated;
select t.as_user(:ben);
select t.ok(public.everus_push(jsonb_build_array(t.rec('answers', 'daily:2026-11-22:mem-ana', '{"gate": "daily:2026-11-22", "member_id": "mem-ana", "value": "forged"}'))) = 0, 'Ben cannot write Ana''s answer');
select t.ok(public.everus_push(jsonb_build_array(t.rec('answers', 'forged', '{"gate": "daily:2026-11-23", "member_id": "mem-ana", "value": "forged"}'))) = 0, 'Ben cannot write an answer in Ana''s name');
select t.ok(public.everus_push(jsonb_build_array(t.rec('answers', 'daily:2026-11-22:mem-ben', '{"gate": "daily:2026-11-22", "member_id": "mem-ben", "value": "Ben says yes"}'))) = 1, 'Ben answers the same gate');
select t.ok(t.pulled(:'ben_at', :'ben_tbl', :'ben_id') = 'answers:daily:2026-11-22:mem-ana,answers:daily:2026-11-22:mem-ben', 'Ana''s answer appears on Ben''s next pull though his cursor was past it');
select t.ok((select p.data ->> 'value' from public.everus_pull(null, null, null, 1000) p where p.id = 'daily:2026-11-22:mem-ana') = 'Ana says yes', 'Ben reads Ana''s answer unchanged');
select t.ok(t.pulled() not like '%daily:2026-11-23%', 'a different gate stays hidden');
reset role;
set role authenticated;
select t.as_user(:ana);
select t.ok(t.pulled() like '%answers:daily:2026-11-22:mem-ben%', 'Ana sees Ben''s answer to the gate she answered');
reset role;
set role authenticated;
select t.as_user(:ben);
select t.ok(public.everus_push(jsonb_build_array(t.rec('answers', 'daily:2026-11-22:mem-ana', '{}', clock_timestamp(), true))) = 0, 'Ben cannot delete Ana''s answer');
reset role;

-- ---- Capsules: locked items hidden from the partner until unlock_at ----------------------------------
set role authenticated;
select t.as_user(:ana);
select t.ok(public.everus_push(jsonb_build_array(
  t.rec('capsules', 'cap1', jsonb_build_object('title', 'Soon', 'unlock_at', to_char((clock_timestamp() + interval '2 seconds') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))),
  t.rec('capsule_items', 'it1', '{"capsule_id": "cap1", "created_by": "mem-ana", "body": "secret letter"}'),
  t.rec('capsules', 'cap2', '{"title": "Ten years", "unlock_at": "2036-11-22T00:00:00Z"}'),
  t.rec('capsule_items', 'it2', '{"capsule_id": "cap2", "created_by": "mem-ana", "body": "ten year letter"}'),
  t.rec('capsule_items', 'it3', '{"capsule_id": "cap2", "created_by": "mem-ana", "body": "to be deleted"}'),
  t.rec('notes', 'n1', jsonb_build_object('from_member', 'mem-ana', 'body', 'see you soon', 'deliver_at', to_char((clock_timestamp() + interval '2 seconds') at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))),
  t.rec('notes', 'n2', '{"from_member": "mem-ana", "body": "now", "deliver_at": null}'),
  t.rec('notes', 'n3', '{"from_member": "mem-ana", "body": "next year", "deliver_at": "2027-11-22T00:00:00Z"}'))) = 8, 'Ana writes capsules, items and notes');
select t.ok(t.pulled() like '%capsule_items:it1%' and t.pulled() like '%capsule_items:it2%', 'the author sees her locked capsule items');
select t.ok(t.pulled() like '%notes:n1%' and t.pulled() like '%notes:n3%', 'the sender sees her scheduled notes');
select t.ok(public.everus_push(jsonb_build_array(t.rec('capsule_items', 'it3', '{}', clock_timestamp(), true))) = 1, 'Ana deletes a locked item');
reset role;
set role authenticated;
select t.as_user(:ben);
select p.server_at as cap_at, p.tbl as cap_tbl, p.id as cap_id from public.everus_pull(null, null, null, 1000) p order by p.server_at desc, p.tbl desc, p.id desc limit 1 \gset
select t.ok(t.pulled() like '%capsules:cap1%' and t.pulled() like '%capsules:cap2%', 'the partner sees the capsules themselves');
select t.ok(t.pulled() not like '%capsule_items:it1%' and t.pulled() not like '%capsule_items:it2%', 'the partner does not see locked capsule items');
select t.ok((select p.deleted and p.data ->> 'body' is null from public.everus_pull(null, null, null, 1000) p where p.id = 'it3'), 'a deleted locked item reaches the partner as a tombstone with no content');
select t.ok(t.pulled() like '%notes:n2%' and t.pulled() not like '%notes:n1%' and t.pulled() not like '%notes:n3%', 'future notes are hidden from the recipient, a note for now is not');
select t.ok(public.everus_push(jsonb_build_array(t.rec('capsule_items', 'it2', '{"capsule_id": "cap2", "created_by": "mem-ben", "body": "overwritten"}'))) = 0, 'the partner cannot overwrite a locked item he cannot see');
select t.ok(public.everus_push(jsonb_build_array(t.rec('notes', 'n3', '{"from_member": "mem-ben", "body": "overwritten"}'))) = 0, 'the recipient cannot overwrite a note');
select t.ok(public.everus_push(jsonb_build_array(t.rec('capsule_items', 'it4', '{"capsule_id": "cap2", "created_by": "mem-ben", "body": "Ben''s letter"}'))) = 1, 'the partner adds his own item to the locked capsule');
select t.ok(t.pulled() like '%capsule_items:it4%', 'and sees his own item');
reset role;
set role authenticated;
select t.as_user(:ana);
select t.ok(t.pulled() not like '%capsule_items:it4%', 'Ana does not see Ben''s locked item');
reset role;

select pg_sleep(2.5);

set role authenticated;
select t.as_user(:ben);
select t.ok(t.pulled(:'cap_at', :'cap_tbl', :'cap_id') like '%capsule_items:it1%', 'once unlock_at passes, the item reaches the partner past his cursor');
select t.ok(t.pulled(:'cap_at', :'cap_tbl', :'cap_id') like '%notes:n1%', 'once deliver_at passes, the note reaches the recipient past his cursor');
select t.ok(t.pulled() not like '%capsule_items:it2%' and t.pulled() not like '%notes:n3%', 'items and notes still ahead stay hidden');
select p.server_at as cap_at, p.tbl as cap_tbl, p.id as cap_id from public.everus_pull(null, null, null, 1000) p order by p.server_at desc, p.tbl desc, p.id desc limit 1 \gset
select t.ok(t.pulled(:'cap_at', :'cap_tbl', :'cap_id') = '', 'a release happens once: the next pull is empty');
reset role;
-- Opening a capsule early by editing it (unlock_at moved to the past) releases its items at once.
set role authenticated;
select t.as_user(:ana);
select t.ok(public.everus_push(jsonb_build_array(t.rec('capsules', 'cap2', '{"title": "Ten years", "unlock_at": "2026-01-01T00:00:00Z"}'))) = 1, 'Ana opens the ten-year capsule now');
reset role;
set role authenticated;
select t.as_user(:ben);
select t.ok(t.pulled(:'cap_at', :'cap_tbl', :'cap_id') = 'capsule_items:it2,capsule_items:it4,capsules:cap2', 'the opened capsule''s items reach Ben past his cursor');
reset role;

-- ---- Storage policies ---------------------------------------------------------------------------------
set role authenticated;
select t.as_user(:ana);
insert into storage.objects (bucket_id, name) values ('everus-media', :'couple' || '/photo-1.jpg');
select t.ok((select count(*) from storage.objects where bucket_id = 'everus-media') = 1, 'a member uploads into the couple''s folder and reads it');
select t.refused(format('insert into storage.objects (bucket_id, name) values (''everus-media'', %L)', gen_random_uuid()::text || '/x.jpg'), 'a member cannot upload into another couple''s folder');
select t.refused('insert into storage.objects (bucket_id, name) values (''everus-media'', ''not-a-uuid/x.jpg'')', 'a folder that is not a couple id is refused (no cast error)');
select t.refused('insert into storage.objects (bucket_id, name) values (''everus-media'', ''loose.jpg'')', 'a file outside any folder is refused');
reset role;
set role authenticated;
select t.as_user(:eli);
select t.ok((select count(*) from storage.objects where bucket_id = 'everus-media') = 0, 'a non-member sees none of the couple''s files');
select t.refused(format('insert into storage.objects (bucket_id, name) values (''everus-media'', %L)', :'couple' || '/x.jpg'), 'a non-member cannot upload into the couple''s folder');
delete from storage.objects where bucket_id = 'everus-media';
reset role;
select t.ok((select count(*) from storage.objects where bucket_id = 'everus-media') = 1, 'a non-member cannot delete the couple''s files');

-- ---- Non-members --------------------------------------------------------------------------------------
set role authenticated;
select t.as_user(:eli);
select t.raises('select public.everus_push(jsonb_build_array(t.rec(''memories'', ''x'', ''{}'')))', 'not_member', 'a non-member cannot push');
select t.raises('select * from public.everus_pull(null, null, null, 100)', 'not_member', 'a non-member cannot pull');
select t.raises('select public.everus_set_push_token(''ExponentPushToken[x]'')', 'not_member', 'a non-member has no push token to set');
reset role;

-- ---- Push token -----------------------------------------------------------------------------------------
set role authenticated;
select t.as_user(:ben);
select public.everus_set_push_token('ExponentPushToken[ben-old-phone]');
reset role;
select t.ok((select push_token from public.everus_members where user_id = :ben) = 'ExponentPushToken[ben-old-phone]', 'a member saves their push token');

-- ---- Reconnect: Ben lost his phone; Dee is his new phone -----------------------------------------------
set role authenticated;
select t.as_user(:ana);
select public.everus_create_invite('reconnect', null, null) ->> 'code' as re_code \gset
reset role;
set role authenticated;
select t.as_user(:dee);
select t.ok(public.everus_invite_preview(:'re_code') ->> 'kind' = 'reconnect', 'the preview says it is a reconnect code');
select public.everus_accept_invite(:'re_code', 'mem-new-phone', 'Ben (new phone)') as re \gset
select t.ok(:'re'::jsonb ->> 'couple_id' = :'couple' and :'re'::jsonb ->> 'member_id' = 'mem-ben' and :'re'::jsonb #>> '{partner,member_id}' = 'mem-ana', 'reconnect: the new phone gets the old member id back, same couple');
select t.ok(jsonb_array_length(public.everus_state() -> 'members') = 2 and public.everus_state() -> 'members' @> '[{"member_id": "mem-ben", "display_name": "Ben (new phone)", "is_me": true}]', 'still two members, the replaced one renamed');
select t.ok(t.pulled() like '%answers:daily:2026-11-22:mem-ana%' and t.pulled() like '%capsule_items:it1%' and t.pulled() like '%memories:m1%', 'the new phone pulls the story back, reveals included');
reset role;
select t.ok((select push_token from public.everus_members where user_id = :dee) is null, 'the old phone''s push token is dropped');
set role authenticated;
select t.as_user(:ben);
select t.ok(public.everus_state() = '{"couple_id": null}'::jsonb, 'the old phone is out of the couple');
select t.raises('select * from public.everus_pull(null, null, null, 100)', 'not_member', 'the old phone can no longer pull');
reset role;

-- ---- Couples of one: joining one, and moving out of one ------------------------------------------------
set role authenticated;
select t.as_user(:fay);
select public.everus_create_invite('link', 'mem-fay', 'Fay') ->> 'code' as fay_code \gset
reset role;
set role authenticated;
select t.as_user(:gus);
select public.everus_accept_invite(:'fay_code', 'mem-gus', 'Gus') ->> 'couple_id' as fg_couple \gset
select public.everus_push(jsonb_build_array(t.rec('memories', 'fg-1', '{}')));
reset role;
delete from public.everus_members where user_id = :fay;
delete from public.everus_invites where user_id = :gus;
set role authenticated;
select t.as_user(:gus);
select public.everus_create_invite('link', 'mem-gus', 'Gus') ->> 'code' as gus_code \gset
reset role;
set role authenticated;
select t.as_user(:eli);
select t.ok(public.everus_accept_invite(:'gus_code', 'mem-eli', 'Eli') ->> 'couple_id' = :'fg_couple', 'a link code from someone alone in a couple adds the joiner to it');
reset role;
delete from public.everus_members where user_id = :eli;
set role authenticated;
select t.as_user(:cy);
select public.everus_create_invite('link', 'mem-cy', 'Cy') ->> 'code' as cy_code3 \gset
reset role;
set role authenticated;
select t.as_user(:gus);
select t.ok(public.everus_accept_invite(:'cy_code3', 'mem-gus', 'Gus') ->> 'couple_id' <> :'fg_couple', 'someone alone in a couple who accepts a code moves to a new couple');
reset role;
select t.ok(not exists (select 1 from public.everus_couples where id = :'fg_couple') and not exists (select 1 from public.everus_records where couple_id = :'fg_couple'), 'the couple of one they left is gone with its rows');

-- ---- AI metering (server) ---------------------------------------------------------------------------------
set role service_role;
select t.ok(public.everus_ai_take(:'couple', 2) = '{"allowed": true, "used": 1, "limit": 2}'::jsonb, 'the server counts AI requests per couple per day');
select t.ok(public.everus_ai_take(:'couple', 2) = '{"allowed": true, "used": 2, "limit": 2}'::jsonb, 'up to the limit');
select t.ok(public.everus_ai_take(:'couple', 2) = '{"allowed": false, "used": 2, "limit": 2}'::jsonb, 'over the limit is refused and not counted');
select t.raises(format('select public.everus_ai_take(%L, 2)', gen_random_uuid()), 'no_couple', 'an unknown couple is refused');
reset role;

-- ---- Unlink and delete ------------------------------------------------------------------------------------
set role authenticated;
select t.as_user(:ana);
select t.ok(public.everus_unlink() = jsonb_build_object('ok', true, 'couple_id', :'couple'), 'unlink answers ok with the couple id (for the route to remove the files)');
select t.ok(public.everus_state() = '{"couple_id": null}'::jsonb, 'after unlink the caller is in no couple');
select t.ok(public.everus_unlink() = '{"ok": true, "couple_id": null}'::jsonb, 'unlinking again is harmless');
reset role;
select t.ok(not exists (select 1 from public.everus_records where couple_id = :'couple'), 'unlink deletes the couple''s records');
select t.ok(not exists (select 1 from public.everus_members where couple_id = :'couple') and not exists (select 1 from public.everus_couples where id = :'couple'), 'unlink deletes the membership and the couple');
select t.ok(not exists (select 1 from public.everus_ai_usage where couple_id = :'couple'), 'unlink deletes the couple''s AI usage');
set role authenticated;
select t.as_user(:dee);
select t.ok(public.everus_state() = '{"couple_id": null}'::jsonb, 'the partner is out too');
select t.raises('select public.everus_push(jsonb_build_array(t.rec(''memories'', ''late'', ''{}'')))', 'not_member', 'the partner''s outbox can no longer push into the old couple');
reset role;
set role authenticated;
select t.as_user(:cy);
select t.ok((public.everus_delete_me() ->> 'ok')::boolean, 'delete me answers ok');
select t.ok(public.everus_state() = '{"couple_id": null}'::jsonb, 'delete me unlinks');
reset role;
select t.ok(not exists (select 1 from public.everus_invites where user_id = :cy), 'delete me removes the caller''s codes');
