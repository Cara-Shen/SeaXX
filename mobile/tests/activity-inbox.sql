\set ON_ERROR_STOP on
begin;
do $$ begin if to_regclass('public.comments') is not null or exists(select 1 from pg_namespace where nspname='auth') then raise exception 'Refusing application database'; end if; end $$;
create role anon; create role authenticated;
create schema auth; create schema storage;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table auth.users(id uuid); create table auth.identities(id uuid); create table auth.sessions(id uuid);
create table storage.objects(id uuid); create table storage.buckets(id text);
create table public.profiles(id uuid primary key,status text,is_public boolean,display_name text);
create table public.posts(id uuid primary key,author_id uuid references public.profiles,status text,title text default '原帖');
create table public.comments(id uuid primary key,post_id uuid references public.posts,author_id uuid references public.profiles,parent_id uuid references public.comments,body text,status text default 'published',created_at timestamptz default now());
alter table public.comments enable row level security;
create policy "visible comments" on public.comments for select using(status='published');
grant usage on schema public,auth to anon,authenticated;
grant select on public.comments to anon,authenticated;
create table public.post_likes(profile_id uuid,post_id uuid,created_at timestamptz default now());
create table public.saved_items(id uuid,profile_id uuid,post_id uuid,created_at timestamptz default now());
create table public.profile_follows(follower_id uuid,following_id uuid,created_at timestamptz default now());
alter table public.post_likes enable row level security;
alter table public.saved_items enable row level security;
alter table public.profile_follows enable row level security;
grant select on public.post_likes,public.saved_items,public.profile_follows to authenticated;
create policy own_likes on public.post_likes for select to authenticated using(profile_id=auth.uid());
create policy own_saves on public.saved_items for select to authenticated using(profile_id=auth.uid());
create policy own_follows on public.profile_follows for select to authenticated using(follower_id=auth.uid());
insert into public.profiles values
('11111111-1111-4111-8111-111111111111','active',true,'甲'),
('22222222-2222-4222-8222-222222222222','active',true,'乙'),
('33333333-3333-4333-8333-333333333333','active',false,'私密名字'),
('44444444-4444-4444-8444-444444444444','suspended',true,'停用');
insert into public.posts(id,author_id,status) values
('51111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','published'),
('52222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-222222222222','draft'),
('53333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','published');
insert into public.comments(id,post_id,author_id,body) values
('61111111-1111-4111-8111-111111111111','51111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111','甲评论'),
('62222222-2222-4222-8222-222222222222','51111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333','私密作者公开评论'),
('63333333-3333-4333-8333-333333333333','52222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','草稿评论'),
('64444444-4444-4444-8444-444444444444','53333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222','乙的评论');
\ir ../supabase/migrations/202610130001_comment_discussion.sql
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
insert into public.comments(id,post_id,author_id,parent_id,reply_to_id,body) values
('65555555-5555-4555-8555-555555555555','51111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','61111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111','回复甲');
insert into public.post_likes(profile_id,post_id) values
('11111111-1111-4111-8111-111111111111','51111111-1111-4111-8111-111111111111'),
('33333333-3333-4333-8333-333333333333','51111111-1111-4111-8111-111111111111'),
('22222222-2222-4222-8222-222222222222','51111111-1111-4111-8111-111111111111'),
('44444444-4444-4444-8444-444444444444','51111111-1111-4111-8111-111111111111');
insert into public.saved_items(profile_id,post_id) values ('33333333-3333-4333-8333-333333333333','51111111-1111-4111-8111-111111111111');
insert into public.profile_follows(follower_id,following_id) values
('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'),
('33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222');
insert into public.comment_likes(profile_id,comment_id) values ('22222222-2222-4222-8222-222222222222','61111111-1111-4111-8111-111111111111');
-- Execute the exact activation guard, with fixture roles/data, never hosted.
\ir ../supabase/migrations/202610150002_activity_inbox.sql
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
set local role authenticated;
do $$ declare data jsonb; begin
 select jsonb_agg(to_jsonb(r)) into data from public.activity_inbox('appreciation') r;
 if jsonb_array_length(data)<>2 or not exists(select 1 from jsonb_array_elements(data) x where x->>'kind'='post_like' and x->>'quantity'='2') then raise exception 'Own post grouping/self/inactive exclusion'; end if;
 if exists(select 1 from jsonb_array_elements(data) x where x->>'actor_name' is not null or x ? 'profile_id') or data::text like '%33333333-3333%' then raise exception 'Private saver identity leaked'; end if;
 if (select quantity from public.activity_inbox('followers'))<>2 then raise exception 'Anonymous followers wrong'; end if;
 if (select count(*) from public.activity_inbox('discussion'))<>2 then raise exception 'Post comments should exclude self/draft'; end if;
 if exists(select 1 from public.activity_inbox('discussion') where actor_name='私密名字') then raise exception 'Private profile name leaked'; end if;
 if (select count(*) from public.saved_items)<>0 or (select count(*) from public.profile_follows)<>0 then raise exception 'Raw incoming data leaked'; end if;
 begin perform public.activity_inbox_rows(); raise exception 'Helper accessible'; exception when insufficient_privilege then null; end;
 begin perform public.activity_inbox('unknown'); raise exception 'Invalid category accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.activity_inbox('discussion',now(),null); raise exception 'Partial cursor accepted'; exception when invalid_parameter_value then null; end;
 if not(public.activity_inbox_summary() ? 'appreciation') then raise exception 'Summary missing'; end if;
end $$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$ begin
 if (select count(*) from public.activity_inbox('discussion'))<>2 then raise exception 'Addressed replies or own post comment missing'; end if;
 if (select count(*) from public.activity_inbox('appreciation'))<>1 or (select kind from public.activity_inbox('appreciation'))<>'comment_like' then raise exception 'Comment author likes wrong'; end if;
 if exists(select 1 from public.activity_inbox('followers')) then raise exception 'Other owner followers leaked'; end if;
end $$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$ begin begin perform public.activity_inbox('appreciation'); raise exception 'Inactive access'; exception when insufficient_privilege then null; end; end $$;
reset role;
set local role anon;
do $$ begin begin perform public.activity_inbox_summary(); raise exception 'Anonymous access'; exception when insufficient_privilege then null; end; end $$;
reset role;
-- Pagination has deterministic ties and never mutates existing comments.
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
insert into public.comments(id,post_id,author_id,body,created_at)
select ('70000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'51111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111','分页评论','2026-10-15T10:00:00Z' from generate_series(1,35) n;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
set local role authenticated;
do $$ declare last_at timestamptz; last_key text; begin
 if (select count(*) from public.activity_inbox('discussion'))<>30 then raise exception 'Unbounded page'; end if;
 select occurred_at,item_key into last_at,last_key from public.activity_inbox('discussion') offset 29 limit 1;
 if (select count(*) from public.activity_inbox('discussion',last_at,last_key))<>7 then raise exception 'Tied cursor dropped or duplicated'; end if;
end $$;
reset role;
update public.comments set status='archived' where id='61111111-1111-4111-8111-111111111111';
update public.posts set status='draft' where id='51111111-1111-4111-8111-111111111111';
set local role authenticated;
do $$ begin if exists(select 1 from public.activity_inbox('discussion')) or exists(select 1 from public.activity_inbox('appreciation')) then raise exception 'Hidden content retained'; end if; end $$;
rollback;
\echo 'Activity inbox: owner isolation / anonymous grouping / private names / hidden content / grants / bounded paging / preservation PASS (rolled back)'
