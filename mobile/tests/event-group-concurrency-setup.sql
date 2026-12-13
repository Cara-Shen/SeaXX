\set ON_ERROR_STOP on
-- Only used by scripts/test-event-group-concurrency.cjs in its fresh local cluster.
begin;
do $$ begin
  if to_regclass('public.profiles') is not null or exists(select 1 from pg_namespace where nspname = 'auth') then
    raise exception 'Refusing an application database';
  end if;
end $$;
create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema public, auth to authenticated, anon;
create table public.profiles(id uuid primary key, display_name text not null, status text not null default 'active');
create table public.events(id uuid primary key, title text not null, created_by uuid not null references public.profiles(id), status text not null);
create publication supabase_realtime;
insert into public.profiles(id, display_name) values
('e1000000-0000-4000-8000-000000000001', 'Local organizer'),
('e1000000-0000-4000-8000-000000000002', 'Local member');
\ir ../supabase/migrations/202610090003_event_groups.sql
commit;
