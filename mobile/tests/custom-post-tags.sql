\set ON_ERROR_STOP on
-- Isolated, empty, UTF-8 scratch database only. Includes no hosted writes.
begin;
do $$ begin
  if to_regclass('public.posts') is not null or exists (select 1 from pg_namespace where nspname = 'auth') then
    raise exception 'Refusing a database with application tables';
  end if;
end $$;
create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table public.topics (code text primary key, is_active boolean not null);
create table public.tags (
  id uuid primary key default gen_random_uuid(), slug text unique not null, label text not null,
  dimension text not null constraint tags_dimension_check check (dimension in ('platform', 'region', 'industry', 'channel', 'function', 'stage')),
  is_active boolean not null default true, created_at timestamptz not null default now()
);
create table public.posts (id uuid primary key, author_id uuid not null, primary_topic_code text references public.topics(code), title text not null, body text not null, status text not null);
create table public.post_tags (post_id uuid references public.posts(id), tag_id uuid references public.tags(id), primary key(post_id, tag_id));
alter table public.posts enable row level security;
alter table public.post_tags enable row level security;
alter table public.tags enable row level security;
alter table public.topics enable row level security;
create policy active_topics on public.topics for select using (is_active);
create policy active_tags on public.tags for select using (is_active);
create policy own_posts on public.posts for all to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy own_associations on public.post_tags for all to authenticated using (exists(select 1 from public.posts where id = post_id and author_id = auth.uid())) with check (exists(select 1 from public.posts where id = post_id and author_id = auth.uid()));
grant usage on schema public, auth to authenticated;
grant select on public.tags, public.topics to authenticated;
grant select, update on public.posts to authenticated;
grant select, insert, delete on public.post_tags to authenticated;
insert into public.topics values ('marketing_growth', true), ('retired_topic', false);
insert into public.tags(id, slug, label, dimension, is_active) values
  ('d0000000-0000-4000-8000-000000000001', 'shopify', 'Shopify', 'platform', true),
  ('d0000000-0000-4000-8000-000000000002', 'retired', '停用标签', 'function', false);
insert into public.posts values ('d1000000-0000-4000-8000-000000000001', 'd2000000-0000-4000-8000-000000000001', 'retired_topic', '原始有效标题', '原始正文', 'published');
insert into public.post_tags values ('d1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000002');
\ir ../supabase/migrations/202610050001_owned_post_taxonomy.sql
\ir ../supabase/migrations/202610070001_custom_post_tags.sql
select set_config('request.jwt.claim.sub', 'd2000000-0000-4000-8000-000000000001', true);
set local role authenticated;
select public.edit_owned_post_with_tags('d1000000-0000-4000-8000-000000000001', '新的有效标题', '新的正文', 'marketing_growth', array['d0000000-0000-4000-8000-000000000002']::uuid[], array['＃出海交流', '出海交流', '#SHOPIFY', '其它']);
do $$ begin
  if (select count(*) from public.post_tags) <> 4 or (select count(*) from public.tags where dimension = 'custom') <> 2
    or (select title from public.posts) <> '新的有效标题' then raise exception 'Normalization, reuse, or inactive preservation failed'; end if;
  begin
    perform public.set_owned_post_tags('d1000000-0000-4000-8000-000000000001', '{}'::uuid[], array['停用标签']);
    raise exception 'Retired label was reactivated';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.set_owned_post_tags('d1000000-0000-4000-8000-000000000001', '{}'::uuid[], array['<script>']);
    raise exception 'Invalid label accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.set_owned_post_tags('d1000000-0000-4000-8000-000000000001', array['d0000000-0000-4000-8000-000000000001']::uuid[], array['一', '二', '三', '四', '五']);
    raise exception 'Combined limit bypassed';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.edit_owned_post_with_tags('d1000000-0000-4000-8000-000000000001', '短', '正文', 'marketing_growth', '{}'::uuid[], array['不应留下']);
    raise exception 'Invalid text accepted';
  exception when invalid_parameter_value then null; end;
  if exists(select 1 from public.tags where label in ('一','二','三','四','五','不应留下')) or (select count(*) from public.post_tags) <> 4 then
    raise exception 'Failed request leaked a partial tag write'; end if;
  if has_table_privilege('authenticated', 'public.tags', 'insert') then raise exception 'Global catalog insertion was granted'; end if;
end $$;
select public.set_owned_post_tags('d1000000-0000-4000-8000-000000000001', '{}'::uuid[], array['出海交流', '其它']);
select public.set_owned_post_tags('d1000000-0000-4000-8000-000000000001', '{}'::uuid[], '{}'::text[]);
do $$ begin if exists(select 1 from public.post_tags) then raise exception 'Clearing tags failed'; end if; end $$;
select set_config('request.jwt.claim.sub', 'd2000000-0000-4000-8000-000000000002', true);
do $$ begin
  begin
    perform public.set_owned_post_tags('d1000000-0000-4000-8000-000000000001', '{}'::uuid[], array['越权标签']);
    raise exception 'Non-owner was allowed';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  begin
    perform public.set_owned_post_tags('d1000000-0000-4000-8000-000000000001', '{}'::uuid[], array['未登录标签']);
    raise exception 'Unauthenticated caller was allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if has_function_privilege('anon', 'public.set_owned_post_tags(uuid,uuid[],text[])', 'execute')
    or has_function_privilege('anon', 'public.edit_owned_post_with_tags(uuid,text,text,text,uuid[],text[])', 'execute')
    or exists(select 1 from public.tags where label in ('越权标签','未登录标签')) then raise exception 'Permission checks failed'; end if;
end $$;
rollback;
\echo 'Custom tags: normalization/reuse/Other, limits, inactive retention, owner/anonymous checks and atomic rollback passed.'
