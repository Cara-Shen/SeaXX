\set ON_ERROR_STOP on
begin;
do $$ begin
  if to_regclass('public.profiles') is not null or exists(select 1 from pg_namespace where nspname='auth') then raise exception 'Refusing application database'; end if;
end $$;
create role anon; create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema public,auth to anon,authenticated;
create table public.profiles(id uuid primary key, status text not null, is_public boolean not null);
create table public.posts(id uuid primary key, author_id uuid references public.profiles, status text not null);
create table public.saved_items(id uuid primary key,profile_id uuid references public.profiles,post_id uuid references public.posts,event_id uuid,unique(profile_id,post_id));
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.saved_items enable row level security;
create policy own_saves on public.saved_items for select to authenticated using(profile_id=auth.uid());
create policy own_new_saves on public.saved_items for insert to authenticated with check(profile_id=auth.uid());
create policy own_remove_saves on public.saved_items for delete to authenticated using(profile_id=auth.uid());
grant select,insert,delete on public.saved_items to authenticated;
create function pg_temp.check_ok(ok boolean,label text) returns void language plpgsql as $$ begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; end $$;
insert into public.profiles select ('d0000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,case when n=5 then 'suspended' else 'active' end,n<>4 from generate_series(1,5)n;
insert into public.posts select ('d1000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
  ('d0000000-0000-4000-8000-'||lpad((case when n=4 then 4 when n=5 then 5 else 2 end)::text,12,'0'))::uuid,
  case when n=3 then 'draft' else 'published' end from generate_series(1,6)n;
insert into public.saved_items(id,profile_id,post_id) values
('d2000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000001'),
('d2000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000003','d1000000-0000-4000-8000-000000000001'),
('d2000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000002'),
('d2000000-0000-4000-8000-000000000004','d0000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000003'),
('d2000000-0000-4000-8000-000000000005','d0000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000004');
insert into public.saved_items(id,profile_id,event_id) values('d2000000-0000-4000-8000-000000000006','d0000000-0000-4000-8000-000000000001','d3000000-0000-4000-8000-000000000001');
create temp table preserved as select md5(string_agg(row_to_json(s)::text,',' order by id)) as fingerprint from public.saved_items s;
create temp table policies_before as select * from pg_policies;
\ir ../supabase/migrations/202610140001_post_save_counts.sql
select pg_temp.check_ok((select fingerprint from preserved)=(select md5(string_agg(row_to_json(s)::text,',' order by id)) from public.saved_items s),'migration preserves existing saves');
select pg_temp.check_ok(not exists((select * from policies_before except select * from pg_policies) union all (select * from pg_policies except select * from policies_before)),'policies unchanged');
select pg_temp.check_ok(not has_table_privilege('anon','public.saved_items','SELECT') and not has_table_privilege('authenticated','public.saved_items','UPDATE'),'no new raw privileges');
select pg_temp.check_ok(not exists(select 1 from pg_proc p cross join lateral aclexplode(p.proacl) a where p.oid in ('public.post_save_counts(uuid[])'::regprocedure,'public.profile_received_saves(uuid)'::regprocedure) and a.grantee=0 and a.privilege_type='EXECUTE'),'no PUBLIC execution');
set local role anon;
select pg_temp.check_ok((select save_count from public.post_save_counts(array['d1000000-0000-4000-8000-000000000001'::uuid]))=2,'public exact count without saver roster');
select pg_temp.check_ok((select count(*) from public.post_save_counts(array['d1000000-0000-4000-8000-000000000001'::uuid,'d1000000-0000-4000-8000-000000000001'::uuid]))=1,'duplicate request does not double count');
select pg_temp.check_ok((select save_count from public.post_save_counts(array['d1000000-0000-4000-8000-000000000006'::uuid]))=0,'real zero confirmed');
select pg_temp.check_ok((select count(*) from public.post_save_counts(array['d1000000-0000-4000-8000-000000000003'::uuid,'d1000000-0000-4000-8000-000000000004'::uuid,'d1000000-0000-4000-8000-000000000005'::uuid,'d1000000-0000-4000-8000-000000000099'::uuid]))=0,'draft/private/inactive/missing posts omitted');
select pg_temp.check_ok(public.profile_received_saves('d0000000-0000-4000-8000-000000000002')='{"received_saves":3}'::jsonb,'sum saves across published authored posts, not own saves or event saves');
select pg_temp.check_ok(public.profile_received_saves('d0000000-0000-4000-8000-000000000001')='{"received_saves":0}'::jsonb,'personal saved collection is not received saves');
select pg_temp.check_ok(public.profile_received_saves('d0000000-0000-4000-8000-000000000004') is null and public.profile_received_saves('d0000000-0000-4000-8000-000000000005') is null,'private/inactive targets hidden');
reset role;
select set_config('request.jwt.claim.sub','d0000000-0000-4000-8000-000000000004',true);
set local role authenticated;
select pg_temp.check_ok(public.profile_received_saves(auth.uid())='{"received_saves":1}'::jsonb,'private owner can read own received aggregate');
select pg_temp.check_ok((select count(*) from public.saved_items)=0,'incoming save rows remain private even for recipient');
select set_config('request.jwt.claim.sub','d0000000-0000-4000-8000-000000000001',true);
select pg_temp.check_ok((select count(*) from public.saved_items)=5,'actor sees only own saves');
delete from public.saved_items where post_id='d1000000-0000-4000-8000-000000000001';
delete from public.saved_items where post_id='d1000000-0000-4000-8000-000000000001';
select pg_temp.check_ok((select save_count from public.post_save_counts(array['d1000000-0000-4000-8000-000000000001'::uuid]))=1,'unsave decrements once');
select pg_temp.check_ok(public.profile_received_saves('d0000000-0000-4000-8000-000000000002')='{"received_saves":2}'::jsonb,'author total decrements after unsave');
reset role;
update public.posts set status='draft' where id='d1000000-0000-4000-8000-000000000002';
select pg_temp.check_ok(public.profile_received_saves('d0000000-0000-4000-8000-000000000002')='{"received_saves":1}'::jsonb,'unpublished post excluded without deleting private save');
rollback;
\echo 'Save aggregates: exact counts/reversals/visibility/owner/permissions/data-preservation PASS (rolled back)'
