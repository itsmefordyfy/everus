-- Ask Evy's free messages (20261123300000_everus_ai_free.sql): 3 in all per person, a retry never counts twice, a
-- failure gives its message back, and only the server can touch any of it. Run by run.sh on its own database.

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

insert into auth.users (id) values ('00000000-0000-4000-8000-00000000000a'), ('00000000-0000-4000-8000-00000000000b');

select t.ok((public.everus_ai_free_begin('00000000-0000-4000-8000-00000000000a', 'chat1-m1', 3) ->> 'used')::int = 1, 'the first message is allowed and counted');
select public.everus_ai_free_complete('00000000-0000-4000-8000-00000000000a', 'chat1-m1');
select t.ok((public.everus_ai_free_begin('00000000-0000-4000-8000-00000000000a', 'chat1-m1', 3) ->> 'reused')::boolean, 'the same question again reuses its message');
select t.ok((public.everus_ai_free_usage('00000000-0000-4000-8000-00000000000a', 3) ->> 'used')::int = 1, 'a retry is never counted twice');

select public.everus_ai_free_begin('00000000-0000-4000-8000-00000000000a', 'chat1-m2', 3);
select public.everus_ai_free_release('00000000-0000-4000-8000-00000000000a', 'chat1-m2');
select t.ok((public.everus_ai_free_usage('00000000-0000-4000-8000-00000000000a', 3) ->> 'used')::int = 1, 'a failed answer gives its message back');

select public.everus_ai_free_begin('00000000-0000-4000-8000-00000000000a', 'chat1-m2', 3);
select public.everus_ai_free_complete('00000000-0000-4000-8000-00000000000a', 'chat1-m2');
select public.everus_ai_free_begin('00000000-0000-4000-8000-00000000000a', 'chat2-m1', 3);
select public.everus_ai_free_complete('00000000-0000-4000-8000-00000000000a', 'chat2-m1');
select t.ok(not (public.everus_ai_free_begin('00000000-0000-4000-8000-00000000000a', 'chat3-m1', 3) ->> 'allowed')::boolean, 'the fourth message is refused, in a new chat too');
select public.everus_ai_free_release('00000000-0000-4000-8000-00000000000a', 'chat1-m1');
select t.ok((public.everus_ai_free_usage('00000000-0000-4000-8000-00000000000a', 3) ->> 'used')::int = 3, 'a delivered message is never given back');
select t.ok((public.everus_ai_free_begin('00000000-0000-4000-8000-00000000000b', 'chat1-m1', 3) ->> 'allowed')::boolean, 'each person has their own three');

update public.everus_ai_free set started_at = now() - interval '10 minutes' where user_id = '00000000-0000-4000-8000-00000000000b';
select t.ok((public.everus_ai_free_usage('00000000-0000-4000-8000-00000000000b', 3) ->> 'used')::int = 0, 'a reservation from a request that died long ago no longer counts');

select t.refused($$ set role authenticated; select public.everus_ai_free_begin('00000000-0000-4000-8000-00000000000b', 'x-m1', 99) $$, 'a signed-in phone cannot count its own messages');
reset role;
select t.refused($$ set role anon; select * from public.everus_ai_free $$, 'nobody but the server reads the table');
reset role;
