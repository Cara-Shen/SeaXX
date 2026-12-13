\set ON_ERROR_STOP on
-- Fresh local Unix-socket cluster only. Full fixture rolls back.
begin;
do $$ begin if to_regclass('public.profiles') is not null or exists(select 1 from pg_namespace where nspname in('auth','storage')) then raise exception 'Refusing application database'; end if; end $$;
create role anon; create role authenticated;
create schema auth; create schema storage;
create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}',raw_app_meta_data jsonb default '{}');
create table auth.identities(id uuid); create table auth.sessions(id uuid);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
create table public.profiles(id uuid primary key references auth.users,display_name text not null check(char_length(display_name) between 1 and 80),status text not null default 'active',is_public boolean not null default true,avatar_path text,created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table public.search_documents(id uuid primary key,title text,refreshed_at timestamptz default clock_timestamp());
create function public.set_updated_at() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=clock_timestamp(); return new; end $$;
create function public.sync_profile_search_document() returns trigger language plpgsql security definer set search_path='' as $$ begin insert into public.search_documents(id,title) values(new.id,new.display_name) on conflict(id) do update set title=excluded.title,refreshed_at=clock_timestamp(); return new; end $$;
create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger profiles_sync_search after insert or update on public.profiles for each row execute function public.sync_profile_search_document();
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$ begin insert into public.profiles(id,display_name) values(new.id,coalesce(nullif(btrim(new.raw_user_meta_data->>'display_name'),''),'old-name')); return new; end $$;
revoke all on function public.handle_new_user() from public,anon,authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
alter table public.profiles enable row level security;
create policy visible_profile on public.profiles for select using((is_public and status='active') or id=auth.uid());
create policy own_profile on public.profiles for update to authenticated using(id=auth.uid() and status='active') with check(id=auth.uid() and status='active');
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id bigint generated always as identity primary key,bucket_id text references storage.buckets(id),name text unique);
alter table storage.objects enable row level security;
grant usage on schema public,auth,storage to anon,authenticated;
grant select on public.profiles,storage.objects to anon,authenticated;
grant update(avatar_path,display_name) on public.profiles to authenticated;
grant insert,update,delete on storage.objects to authenticated;
grant usage,select on sequence storage.objects_id_seq to authenticated;
insert into auth.users(id,raw_user_meta_data) values('d0000000-0000-4000-8000-000000000001','{"display_name":"original"}'),('d0000000-0000-4000-8000-000000000002','{}'),('d0000000-0000-4000-8000-000000000003','{}');
\ir ../supabase/migrations/202610090001_profile_avatars.sql
\ir ../supabase/migrations/202610120002_account_numbers.sql
insert into storage.objects(bucket_id,name) values('profile-avatars','d0000000-0000-4000-8000-000000000001/current123.jpg'),('profile-avatars','d0000000-0000-4000-8000-000000000001/draft12345.png');
update public.profiles set avatar_path='d0000000-0000-4000-8000-000000000001/current123.jpg' where id='d0000000-0000-4000-8000-000000000001';
update public.profiles set status='suspended' where id='d0000000-0000-4000-8000-000000000003';
create temp table original_profile_rows as select to_jsonb(p) row from public.profiles p;
-- ACTIVATION_GUARD_INSERT
do $$ begin
 if exists((select row from original_profile_rows except select to_jsonb(p) from public.profiles p) union all (select to_jsonb(p) from public.profiles p except select row from original_profile_rows)) then raise exception 'Existing profiles changed'; end if;
end $$;
-- Legacy/null and uploaded paths have not been backfilled. Server assigns only
-- new accounts, accepts only six preset metadata values, keeps seven-digit IDs.
insert into auth.users(id,raw_user_meta_data) values
('d0000000-0000-4000-8000-000000000004','{"avatar_preset":"ray-v1"}'),
('d0000000-0000-4000-8000-000000000005','{"avatar_preset":"https://evil.invalid/photo.png","avatar_setup_requested":true,"account_number":"0000001"}'),
('d0000000-0000-4000-8000-000000000006','{"avatar_setup_requested":true}'),
('d0000000-0000-4000-8000-000000000007','{}');
do $$ begin
 if (select avatar_path from public.profiles where id='d0000000-0000-4000-8000-000000000004')<>'preset/ray-v1' then raise exception 'Selected preset lost'; end if;
 if (select avatar_path from public.profiles where id='d0000000-0000-4000-8000-000000000007') is not null then raise exception 'Legacy signup avatar changed'; end if;
 if exists(select 1 from public.profiles where id in('d0000000-0000-4000-8000-000000000005','d0000000-0000-4000-8000-000000000006') and avatar_path<>all(array['preset/whale-v1','preset/ray-v1','preset/jelly-v1','preset/shell-v1','preset/turtle-v1','preset/nautilus-v1'])) then raise exception 'Invalid random fallback'; end if;
 if exists(select 1 from public.profiles where account_number !~ '^[0-9]{7}$' or display_name='') then raise exception 'Number/name semantics changed'; end if;
 if has_function_privilege('anon','public.assign_profile_avatar_preset()','EXECUTE') or has_function_privilege('authenticated','public.assign_profile_avatar_preset()','EXECUTE') then raise exception 'Trigger helper callable'; end if;
end $$;
set local role anon;
do $$ begin if not public.profile_avatar_presets_enabled() then raise exception 'Pre-auth capability unavailable'; end if; end $$;
reset role;
select set_config('request.jwt.claim.sub','d0000000-0000-4000-8000-000000000001',true);
set local role authenticated;
update public.profiles set avatar_path='preset/turtle-v1' where id=auth.uid();
do $$ declare n int; begin
 if (select avatar_path from public.profiles where id=auth.uid())<>'preset/turtle-v1' then raise exception 'Preset save failed'; end if;
 if (select count(*) from storage.objects)<>2 then raise exception 'Preset changed owner candidates'; end if;
 begin update public.profiles set avatar_path='preset/../../private' where id=auth.uid(); raise exception 'Traversal accepted'; exception when invalid_parameter_value then null; end;
 begin update public.profiles set avatar_path='preset/new-v1' where id=auth.uid(); raise exception 'Unknown preset accepted'; exception when invalid_parameter_value then null; end;
 begin update public.profiles set avatar_path='https://evil.invalid/photo.png' where id=auth.uid(); raise exception 'URL accepted'; exception when invalid_parameter_value then null; end;
 begin update public.profiles set avatar_path='d0000000-0000-4000-8000-000000000002/current123.jpg' where id=auth.uid(); raise exception 'Foreign photo accepted'; exception when invalid_parameter_value then null; end;
 begin update public.profiles set avatar_path='d0000000-0000-4000-8000-000000000001/missing123.jpg' where id=auth.uid(); raise exception 'Missing photo accepted'; exception when invalid_parameter_value then null; end;
 update public.profiles set avatar_path='preset/jelly-v1' where id='d0000000-0000-4000-8000-000000000002';get diagnostics n=row_count;if n<>0 then raise exception 'Other account edited'; end if;
 delete from storage.objects;get diagnostics n=row_count;if n<>0 then raise exception 'Candidate delete allowed'; end if;
end $$;
update public.profiles set avatar_path='d0000000-0000-4000-8000-000000000001/current123.jpg' where id=auth.uid();
update public.profiles set avatar_path=null where id=auth.uid();
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin if exists(select 1 from storage.objects) then raise exception 'Old photo/candidate public after preset/null'; end if; end $$;
reset role;
select set_config('request.jwt.claim.sub','d0000000-0000-4000-8000-000000000003',true);
set local role authenticated;
do $$ declare n int; begin update public.profiles set avatar_path='preset/whale-v1' where id=auth.uid();get diagnostics n=row_count;if n<>0 then raise exception 'Inactive actor changed avatar'; end if; end $$;
reset role;
-- A second exact activation must fail before any statements/data changes.
-- ACTIVATION_REPLAY_INSERT
select 'avatar preset SQL: preservation, activation guard/replay, signup, IDs, owner/visibility/photo rules pass';
rollback;
