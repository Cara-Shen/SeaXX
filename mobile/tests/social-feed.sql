\set ON_ERROR_STOP on
-- Empty isolated local cluster only. All objects/data/roles roll back.
begin;
do $$ begin
  if to_regclass('public.posts') is not null or exists(select 1 from pg_namespace where nspname = 'auth') then
    raise exception 'Refusing existing application database';
  end if;
end $$;
create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table public.profiles(id uuid primary key, status text not null, is_public boolean not null, region text);
create table public.posts(id uuid primary key, author_id uuid references public.profiles(id), status text not null, published_at timestamptz);
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
create policy visible_people on public.profiles for select using (is_public or id = auth.uid());
create policy published_posts on public.posts for select using (status = 'published' or author_id = auth.uid());
grant usage on schema public, auth to anon, authenticated;
grant select on public.profiles, public.posts to anon, authenticated;
insert into public.profiles values
('d0000000-0000-4000-8000-000000000001', 'active', true, 'Los Angeles, CA'),
('d0000000-0000-4000-8000-000000000002', 'active', true, ' Los   Angeles, CA '),
('d0000000-0000-4000-8000-000000000003', 'active', true, 'New York, NY'),
('d0000000-0000-4000-8000-000000000004', 'active', false, 'Los Angeles, CA'),
('d0000000-0000-4000-8000-000000000005', 'suspended', true, 'Los Angeles, CA');
insert into public.posts values
('d1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002', 'published', now()),
('d1000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000003', 'published', now()),
('d1000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000002', 'draft', now()),
('d1000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000004', 'published', now()),
('d1000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000005', 'published', now());
\ir ../supabase/migrations/202610080001_social_feed.sql
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000001', true);
set local role authenticated;
select public.set_profile_follow('d0000000-0000-4000-8000-000000000002', true);
select public.set_profile_follow('d0000000-0000-4000-8000-000000000002', true);
select public.set_post_like('d1000000-0000-4000-8000-000000000001', true);
select public.set_post_like('d1000000-0000-4000-8000-000000000001', true);
do $$ begin
  if (select count(*) from public.profile_follows) <> 1 or (select count(*) from public.post_likes) <> 1 then raise exception 'Duplicate action not idempotent'; end if;
  if (select count(*) from public.community_feed_post_ids('following')) <> 1 then raise exception 'Followed feed is wrong'; end if;
  if (select count(*) from public.community_feed_post_ids('local', 'los angeles, ca')) <> 1 then raise exception 'Normalized city/private/inactive filtering failed'; end if;
  if (select count(*) from public.community_feed_post_ids('local', '')) <> 0 then raise exception 'Empty city leaked general feed'; end if;
  if (select like_count from public.post_like_counts(array['d1000000-0000-4000-8000-000000000001']::uuid[])) <> 1 then raise exception 'Like count mismatch'; end if;
  begin perform public.set_profile_follow('d0000000-0000-4000-8000-000000000001', true); raise exception 'Self-follow allowed'; exception when invalid_parameter_value then null; end;
  begin perform public.set_profile_follow('d0000000-0000-4000-8000-000000000004', true); raise exception 'Private follow allowed'; exception when insufficient_privilege then null; end;
  begin perform public.set_profile_follow('d0000000-0000-4000-8000-000000000005', true); raise exception 'Inactive follow allowed'; exception when insufficient_privilege then null; end;
  begin perform public.set_post_like('d1000000-0000-4000-8000-000000000003', true); raise exception 'Draft like allowed'; exception when insufficient_privilege then null; end;
  begin insert into public.post_likes values(auth.uid(), 'd1000000-0000-4000-8000-000000000002', now()); raise exception 'Direct write allowed'; exception when insufficient_privilege then null; end;
  begin perform public.set_post_like('d1000000-0000-4000-8000-000000000001', null); raise exception 'Null intent allowed'; exception when invalid_parameter_value then null; end;
  begin perform public.community_feed_post_ids('unknown'); raise exception 'Unknown view allowed'; exception when invalid_parameter_value then null; end;
end $$;
select public.set_post_hidden('d1000000-0000-4000-8000-000000000001', true);
select public.set_post_hidden('d1000000-0000-4000-8000-000000000001', true);
do $$ begin
  if (select count(*) from public.post_hides) <> 1 or (select count(*) from public.community_feed_post_ids('following')) <> 0 then raise exception 'Private hiding failed'; end if;
end $$;
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000003', true);
do $$ begin
  if exists(select 1 from public.profile_follows) or exists(select 1 from public.post_likes) or exists(select 1 from public.post_hides) then raise exception 'Other account sees private activity'; end if;
  if not exists(select 1 from public.community_feed_post_ids() where post_id = 'd1000000-0000-4000-8000-000000000001') then raise exception 'Hide affected another account'; end if;
end $$;
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000005', true);
do $$ begin
  begin perform public.set_post_like('d1000000-0000-4000-8000-000000000001', true); raise exception 'Inactive actor wrote'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-000000000001', true);
select public.set_post_hidden('d1000000-0000-4000-8000-000000000001', false);
select public.set_profile_follow('d0000000-0000-4000-8000-000000000002', false);
select public.set_post_like('d1000000-0000-4000-8000-000000000001', false);
reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  if exists(select 1 from public.profile_follows) or exists(select 1 from public.post_hides) then raise exception 'Anonymous private activity leaked'; end if;
  if (select count(*) from public.community_feed_post_ids()) <> 4 then raise exception 'Anonymous published feed failed'; end if;
  if exists(select 1 from public.post_like_counts(array['d1000000-0000-4000-8000-000000000003']::uuid[])) then raise exception 'Draft count leaked'; end if;
  begin perform public.set_post_like('d1000000-0000-4000-8000-000000000001', true); raise exception 'Anonymous like allowed'; exception when insufficient_privilege then null; end;
  begin perform public.community_feed_post_ids('following'); raise exception 'Anonymous following allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if exists(select 1 from public.profile_follows) or exists(select 1 from public.post_likes) or exists(select 1 from public.post_hides) then raise exception 'Reversal failed'; end if;
  if has_function_privilege('anon', 'public.set_profile_follow(uuid,boolean)', 'execute') or has_table_privilege('authenticated', 'public.post_hides', 'insert') then raise exception 'Overbroad grants'; end if;
end $$;
rollback;
\echo 'Social feed: idempotency, privacy, city/follow filtering, counts, removal, anonymous/direct-write and invalid targets passed; all rolled back.'
