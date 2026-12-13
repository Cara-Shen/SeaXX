\set ON_ERROR_STOP on
-- Only the runner's fresh, local Unix-socket cluster. No hosted credentials.
begin;
do $$ begin
  if to_regclass('public.profiles') is not null or exists(select 1 from pg_namespace where nspname='auth') then raise exception 'Refusing existing application database'; end if;
end $$;
create role anon; create role authenticated;
create schema auth;
create schema storage;
create table auth.identities(id uuid);
create table auth.sessions(id uuid);
create table storage.objects(id uuid);
create table storage.buckets(id text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table auth.users(id uuid primary key, raw_user_meta_data jsonb default '{}'::jsonb, raw_app_meta_data jsonb default '{}'::jsonb);
create table public.profiles(id uuid primary key references auth.users, display_name text not null check(char_length(display_name) between 1 and 80), created_at timestamptz not null default now(), updated_at timestamptz not null default now(), is_public boolean not null default true);
create table public.search_documents(id uuid primary key, title text, refreshed_at timestamptz default clock_timestamp());
create function public.set_updated_at() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=clock_timestamp(); return new; end $$;
create function public.sync_profile_search_document() returns trigger language plpgsql security definer set search_path='' as $$ begin
  insert into public.search_documents(id,title) values(new.id,new.display_name)
    on conflict(id) do update set title=excluded.title,refreshed_at=clock_timestamp(); return new; end $$;
create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger profiles_sync_search after insert or update on public.profiles for each row execute function public.sync_profile_search_document();
alter table public.profiles enable row level security;
create policy visible_profiles on public.profiles for select using(is_public or id=auth.uid());
create policy own_profile on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
grant usage on schema public,auth to anon,authenticated;
grant select on public.profiles to anon,authenticated;
grant update(display_name) on public.profiles to authenticated;
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$ begin
  insert into public.profiles(id,display_name) values(new.id,coalesce(nullif(btrim(new.raw_user_meta_data->>'display_name'),''),'xx')); return new;
end; $$;
revoke all on function public.handle_new_user() from public,anon,authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
insert into auth.users(id,raw_user_meta_data) values
('11111111-1111-4111-8111-111111111111','{"display_name":"原有自选名称"}'),
('22222222-2222-4222-8222-222222222222','{"display_name":"momo"}');
update public.profiles set is_public=false where id='22222222-2222-4222-8222-222222222222';
insert into auth.users(id,raw_user_meta_data,raw_app_meta_data)
select ('ec120000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
  jsonb_build_object('display_name','xx_'||lpad(n::text,7,'0')),
  '{"seaxx_seed":{"batch_id":"seaxx-cold-start-20261012-v1","source_sha256":"161495628f2d4014dc7b90fd56ce72eb1fc2f9137b3e3789d2153375aa516d87"}}'::jsonb
from generate_series(1,8) n;
create temp table old_profiles as select * from public.profiles;
create temp table old_auth as select * from auth.users;
create temp table old_search as select * from public.search_documents;
\ir ../supabase/migrations/202610120002_account_numbers.sql
do $$ begin
  if exists(select 1 from old_profiles o join public.profiles p using(id) where to_jsonb(o)<>(to_jsonb(p)-'account_number')) then raise exception 'Existing names/data/timestamps changed'; end if;
  if exists((select * from old_search except select * from public.search_documents) union all (select * from public.search_documents except select * from old_search)) then raise exception 'Search changed in backfill'; end if;
  if (select count(*) from pg_trigger where tgrelid='public.profiles'::regclass and tgname in('profiles_set_updated_at','profiles_sync_search') and tgenabled='O')<>2 then raise exception 'Profile triggers not restored'; end if;
  if exists((select * from old_auth except select * from auth.users) union all (select * from auth.users except select * from old_auth)) then raise exception 'Auth metadata changed'; end if;
  if (select count(distinct account_number) from public.profiles)<>10 or exists(select 1 from public.profiles where account_number is null or length(account_number)<>7) then raise exception 'Backfill not unique/seven-digit'; end if;
  if exists(select 1 from public.profiles where id::text like 'ec120000-%' and display_name<>'xx_'||account_number) then raise exception 'Seed numbers differ from names'; end if;
  if has_function_privilege('anon','public.handle_new_user()','EXECUTE') or has_function_privilege('authenticated','public.assign_profile_account_number()','EXECUTE') then raise exception 'Restricted functions callable'; end if;
end $$;
insert into auth.users(id,raw_user_meta_data) values
('33333333-3333-4333-8333-333333333333','{"display_name":"   ","account_number":"0000001"}'),
('44444444-4444-4444-8444-444444444444','{"display_name":" 自己的名称 "}');
do $$ begin
  if not exists(select 1 from public.profiles where id='33333333-3333-4333-8333-333333333333' and display_name='xx_'||account_number and account_number<>'0000001') then raise exception 'Blank signup/injected number failed'; end if;
  if not exists(select 1 from public.profiles where id='44444444-4444-4444-8444-444444444444' and display_name='自己的名称') then raise exception 'Custom name changed'; end if;
  begin update public.profiles set account_number='7654321'; raise exception 'Number mutation accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
do $$ begin
  if not public.account_numbers_enabled() then raise exception 'Capability unavailable'; end if;
  if (select count(*) from public.profiles where id='22222222-2222-4222-8222-222222222222')<>0 then raise exception 'Private number leaked to peer'; end if;
  begin update public.profiles set account_number='7654321' where id=auth.uid(); raise exception 'Client changes number'; exception when insufficient_privilege then null; end;
  begin perform nextval('public.profile_account_number_seq'); raise exception 'Client allocates number'; exception when insufficient_privilege then null; end;
end $$;
update public.profiles set display_name='名称已单独修改' where id=auth.uid();
reset role;
do $$ begin
  if not exists(select 1 from public.profiles where id='11111111-1111-4111-8111-111111111111' and display_name='名称已单独修改' and account_number='0000009') then raise exception 'Name update changed number/UUID'; end if;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
set local role authenticated;
do $$ begin if not exists(select 1 from public.profiles where id=auth.uid() and account_number='0000010') then raise exception 'Owner cannot see private number'; end if; end $$;
reset role;
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$ begin
  if not public.account_numbers_enabled() then raise exception 'Anonymous registration capability unavailable'; end if;
  if exists(select 1 from public.profiles where id='22222222-2222-4222-8222-222222222222') then raise exception 'Anonymous private profile leak'; end if;
  if not exists(select 1 from public.profiles where account_number='0000001') then raise exception 'Public account number absent'; end if;
end $$;
reset role;
commit;
\echo 'Account numbers: migration/backfill/identity separation/RLS/grants PASS (local-only)'
