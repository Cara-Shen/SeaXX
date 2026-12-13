\set ON_ERROR_STOP on
-- Run only against a scratch database. Everything below (including roles) rolls back.
begin;
do $$ begin
  if to_regclass('public.posts') is not null or exists (select 1 from pg_namespace where nspname = 'auth') then
    raise exception 'Refusing to use a database with existing app tables';
  end if;
end $$;
create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table public.topics (code text primary key, is_active boolean not null);
create table public.tags (id uuid primary key, is_active boolean not null);
create table public.posts (id uuid primary key, author_id uuid not null, primary_topic_code text references public.topics(code), title text not null, body text not null, status text not null);
create table public.post_tags (post_id uuid references public.posts(id), tag_id uuid references public.tags(id), primary key(post_id, tag_id));
alter table public.posts enable row level security;
alter table public.post_tags enable row level security;
alter table public.topics enable row level security;
alter table public.tags enable row level security;
create policy active_topics on public.topics for select using (is_active);
create policy active_tags on public.tags for select using (is_active);
create policy own_posts on public.posts for all to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy own_tags on public.post_tags for all to authenticated using (exists(select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())) with check (exists(select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));
grant usage on schema public, auth to authenticated;
grant select on public.topics, public.tags to authenticated;
grant select, update on public.posts to authenticated;
grant select, insert, delete on public.post_tags to authenticated;
insert into public.topics values ('old_topic', false), ('new_topic', true), ('other_inactive', false);
insert into public.tags values ('d0000000-0000-4000-8000-000000000001', false), ('d0000000-0000-4000-8000-000000000002', true), ('d0000000-0000-4000-8000-000000000003', false);
insert into public.posts values ('d1000000-0000-4000-8000-000000000001', 'd2000000-0000-4000-8000-000000000001', 'old_topic', 'original title', 'original body', 'published');
insert into public.post_tags values ('d1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001');
\ir ../supabase/migrations/202610050001_owned_post_taxonomy.sql
select set_config('request.jwt.claim.sub', 'd2000000-0000-4000-8000-000000000001', true);
set local role authenticated;
select public.edit_owned_post('d1000000-0000-4000-8000-000000000001', 'kept title', 'kept body', 'old_topic', array['d0000000-0000-4000-8000-000000000001']::uuid[]);
reset role;
create function public.fail_test_tag_write() returns trigger language plpgsql as $$ begin raise exception 'simulated tag write failure' using errcode = '22023'; end $$;
create trigger fail_test_tag_write before insert on public.post_tags for each row execute function public.fail_test_tag_write();
set local role authenticated;
do $$ begin
  begin
    perform public.edit_owned_post('d1000000-0000-4000-8000-000000000001', 'should rollback', 'should rollback', 'new_topic', array['d0000000-0000-4000-8000-000000000002']::uuid[]);
    raise exception 'Simulated insertion failure did not occur';
  exception when invalid_parameter_value then null; end;
  if (select title from public.posts) <> 'kept title' or (select primary_topic_code from public.posts) <> 'old_topic'
    or not exists(select 1 from public.post_tags where tag_id = 'd0000000-0000-4000-8000-000000000001') then
    raise exception 'Partial changes escaped the failed transaction';
  end if;
end $$;
reset role;
drop trigger fail_test_tag_write on public.post_tags;
set local role authenticated;
do $$ begin
  begin
    perform public.edit_owned_post('d1000000-0000-4000-8000-000000000001', 'bad change', 'bad change', 'new_topic', array['d0000000-0000-4000-8000-000000000003']::uuid[]);
    raise exception 'Inactive new tag unexpectedly allowed';
  exception when invalid_parameter_value then null; end;
  if (select title from public.posts) <> 'kept title' or (select count(*) from public.post_tags) <> 1 then raise exception 'Failed edit changed data'; end if;
  begin
    perform public.edit_owned_post('d1000000-0000-4000-8000-000000000001', 'bad change', 'body', 'other_inactive', '{}'::uuid[]);
    raise exception 'Inactive new topic unexpectedly allowed';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.edit_owned_post('d1000000-0000-4000-8000-000000000001', 'bad change', 'body', 'new_topic', null);
    raise exception 'Null tags unexpectedly allowed';
  exception when invalid_parameter_value then null; end;
end $$;
select public.edit_owned_post('d1000000-0000-4000-8000-000000000001', 'updated title', 'updated body', 'new_topic', array['d0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000002']::uuid[]);
do $$ begin
  if (select primary_topic_code from public.posts) <> 'new_topic' or (select count(*) from public.post_tags) <> 1 then raise exception 'Atomic update failed'; end if;
end $$;
select public.edit_owned_post('d1000000-0000-4000-8000-000000000001', 'cleared title', 'body', 'new_topic', '{}'::uuid[]);
do $$ begin if exists(select 1 from public.post_tags) then raise exception 'Tags not cleared'; end if; end $$;
select set_config('request.jwt.claim.sub', 'd2000000-0000-4000-8000-000000000002', true);
do $$ begin
  begin
    perform public.edit_owned_post('d1000000-0000-4000-8000-000000000001', 'other title', 'body', 'new_topic', '{}'::uuid[]);
    raise exception 'Non-owner edit allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if has_function_privilege('anon', 'public.edit_owned_post(uuid,text,text,text,uuid[])', 'execute') then raise exception 'Anonymous execute allowed'; end if;
  if (select title from public.posts) <> 'cleared title' then raise exception 'Non-owner changed title'; end if;
end $$;
rollback;
\echo 'Owner-scoped taxonomy, inactive-value preservation, clear-tags, atomic failure and anonymous-denial checks passed.'
