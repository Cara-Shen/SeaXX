\set ON_ERROR_STOP on
-- Isolated empty cluster only; all schemas, rows, roles and migration roll back.
begin;
do $$ begin
  if to_regclass('public.profiles') is not null or exists(select 1 from pg_namespace where nspname in ('auth', 'storage')) then
    raise exception 'Refusing existing application database';
  end if;
end $$;
create role anon;
create role authenticated;
create schema auth;
create schema storage;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1)-1] $$;
create table public.profiles(id uuid primary key, status text not null default 'active', is_public boolean not null default true, avatar_path text, display_name text);
alter table public.profiles enable row level security;
create policy visible_profiles on public.profiles for select using ((is_public and status = 'active') or id = auth.uid());
create policy own_profile on public.profiles for update to authenticated using (id = auth.uid() and status = 'active') with check(id = auth.uid());
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id bigint generated always as identity primary key, bucket_id text references storage.buckets(id), name text unique);
alter table storage.objects enable row level security;
grant usage on schema public, auth, storage to anon, authenticated;
grant select on public.profiles, storage.objects to anon, authenticated;
grant update (avatar_path, display_name) on public.profiles to authenticated;
grant insert, update, delete on storage.objects to authenticated;
grant usage, select on sequence storage.objects_id_seq to authenticated;
insert into public.profiles(id, is_public, status) values
('d0000000-0000-4000-8000-000000000001', true, 'active'),
('d0000000-0000-4000-8000-000000000002', true, 'active'),
('d0000000-0000-4000-8000-000000000003', true, 'suspended'),
('d0000000-0000-4000-8000-000000000004', false, 'active');
\ir ../supabase/migrations/202610090001_profile_avatars.sql
do $$ begin
  if (select public from storage.buckets where id = 'profile-avatars') then raise exception 'Avatar bucket is public'; end if;
  if has_function_privilege('anon', 'public.profile_avatars_enabled()', 'EXECUTE') or has_function_privilege('authenticated', 'public.validate_profile_avatar()', 'EXECUTE') then raise exception 'Unexpected function grant'; end if;
end $$;
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000001', true);
set local role authenticated;
do $$ begin if not public.profile_avatars_enabled() then raise exception 'Capability unavailable'; end if; end $$;
insert into storage.objects(bucket_id, name) values
('profile-avatars', 'd0000000-0000-4000-8000-000000000001/current123.jpg'),
('profile-avatars', 'd0000000-0000-4000-8000-000000000001/draft12345.png');
do $$ begin
  if (select count(*) from storage.objects) <> 2 then raise exception 'Owner candidate preview failed'; end if;
  begin insert into storage.objects(bucket_id, name) values ('profile-avatars', 'd0000000-0000-4000-8000-000000000002/foreign123.jpg'); raise exception 'Foreign upload allowed'; exception when insufficient_privilege then null; end;
  begin insert into storage.objects(bucket_id, name) values ('profile-avatars', 'd0000000-0000-4000-8000-000000000001/../bad.svg'); raise exception 'Traversal/SVG upload allowed'; exception when insufficient_privilege then null; end;
  begin update public.profiles set avatar_path = 'd0000000-0000-4000-8000-000000000001/missing123.jpg' where id = auth.uid(); raise exception 'Missing object accepted'; exception when invalid_parameter_value then null; end;
end $$;
update public.profiles set avatar_path = 'd0000000-0000-4000-8000-000000000001/current123.jpg' where id = auth.uid();
update public.profiles set display_name = 'ordinary profile save' where id = auth.uid();
do $$ declare n int; begin
  update storage.objects set name = 'overwritten.jpg' where name like '%current123.jpg'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'Client overwrite allowed'; end if;
  delete from storage.objects; get diagnostics n = row_count;
  if n <> 0 then raise exception 'Client delete allowed'; end if;
  update public.profiles set avatar_path = null where id = 'd0000000-0000-4000-8000-000000000002'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'Other profile editable'; end if;
end $$;
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000002', true);
do $$ begin
  if (select count(*) from storage.objects) <> 1 then raise exception 'Other viewer sees candidate'; end if;
  begin update public.profiles set avatar_path = 'd0000000-0000-4000-8000-000000000001/current123.jpg' where id = auth.uid(); raise exception 'Foreign avatar attach allowed'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000004', true);
insert into storage.objects(bucket_id, name) values ('profile-avatars', 'd0000000-0000-4000-8000-000000000004/private123.jpg');
update public.profiles set avatar_path = 'd0000000-0000-4000-8000-000000000004/private123.jpg' where id = auth.uid();
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000003', true);
do $$ begin
  begin insert into storage.objects(bucket_id, name) values ('profile-avatars', 'd0000000-0000-4000-8000-000000000003/inactive123.jpg'); raise exception 'Inactive upload allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  if (select count(*) from storage.objects) <> 1 or not exists(select 1 from storage.objects where name like '%current123.jpg') then raise exception 'Anonymous candidate/private leak'; end if;
  begin insert into storage.objects(bucket_id, name) values ('profile-avatars', 'd0000000-0000-4000-8000-000000000001/anonymous.jpg'); raise exception 'Anonymous upload allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000001', true);
set local role authenticated;
update public.profiles set avatar_path = null where id = auth.uid();
reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$ begin if exists(select 1 from storage.objects) then raise exception 'Replaced/default avatar still publicly readable'; end if; end $$;
reset role;
do $$ begin if (select count(*) from storage.objects) <> 3 then raise exception 'Restoring default deleted stored images'; end if; end $$;
rollback;
