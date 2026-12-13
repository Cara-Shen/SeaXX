\set ON_ERROR_STOP on
begin;
do $$ begin
  if to_regclass('public.profiles') is not null or exists(select 1 from pg_namespace where nspname='auth') then raise exception 'Refusing application database'; end if;
end $$;
create role anon; create role authenticated;
create schema auth;
create schema storage;
-- Empty metadata tables solely exercise the activation preservation guard.
create table auth.users(id uuid primary key);
create table auth.identities(id uuid primary key);
create table auth.sessions(id uuid primary key);
create table storage.objects(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table public.profiles(id uuid primary key, status text not null, is_public boolean not null, region text);
create table public.posts(id uuid primary key, author_id uuid references public.profiles, status text not null, published_at timestamptz);
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
create policy visible_profiles on public.profiles for select using(is_public or id=auth.uid());
create policy visible_posts on public.posts for select using(status='published' or author_id=auth.uid());
grant usage on schema public,auth to anon,authenticated;
grant select on public.profiles,public.posts to anon,authenticated;
insert into public.profiles select ('d0000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,case when n=5 then 'suspended' else 'active' end,n<>4,null from generate_series(1,5) n;
insert into public.posts values
('d1000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000002','published',now()),
('d1000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000002','published',now()),
('d1000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000002','draft',now());
\ir ../supabase/migrations/202610080001_social_feed.sql
insert into public.profile_follows(follower_id,following_id) values
('d0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000002'),
('d0000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000002'),
('d0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000003'),
('d0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000004');
insert into public.post_likes(profile_id,post_id) values
('d0000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000001'),
('d0000000-0000-4000-8000-000000000003','d1000000-0000-4000-8000-000000000001'),
('d0000000-0000-4000-8000-000000000003','d1000000-0000-4000-8000-000000000002'),
('d0000000-0000-4000-8000-000000000003','d1000000-0000-4000-8000-000000000003');
create temp table before_rows as select 'profiles' as kind,to_jsonb(p)::text as row from public.profiles p union all select 'posts',to_jsonb(p)::text from public.posts p union all select 'follows',to_jsonb(p)::text from public.profile_follows p union all select 'likes',to_jsonb(p)::text from public.post_likes p;
\ir ../supabase/migrations/202610120003_profile_social_counts.sql
do $$ begin
  if (select count(*) from before_rows)<>(select count(*) from public.profiles)+(select count(*) from public.posts)+(select count(*) from public.profile_follows)+(select count(*) from public.post_likes) then raise exception 'Activation changed row count'; end if;
  if exists((select * from before_rows except select 'profiles',to_jsonb(p)::text from public.profiles p except select 'posts',to_jsonb(p)::text from public.posts p except select 'follows',to_jsonb(p)::text from public.profile_follows p except select 'likes',to_jsonb(p)::text from public.post_likes p)) then raise exception 'Activation changed rows'; end if;
  if public.profile_social_counts('d0000000-0000-4000-8000-000000000002')<>'{"following":1,"followers":2,"received_likes":3}'::jsonb then raise exception 'Counts wrong or counted draft/unique people instead of likes'; end if;
  if has_table_privilege('authenticated','public.profile_follows','INSERT') or has_table_privilege('anon','public.post_likes','SELECT') then raise exception 'Raw permissions widened'; end if;
end $$;
set local role anon;
do $$ begin
  if public.profile_social_counts('d0000000-0000-4000-8000-000000000002')<>'{"following":1,"followers":2,"received_likes":3}'::jsonb then raise exception 'Public totals missing'; end if;
  if public.profile_social_counts('d0000000-0000-4000-8000-000000000004') is not null then raise exception 'Private totals leaked'; end if;
  if public.profile_social_counts('d0000000-0000-4000-8000-000000000005') is not null then raise exception 'Inactive totals leaked'; end if;
  if public.profile_social_counts('d0000000-0000-4000-8000-000000000099') is not null then raise exception 'Nonexistent totals invented'; end if;
  if (select count(*) from public.profile_follows)<>0 then raise exception 'Public follower roster leaked'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','d0000000-0000-4000-8000-000000000004',true);
set local role authenticated;
do $$ begin
  if (public.profile_social_counts(auth.uid())->>'followers')::integer<>1 then raise exception 'Private owner cannot read own totals'; end if;
  if (select count(*) from public.profile_follows)<>0 then raise exception 'Incoming follower rows leaked'; end if;
end $$;
select set_config('request.jwt.claim.sub','d0000000-0000-4000-8000-000000000001',true);
do $$ begin if public.profile_social_counts('d0000000-0000-4000-8000-000000000004') is not null then raise exception 'Peer private totals leaked'; end if; end $$;
select public.set_profile_follow('d0000000-0000-4000-8000-000000000002',false);
select public.set_profile_follow('d0000000-0000-4000-8000-000000000002',false);
select public.set_post_like('d1000000-0000-4000-8000-000000000001',false);
select public.set_post_like('d1000000-0000-4000-8000-000000000001',false);
do $$ begin if public.profile_social_counts('d0000000-0000-4000-8000-000000000002')<>'{"following":1,"followers":1,"received_likes":2}'::jsonb then raise exception 'Reversal did not decrement exact totals'; end if; end $$;
reset role;
update public.posts set status='draft' where id='d1000000-0000-4000-8000-000000000002';
do $$ begin
  if (public.profile_social_counts('d0000000-0000-4000-8000-000000000002')->>'received_likes')::integer<>1 then raise exception 'Unpublished post likes still counted'; end if;
  if (public.profile_social_counts('d0000000-0000-4000-8000-000000000001')->>'received_likes')::integer<>0 then raise exception 'Genuine zero missing'; end if;
end $$;
rollback;
\echo 'Profile social counts: exact totals/reversals/published-only/owner/public/privacy/unchanged rows PASS (rolled back)'
