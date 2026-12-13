\set ON_ERROR_STOP on
-- EMPTY LOCAL SCRATCH ONLY. No hosted access. Entire fixture rolls back.
begin;
do $$ begin if to_regclass('public.profiles') is not null or exists(select 1 from pg_namespace where nspname='auth') then raise exception 'Refusing application database'; end if; end $$;
create role anon; create role authenticated;
create schema auth; create schema storage;
create table auth.users(id uuid); create table auth.identities(id uuid); create table auth.sessions(id uuid);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function storage.foldername(text) returns text[] language sql immutable as $$ select (string_to_array($1,'/'))[1:array_length(string_to_array($1,'/'),1)-1] $$;
grant usage on schema public,auth,storage to anon,authenticated;
create table public.profiles(id uuid primary key, display_name text not null, role_title text, is_public boolean not null default true, status text not null default 'active');
grant select on public.profiles to authenticated;
create table public.profile_follows(follower_id uuid, following_id uuid, primary key(follower_id,following_id));
alter table public.profile_follows enable row level security;
create policy own_edges on public.profile_follows for select to authenticated using(follower_id=auth.uid());
grant select on public.profile_follows to authenticated;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,primary key(bucket_id,name));
alter table storage.objects enable row level security;
grant select,insert on storage.objects to authenticated;
create publication supabase_realtime;
insert into public.profiles(id,display_name) values
('e1000000-0000-4000-8000-000000000001','A'),('e1000000-0000-4000-8000-000000000002','B'),('e1000000-0000-4000-8000-000000000003','outsider');
\ir ../supabase/migrations/202610070002_direct_messaging.sql
create temp table original_send as select pg_get_functiondef('public.dm_send(uuid,uuid,text)'::regprocedure) body;
\ir ../supabase/migrations/202610150001_direct_chat_media.sql
do $$ begin
  if (select body from original_send) <> pg_get_functiondef('public.dm_send(uuid,uuid,text)'::regprocedure) then raise exception 'Existing send changed'; end if;
  if exists(select 1 from public.dm_messages) or exists(select 1 from storage.objects) then raise exception 'Migration created content'; end if;
  if has_function_privilege('anon','public.dm_media_enabled()','EXECUTE') or has_function_privilege('anon','public.dm_relationship(uuid)','EXECUTE') or has_function_privilege('authenticated','public.validate_direct_image_message()','EXECUTE') then raise exception 'Unexpected execution grant'; end if;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ begin
  if not public.dm_media_enabled() then raise exception 'Missing capability'; end if;
  if public.dm_relationship('e1000000-0000-4000-8000-000000000002') <> '{"following":false,"followed_by":false}'::jsonb then raise exception 'Fake relationship'; end if;
  insert into storage.objects(bucket_id,name) values('direct-message-images','e1000000-0000-4000-8000-000000000001/e2000000-0000-4000-8000-000000000001.jpg');
  insert into storage.objects(bucket_id,name) values('direct-message-images','e1000000-0000-4000-8000-000000000001/e2000000-0000-4000-8000-000000000002.png');
  begin insert into storage.objects(bucket_id,name) values('direct-message-images','e1000000-0000-4000-8000-000000000002/e2000000-0000-4000-8000-000000000001.jpg'); raise exception 'Foreign upload allowed'; exception when insufficient_privilege then null; end;
  begin perform public.dm_send('e1000000-0000-4000-8000-000000000002',gen_random_uuid(),'seaxx://dm-image/e1000000-0000-4000-8000-000000000001/e2000000-0000-4000-8000-000000000099.jpg'); raise exception 'Missing file sent'; exception when invalid_parameter_value then null; end;
  perform public.dm_send('e1000000-0000-4000-8000-000000000002','e3000000-0000-4000-8000-000000000001','seaxx://dm-image/e1000000-0000-4000-8000-000000000001/e2000000-0000-4000-8000-000000000001.jpg');
  perform public.dm_send('e1000000-0000-4000-8000-000000000002','e3000000-0000-4000-8000-000000000001','seaxx://dm-image/e1000000-0000-4000-8000-000000000001/e2000000-0000-4000-8000-000000000001.jpg');
  if (select count(*) from public.dm_messages) <> 1 then raise exception 'Duplicate image send'; end if;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000002',true);
do $$ begin
  if (select count(*) from storage.objects)<>1 then raise exception 'Member cannot read sent file or sees candidate'; end if;
  begin perform public.dm_send('e1000000-0000-4000-8000-000000000003',gen_random_uuid(),'seaxx://dm-image/e1000000-0000-4000-8000-000000000001/e2000000-0000-4000-8000-000000000001.jpg'); raise exception 'Foreign image forwarded'; exception when invalid_parameter_value then null; end;
  perform public.dm_set_block('e1000000-0000-4000-8000-000000000001',true);
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
do $$ begin
  begin perform public.dm_send('e1000000-0000-4000-8000-000000000002',gen_random_uuid(),'seaxx://dm-image/e1000000-0000-4000-8000-000000000001/e2000000-0000-4000-8000-000000000002.png'); raise exception 'Block bypass'; exception when insufficient_privilege then null; end;
  perform public.dm_send('e1000000-0000-4000-8000-000000000002','e3000000-0000-4000-8000-000000000001','seaxx://dm-image/e1000000-0000-4000-8000-000000000001/e2000000-0000-4000-8000-000000000001.jpg');
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000003',true);
do $$ begin if exists(select 1 from storage.objects) then raise exception 'Outsider sees image'; end if; end $$;
reset role;
insert into public.profile_follows values('e1000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000002'),('e1000000-0000-4000-8000-000000000002','e1000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ begin
  if public.dm_relationship('e1000000-0000-4000-8000-000000000002') <> '{"following":true,"followed_by":true}'::jsonb then raise exception 'Mutual read wrong'; end if;
  if (select count(*) from public.profile_follows)<>1 then raise exception 'Raw incoming edges widened'; end if;
end $$;
reset role;
update public.profiles set is_public=false where id='e1000000-0000-4000-8000-000000000002';
set local role authenticated;
do $$ begin begin perform public.dm_relationship('e1000000-0000-4000-8000-000000000002'); raise exception 'Private relation leaked'; exception when insufficient_privilege then null; end; end $$;
reset role;
update public.profiles set status='inactive' where id='e1000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin if public.dm_media_enabled() or exists(select 1 from storage.objects) then raise exception 'Inactive reads'; end if; end $$;
reset role;
set local role anon;
do $$ begin begin perform count(*) from storage.objects; raise exception 'Anonymous storage read'; exception when insufficient_privilege then null; end; end $$;
reset role;
rollback;
\echo 'Direct media: immutable upload/member-only read/candidates/outsider/foreign send/block/exact retry/private relationship/inactive/anon PASS (rolled back)'
