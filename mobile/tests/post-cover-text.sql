\set ON_ERROR_STOP on
begin;
do $$ begin if to_regclass('public.posts') is not null or exists(select 1 from pg_namespace where nspname='auth') then raise exception 'Refusing application database'; end if; end $$;
create role anon; create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table public.profiles(id uuid primary key,status text,is_public boolean);
create table public.topics(code text primary key,is_active boolean);
create table public.tags(id uuid primary key default gen_random_uuid(),slug text unique,label text,dimension text constraint tags_dimension_check check(dimension in ('function')),is_active boolean default true,created_at timestamptz default now());
create table public.posts(id uuid primary key,author_id uuid references public.profiles,status text,title text,body text,primary_topic_code text);
create table public.post_tags(post_id uuid references public.posts,tag_id uuid references public.tags,primary key(post_id,tag_id));
alter table public.posts enable row level security;
create policy read_posts on public.posts for select using(status='published' or author_id=auth.uid());
create policy write_posts on public.posts for update to authenticated using(author_id=auth.uid()) with check(author_id=auth.uid());
alter table public.post_tags enable row level security;
create policy read_tags on public.post_tags for select using(true);
create policy write_tags on public.post_tags for all to authenticated using(exists(select 1 from public.posts where id=post_id and author_id=auth.uid())) with check(exists(select 1 from public.posts where id=post_id and author_id=auth.uid()));
grant usage on schema public,auth to anon,authenticated;
grant select on public.profiles,public.posts,public.topics,public.tags,public.post_tags to anon,authenticated;
grant update on public.posts to authenticated;
grant insert,delete on public.post_tags to authenticated;
insert into public.profiles values('11111111-1111-4111-8111-111111111111','active',true),('22222222-2222-4222-8222-222222222222','active',true);
insert into public.topics values('operations',true);
insert into public.posts values('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','published','原始帖子标题','原始正文内容','operations');
\ir ../supabase/migrations/202610050001_owned_post_taxonomy.sql
\ir ../supabase/migrations/202610070001_custom_post_tags.sql
-- COVER_TEXT_ACTIVATION
do $$ begin
 if (select cover_text from public.posts limit 1) is not null then raise exception 'Old row changed'; end if;
 if exists(select 1 from pg_proc where proname in ('post_cover_text_enabled','edit_owned_post_cover_text') and(prosecdef or proconfig<>array['search_path=""'])) then raise exception 'Security changed'; end if;
 if has_function_privilege('anon','public.edit_owned_post_cover_text(uuid,text,text,text,text,uuid[],text[])','execute') then raise exception 'Anon write allowed'; end if;
end $$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
select public.edit_owned_post_cover_text('33333333-3333-4333-8333-333333333333','独立帖子标题','正文仍然独立','独立封面文案','operations','{}',array['shipping']);
do $$ begin
 if not public.post_cover_text_enabled() or (select cover_text from public.posts limit 1)<>'独立封面文案' then raise exception 'Copy not saved'; end if;
 if (select title from public.posts limit 1)<>'独立帖子标题' or (select count(*) from public.post_tags)<>1 then raise exception 'Atomic text/tags missing'; end if;
 begin perform public.edit_owned_post_cover_text('33333333-3333-4333-8333-333333333333','不应保存标题','不应保存正文',repeat('字',81),'operations','{}',array['不应创建']);raise exception 'Oversize accepted';exception when invalid_parameter_value then null;end;
 if exists(select 1 from public.tags where label='不应创建') or (select title from public.posts limit 1)<>'独立帖子标题' then raise exception 'Invalid copy changed data';end if;
end $$;
select public.edit_owned_post_cover_text('33333333-3333-4333-8333-333333333333','独立帖子标题','正文仍然独立',repeat('😀',80));
select public.edit_owned_post_cover_text('33333333-3333-4333-8333-333333333333','独立帖子标题','正文仍然独立','');
do $$ begin if (select cover_text from public.posts limit 1) is not null or (select count(*) from public.post_tags)<>1 then raise exception 'Clear lost tags';end if;end $$;
reset role;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
set local role authenticated;
do $$ begin begin perform public.edit_owned_post_cover_text('33333333-3333-4333-8333-333333333333','他人不能修改','他人不能修改','禁止');raise exception 'Peer edited';exception when insufficient_privilege then null;end;end $$;
reset role;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
update public.profiles set status='suspended' where id=auth.uid();
set local role authenticated;
do $$ begin begin perform public.edit_owned_post_cover_text('33333333-3333-4333-8333-333333333333','失效账户修改','失效账户修改','禁止');raise exception 'Inactive edited';exception when insufficient_privilege then null;end;end $$;
reset role;
update public.profiles set status='active' where id=auth.uid();
update public.posts set status='removed';
set local role authenticated;
do $$ begin begin perform public.edit_owned_post_cover_text('33333333-3333-4333-8333-333333333333','不可恢复审核','不可恢复审核','禁止');raise exception 'Moderated edited';exception when insufficient_privilege then null;end;end $$;
reset role;
-- REPLAY_CHECK
rollback;
\echo 'Independent cover text: exact guard, atomic tags/copy, owner/active/moderation/grants, Unicode, clear and replay PASS (rolled back)'
