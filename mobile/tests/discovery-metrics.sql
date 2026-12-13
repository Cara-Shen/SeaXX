\set ON_ERROR_STOP on
-- Deliberately minimal fixture in a fresh local database, never hosted.
begin;
do $$ begin if to_regclass('public.profiles') is not null then raise exception 'Refusing existing app database'; end if; end $$;
create role anon; create role authenticated;
create schema auth; create schema extensions;
create function extensions.gen_random_uuid() returns uuid language sql as $$ select gen_random_uuid() $$;
create table auth.users(id uuid primary key,email text,raw_app_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table public.profiles(id uuid primary key references auth.users,status text default 'active',is_public boolean default true);
create table public.posts(id uuid primary key,author_id uuid references public.profiles,status text default 'published',published_at timestamptz default now());
create table public.tags(id uuid primary key,label text,is_active boolean default true);
create table public.post_tags(post_id uuid references public.posts,tag_id uuid references public.tags,primary key(post_id,tag_id));
grant usage on schema public,auth to anon,authenticated;
insert into auth.users(id,email) select ('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'local-'||i||'@example.test' from generate_series(1,6)i;
insert into public.profiles(id) select id from auth.users;
update public.profiles set is_public=false where id='10000000-0000-4000-8000-000000000004';
update public.profiles set status='suspended' where id='10000000-0000-4000-8000-000000000005';
update auth.users set raw_app_meta_data='{"seaxx_seed":{"seed_only":true}}' where id='10000000-0000-4000-8000-000000000006';
insert into public.posts(id,author_id) select ('20000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,6)i;
insert into public.posts values('20000000-0000-4000-8000-000000000007','10000000-0000-4000-8000-000000000001','draft',now()),
 ('20000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000001','published',now()-interval '8 days'),
 ('20000000-0000-4000-8000-000000000009','10000000-0000-4000-8000-000000000001','published',now()+interval '1 day');
insert into public.tags(id,label) values('30000000-0000-4000-8000-000000000001','Amazon'),('30000000-0000-4000-8000-000000000002','amazon'),('30000000-0000-4000-8000-000000000003','海外仓');
insert into public.post_tags select id,'30000000-0000-4000-8000-000000000001'::uuid from public.posts;
insert into public.post_tags values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002'),('20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000003');
insert into public.tags(id,label) values('30000000-0000-4000-8000-000000000004','Ａｍａｚｏｎ');
insert into public.post_tags values('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000004');
create temp table before_data as select 'profiles' name,jsonb_agg(to_jsonb(p) order by id) rows from public.profiles p union all select 'posts',jsonb_agg(to_jsonb(p) order by id) from public.posts p;
-- DISCOVERY_ACTIVATION_INSERT
-- DISCOVERY_REPLAY_INSERT
do $$ begin
 if exists(select 1 from before_data where (name='profiles' and rows<>(select jsonb_agg(to_jsonb(p) order by id) from public.profiles p)) or (name='posts' and rows<>(select jsonb_agg(to_jsonb(p) order by id) from public.posts p))) then raise exception 'Existing data changed'; end if;
 if not (select bool_and(relrowsecurity) from pg_class where oid in('public.discovery_exclusions'::regclass,'public.post_view_windows'::regclass,'public.post_view_totals'::regclass)) then raise exception 'Missing RLS'; end if;
 if has_table_privilege('authenticated','public.post_view_windows','SELECT') or has_table_privilege('authenticated','public.post_view_windows','INSERT') or has_table_privilege('anon','public.post_view_totals','SELECT') then raise exception 'Raw rows exposed'; end if;
 if has_function_privilege('anon','public.discovery_begin_view(uuid)','EXECUTE') or has_function_privilege('authenticated','public.discovery_eligible_post(uuid)','EXECUTE') then raise exception 'Helper/write exposed'; end if;
end $$;
set local role anon;
do $$ declare result jsonb; begin
 if public.discovery_post_views('20000000-0000-4000-8000-000000000001')<>0 then raise exception 'True zero lost'; end if;
 if public.discovery_post_views('20000000-0000-4000-8000-000000000004') is not null then raise exception 'Private author count exposed'; end if;
 if public.discovery_post_views('20000000-0000-4000-8000-000000000006') is not null then raise exception 'Seed count exposed'; end if;
 select to_jsonb(t) into result from public.discovery_popular_topics() t limit 1;
 if (select count(*) from public.discovery_popular_topics())<>2 then raise exception 'Unicode-equivalent tags not grouped'; end if;
 if (result->>'post_count')::int<>3 or (result->>'author_count')::int<>3 then raise exception 'Recent unique author/post count or case dedup failed: %',result; end if;
 result:=public.discovery_topic_metrics('AMAZON');
 if (result->>'post_count')::int<>4 or (result->>'recent_posts')::int<>3 then raise exception 'Topic time-window failed: %',result; end if;
end $$;
reset role;
insert into public.discovery_exclusions(post_id) values('20000000-0000-4000-8000-000000000003');
do $$ begin if (select post_count from public.discovery_popular_topics() where lower(label)='amazon')<>2 then raise exception 'QA exclusion ignored'; end if; end $$;
update public.tags set is_active=false where label='海外仓';
do $$ begin if exists(select 1 from public.discovery_popular_topics() where label='海外仓') then raise exception 'Inactive tag shown'; end if; end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
set local role authenticated;
select public.discovery_begin_view('20000000-0000-4000-8000-000000000001') as ticket \gset
do $$ begin
 if public.discovery_confirm_view('20000000-0000-4000-8000-000000000001',gen_random_uuid()) then raise exception 'Invented ticket counted'; end if;
 if public.discovery_begin_view('20000000-0000-4000-8000-000000000002') is not null then raise exception 'Author counted'; end if;
 if public.discovery_begin_view('20000000-0000-4000-8000-000000000004') is not null then raise exception 'Private post counted'; end if;
end $$;
select public.discovery_confirm_view('20000000-0000-4000-8000-000000000001',:'ticket') as early \gset
\if :early
 \quit 1
\endif
reset role;
-- No wall-clock sleeps: move only synthetic private fixture timestamps.
update public.post_view_windows set started_at=clock_timestamp()-interval '4 seconds';
set local role authenticated;
select public.discovery_confirm_view('20000000-0000-4000-8000-000000000001',:'ticket') as obsolete \gset
reset role;
-- A successful confirm clears its ticket; replay must remain a no-op.
do $$ begin if public.discovery_post_views('20000000-0000-4000-8000-000000000001')<>1 then raise exception 'Qualified view not counted'; end if; end $$;
set local role authenticated;
select public.discovery_confirm_view('20000000-0000-4000-8000-000000000001',:'ticket') as replay \gset
\if :replay
 \quit 1
\endif
do $$ begin if public.discovery_begin_view('20000000-0000-4000-8000-000000000001') is not null then raise exception '24h dedup failed'; end if; end $$;
reset role;
update public.post_view_windows set last_counted_at=clock_timestamp()-interval '25 hours';
set local role authenticated;
select public.discovery_begin_view('20000000-0000-4000-8000-000000000001') as ticket2 \gset
reset role;
update public.post_view_windows set started_at=clock_timestamp()-interval '4 seconds';
update public.posts set status='draft' where id='20000000-0000-4000-8000-000000000001';
set local role authenticated;
select public.discovery_confirm_view('20000000-0000-4000-8000-000000000001',:'ticket2') as hidden \gset
\if :hidden
 \quit 1
\endif
reset role;
update public.posts set status='published' where id='20000000-0000-4000-8000-000000000001';
set local role authenticated;
select public.discovery_confirm_view('20000000-0000-4000-8000-000000000001',:'ticket2') as nextday \gset
\if :nextday
\else
 \quit 1
\endif
reset role;
do $$ begin if public.discovery_post_views('20000000-0000-4000-8000-000000000001')<>2 then raise exception 'Second-day count lost'; end if; end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
set local role authenticated;
do $$ begin begin perform public.discovery_begin_view('20000000-0000-4000-8000-000000000001'); raise exception 'Inactive actor allowed'; exception when insufficient_privilege then null; end; end $$;
reset role;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
set local role authenticated;
do $$ begin begin perform public.discovery_begin_view('20000000-0000-4000-8000-000000000001'); raise exception 'Seed actor allowed'; exception when insufficient_privilege then null; end; end $$;
reset role;
select 'Discovery SQL: preserved legacy rows, RLS/grants, public aggregates, sample/QA/private filtering, unique authors, dwell/ticket/replay/24h/visibility checks passed';
-- Only this fresh local fixture commits, so the runner can test two simultaneous
-- connections below. It never runs against an app database and the cluster stops.
commit;
