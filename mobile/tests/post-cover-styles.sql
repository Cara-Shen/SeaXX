\set ON_ERROR_STOP on
begin;
do $$ begin
 if to_regclass('public.posts') is not null or exists(select 1 from pg_namespace where nspname='auth') then raise exception 'Refusing application database'; end if;
end $$;
create role anon; create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table public.profiles(id uuid primary key, status text, is_public boolean);
create table public.posts(id uuid primary key, author_id uuid references public.profiles, status text);
alter table public.posts enable row level security;
create policy read_posts on public.posts for select using(status='published' or author_id=auth.uid());
create policy insert_posts on public.posts for insert to authenticated with check(author_id=auth.uid());
create policy update_posts on public.posts for update to authenticated using(author_id=auth.uid()) with check(author_id=auth.uid());
grant usage on schema public,auth to anon,authenticated;
grant select on public.profiles,public.posts to anon,authenticated;
grant insert,update on public.posts to authenticated;
insert into public.profiles values('11111111-1111-4111-8111-111111111111','active',true),('22222222-2222-4222-8222-222222222222','active',true);
insert into public.posts values('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','published');
\ir ../supabase/migrations/202610110002_post_cover_styles.sql
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
do $$ begin
 if not public.post_cover_styles_enabled() then raise exception 'Capability absent'; end if;
 if (select cover_style from public.posts limit 1) is not null then raise exception 'Existing content rewritten'; end if;
end $$;
update public.posts set cover_style='note' where id='33333333-3333-4333-8333-333333333333';
do $$ begin
 begin update public.posts set cover_style='unknown'; raise exception 'Invalid accepted'; exception when check_violation then null; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
set local role authenticated;
update public.posts set cover_style='pool' where id='33333333-3333-4333-8333-333333333333';
do $$ begin if (select cover_style from public.posts limit 1) <> 'note' then raise exception 'Peer changed cover'; end if; end $$;
reset role;
set local role anon;
do $$ begin
 if (select cover_style from public.posts limit 1) <> 'note' then raise exception 'Public read inconsistent'; end if;
 begin perform public.post_cover_styles_enabled(); raise exception 'Anonymous capability allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
\echo 'Post cover style local permissions/constraint/readback PASS (rolled back)'
