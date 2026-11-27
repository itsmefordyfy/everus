-- Stand-ins for what Supabase provides, so the EverUs migration can be tested on a plain local Postgres
-- (scripts/sql-tests/run.sh). Not a migration: never paste this into the SQL Editor.

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

-- Supabase grants every new public table and function to these roles by default.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

-- Supabase installs pgcrypto in the `extensions` schema.
create schema extensions;
create extension pgcrypto with schema extensions;
grant usage on schema extensions to anon, authenticated, service_role;

create schema auth;
create table auth.users (id uuid primary key, email text, is_anonymous boolean not null default false, created_at timestamptz not null default now());
-- Supabase reads the caller from the request's JWT; tests set it with set_config.
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role;

create schema storage;
create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text not null, owner uuid default auth.uid());
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to authenticated;
-- As in Supabase: every folder of an object's path, without the file name.
create function storage.foldername(name text) returns text[] language plpgsql as $$
declare
  _parts text[];
begin
  select string_to_array(name, '/') into _parts;
  return _parts[1:array_length(_parts, 1) - 1];
end
$$;
grant execute on function storage.foldername(text) to anon, authenticated, service_role;

-- Other apps in the same project, to check that the migration leaves them alone.
insert into storage.buckets (id, name) values ('pawfetti-pet-photos', 'pawfetti-pet-photos');
create policy "pawfetti: household reads pet photos" on storage.objects for select to authenticated using (bucket_id = 'pawfetti-pet-photos');
create table public.pawfetti_records (household_id uuid not null, table_name text not null, record_id text not null, data jsonb not null, primary key (household_id, table_name, record_id));
alter table public.pawfetti_records enable row level security;
revoke all on table public.pawfetti_records from anon, authenticated;
create table public.sync_records (user_id uuid not null references auth.users (id) on delete cascade, table_name text not null, record_id text not null, data jsonb not null, primary key (user_id, table_name, record_id));
alter table public.sync_records enable row level security;
revoke all on table public.sync_records from anon, authenticated;
create function public.pawfetti_is_member(p_household uuid) returns boolean language sql stable as $$ select false $$;
