-- everus_answered_gates (20261122200000_everus_answered.sql): "your partner answered" without the answer.
-- Run by run.sh on its own database with stubs.sql and every migration applied. Each check prints "ok: ..." or
-- raises "FAIL: ...". People: Ana and Ben (a couple), Cy (in no couple), Dot and Eve (another couple).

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
-- A day's gate, `days` before today.
create function t.day(days int) returns text language sql as $$ select 'daily:' || to_char(current_date - days, 'YYYY-MM-DD') $$;
-- What the caller gets, as one sorted list.
create function t.gates(p_since date default current_date - 30) returns text language sql as $$
  select coalesce(string_agg(g.gate, ',' order by g.gate), '') from public.everus_answered_gates(p_since) g
$$;
-- An answer record for everus_push.
create function t.answer(p_gate text, p_member text, p_value text, p_deleted boolean default false) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('tbl', 'answers', 'id', p_gate || ':' || p_member,
    'data', jsonb_build_object('gate', p_gate, 'member_id', p_member, 'kind', 'daily', 'prompt_id', 'q1', 'value', p_value),
    'updated_at', clock_timestamp(), 'updated_by', p_member, 'deleted', p_deleted))
$$;
grant execute on all functions in schema t to anon, authenticated, service_role;

insert into auth.users (id, is_anonymous) values
  ('a0000000-0000-4000-8000-000000000001', true), ('b0000000-0000-4000-8000-000000000002', true),
  ('c0000000-0000-4000-8000-000000000003', true), ('d0000000-0000-4000-8000-000000000004', true),
  ('e0000000-0000-4000-8000-000000000005', true);
\set ana '''a0000000-0000-4000-8000-000000000001'''
\set ben '''b0000000-0000-4000-8000-000000000002'''
\set cy '''c0000000-0000-4000-8000-000000000003'''
\set dot '''d0000000-0000-4000-8000-000000000004'''
\set eve '''e0000000-0000-4000-8000-000000000005'''

-- Two couples, made directly (linking itself is tested in everus.test.sql).
insert into public.everus_couples (id) values ('11111111-1111-4111-8111-111111111111'), ('22222222-2222-4222-8222-222222222222');
insert into public.everus_members (couple_id, member_id, user_id, display_name) values
  ('11111111-1111-4111-8111-111111111111', 'mem-ana', :ana, 'Ana'),
  ('11111111-1111-4111-8111-111111111111', 'mem-ben', :ben, 'Ben'),
  ('22222222-2222-4222-8222-222222222222', 'mem-dot', :dot, 'Dot'),
  ('22222222-2222-4222-8222-222222222222', 'mem-eve', :eve, 'Eve');

-- ---- Who may ask -----------------------------------------------------------------------------------------
set role anon;
select t.as_user(null);
select t.refused('select * from public.everus_answered_gates(current_date)', 'anon cannot ask which gates were answered');
reset role;
set role authenticated;
select t.as_user(null);
select t.raises('select * from public.everus_answered_gates(current_date)', 'not_signed_in', 'a caller with no identity is refused');
select t.as_user(:cy);
select t.raises('select * from public.everus_answered_gates(current_date)', 'not_member', 'someone in no couple is refused');
reset role;
select t.ok(
  (select string_agg(a, ',') from (select unnest(proargnames) a from pg_proc where proname = 'everus_answered_gates') x) = 'p_since,gate'
  and (select prorettype = 'text'::regtype and proretset from pg_proc where proname = 'everus_answered_gates'),
  'the function returns only gate text (no value, member or row)');

-- ---- The signal --------------------------------------------------------------------------------------------
set role authenticated;
select t.as_user(:ana);
select t.ok(t.gates() = '', 'nothing before anyone answered');
select t.ok(public.everus_push(t.answer(t.day(0), 'mem-ana', 'Ana today')) = 1, 'Ana answers today');
select t.ok(public.everus_push(t.answer(t.day(1), 'mem-ana', 'Ana yesterday')) = 1, 'Ana answers yesterday');
select t.ok(public.everus_push(t.answer(t.day(2), 'mem-ana', 'Ana, deleted later')) = 1, 'Ana answers two days ago');
select t.ok(public.everus_push(t.answer(t.day(2), 'mem-ana', null, true)) = 1, 'and deletes that answer');
select t.ok(public.everus_push(t.answer(t.day(20), 'mem-ana', 'Ana long ago')) = 1, 'Ana answers 20 days ago');
select t.ok(public.everus_push(jsonb_build_array(jsonb_build_object('tbl', 'answers', 'id', 'tot:1:mem-ana',
  'data', jsonb_build_object('gate', 'tot:2026-11-22', 'member_id', 'mem-ana', 'value', 'cats'),
  'updated_at', clock_timestamp(), 'updated_by', 'mem-ana', 'deleted', false))) = 1, 'Ana plays a This or That round');
select t.ok(t.gates() = '', 'Ana''s own answers never show as the partner''s');

select t.as_user(:ben);
select t.ok(t.gates() = t.day(1) || ',' || t.day(0), 'Ben sees the daily gates only Ana answered (today and yesterday)');
select t.ok(not exists (select 1 from public.everus_answered_gates(null) g where g.gate like '%Ana%'), 'no answer text comes back');
select t.ok(t.gates() not like '%' || t.day(2) || '%', 'a deleted answer doesn''t count');
select t.ok(t.gates() not like '%' || t.day(20) || '%', 'days older than 14 are never returned, whatever p_since says');
select t.ok(t.gates(current_date) = t.day(0), 'p_since narrows the window');
select t.ok(t.gates() not like '%tot:%', 'only daily gates are returned');
select t.ok(public.everus_push(t.answer(t.day(0), 'mem-ben', 'Ben today')) = 1, 'Ben answers today');
select t.ok(t.gates() = t.day(1), 'nothing for a gate once Ben answered it');
select t.ok(public.everus_push(t.answer(t.day(0), 'mem-ben', null, true)) = 1, 'Ben deletes his answer');
select t.ok(t.gates() = t.day(1) || ',' || t.day(0), 'a deleted answer of mine doesn''t count as answered');

select t.as_user(:dot);
select t.ok(t.gates() = '', 'another couple sees nothing of Ana''s answers');
select t.ok(public.everus_push(t.answer(t.day(0), 'mem-eve', 'forged')) = 0, 'Dot cannot answer in Eve''s name');
select t.as_user(:eve);
select t.ok(t.gates() = '', 'so Eve is not told Dot answered');
reset role;
