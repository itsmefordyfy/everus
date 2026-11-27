-- EverUs (2026-11-23): one partner only, enforced by the database itself.
-- The connect functions already refuse a third person (`already_linked`); this is the backstop that holds even if a
-- future function or a direct write forgets to check. A couple can never hold more than two members. Safe to re-run.
create or replace function public.everus_members_max_two()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- Serialise inserts into the same couple so two at once can't both see one member.
  perform pg_advisory_xact_lock(hashtextextended('everus:couple:' || new.couple_id::text, 0));
  if (select count(*) from public.everus_members m where m.couple_id = new.couple_id) >= 2 then
    raise exception 'already_linked' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists everus_members_max_two on public.everus_members;
create trigger everus_members_max_two
  before insert on public.everus_members
  for each row execute function public.everus_members_max_two();

-- Server only, like every everus_ function (a trigger runs whatever the caller's rights; this keeps a re-run identical).
revoke all on function public.everus_members_max_two() from public, anon, authenticated;
grant execute on function public.everus_members_max_two() to service_role;
