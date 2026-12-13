\set ON_ERROR_STOP on
begin;
do $$ begin if to_regclass('public.profiles') is not null then raise exception 'Refusing existing app database'; end if; end $$;
create role anon; create role authenticated;
create schema auth; create schema extensions;
create function public.fixture_id(n integer) returns uuid language sql immutable as $$ select ('10000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function extensions.gen_random_uuid() returns uuid language sql as $$ select gen_random_uuid() $$;
create table auth.users(id uuid primary key,email text,raw_app_meta_data jsonb default '{}');
create table public.profiles(id uuid primary key references auth.users,status text default 'active',is_public boolean default true);
create table public.events(id uuid primary key,status text,starts_at timestamptz,ends_at timestamptz);
create table public.posts(id uuid primary key,author_id uuid references public.profiles,status text default 'published',published_at timestamptz default now(),content_type text default 'experience',event_id uuid);
create table public.tags(id uuid primary key,label text,is_active boolean default true);
create table public.post_tags(post_id uuid,tag_id uuid,primary key(post_id,tag_id));
create table public.post_hides(profile_id uuid,post_id uuid,primary key(profile_id,post_id));
create table public.profile_follows(follower_id uuid,following_id uuid,primary key(follower_id,following_id));
create table public.post_likes(profile_id uuid,post_id uuid,primary key(profile_id,post_id));
create table public.saved_items(profile_id uuid,post_id uuid,primary key(profile_id,post_id));
create table public.comments(id uuid primary key,post_id uuid,author_id uuid,parent_id uuid,status text default 'published');
grant usage on schema public,auth to anon,authenticated;
insert into auth.users(id,email) select public.fixture_id(i),'local-'||i||'@example.test' from generate_series(1,220)i;
insert into public.profiles(id) select id from auth.users;
update public.profiles set is_public=false where id=public.fixture_id(4);
update public.profiles set status='suspended' where id=public.fixture_id(5);
update auth.users set raw_app_meta_data='{"seaxx_seed":{}}' where id=public.fixture_id(6);
insert into public.tags values(public.fixture_id(201),'Amazon',true),(public.fixture_id(202),'物流',true),(public.fixture_id(203),'inactive',false),(public.fixture_id(204),'Ａｍａｚｏｎ',true);
insert into public.posts(id,author_id,published_at) values
 (public.fixture_id(101),public.fixture_id(2),now()-interval '2 days'),(public.fixture_id(102),public.fixture_id(3),now()-interval '1 day'),
 (public.fixture_id(103),public.fixture_id(2),now()-interval '1 hour'),(public.fixture_id(104),public.fixture_id(4),now()),
 (public.fixture_id(105),public.fixture_id(5),now()),(public.fixture_id(106),public.fixture_id(6),now()),
 (public.fixture_id(107),public.fixture_id(2),now()),(public.fixture_id(108),public.fixture_id(3),now()+interval '1 day'),
 (public.fixture_id(109),public.fixture_id(8),now()),(public.fixture_id(110),public.fixture_id(2),now()),
 (public.fixture_id(111),public.fixture_id(7),now()-interval '1 hour'),(public.fixture_id(112),public.fixture_id(3),now()-interval '2 hours'),
 (public.fixture_id(113),public.fixture_id(2),now()),(public.fixture_id(114),public.fixture_id(3),now()-interval '60 days');
update public.posts set status='draft' where id=public.fixture_id(107);
insert into public.events values(public.fixture_id(301),'published',now()-interval '1 hour',null);
update public.posts set content_type='event',event_id=public.fixture_id(301) where id=public.fixture_id(110);
insert into public.post_tags values(public.fixture_id(101),public.fixture_id(201)),(public.fixture_id(101),public.fixture_id(204)),
 (public.fixture_id(111),public.fixture_id(202)),(public.fixture_id(112),public.fixture_id(203)),(public.fixture_id(114),public.fixture_id(201));
-- COMMENT_VISIBILITY
-- DISCOVERY_BASELINE
insert into public.discovery_exclusions(profile_id) values(public.fixture_id(8));
insert into public.discovery_exclusions(post_id) values(public.fixture_id(113));
do $$ declare t text; begin for t in select tablename from pg_tables where schemaname='public' loop execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from public,anon,authenticated',t); end loop; end $$;
-- RECOMMENDATION_ACTIVATION
-- REPLAY_CHECK
set local role anon;
do $$ declare ids uuid[]; begin
 if public.recommendation_rules_version()<>'hybrid-v1' then raise exception 'Version unavailable'; end if;
 select array_agg(post_id) into ids from public.recommended_feed_v1(array[public.fixture_id(201)]);
 if ids[1]<>public.fixture_id(101) then raise exception 'Explicit relevance lost: %',ids; end if;
 if cardinality(ids)<>6 or exists(select 1 from unnest(ids) id where id in(select public.fixture_id(n) from unnest(array[104,105,106,107,108,109,110,113])n)) then raise exception 'Eligibility/seed/QA/future/event failure: %',ids; end if;
 if ids[2]=public.fixture_id(103) then raise exception 'Author diversity missing'; end if;
end $$;
-- Anonymous callers cannot inspect underlying data; the query above intentionally
-- exercises this separately below without trying to read private tables.
reset role;
-- Ongoing events with a declared future end remain relevant; ended events do not.
update public.events set ends_at=now()+interval '1 hour' where id=public.fixture_id(301);
do $$ begin if not exists(select 1 from public.recommended_feed_v1('{}') where post_id=public.fixture_id(110)) then raise exception 'Ongoing event excluded'; end if; end $$;
update public.events set ends_at=null where id=public.fixture_id(301);
do $$ begin
 if has_function_privilege('public','public.recommended_feed_v1(uuid[],integer)','EXECUTE') then raise exception 'PUBLIC execution allowed'; end if;
 if has_table_privilege('anon','public.saved_items','SELECT') or has_table_privilege('authenticated','public.post_likes','SELECT') then raise exception 'Raw grants widened'; end if;
 if exists(select 1 from pg_proc where oid in('public.recommended_feed_v1(uuid[],integer)'::regprocedure,'public.recommendation_rules_version()'::regprocedure) and (not prosecdef or not coalesce(proconfig @> array['search_path=""'],false))) then raise exception 'Unsafe new function'; end if;
end $$;
create temp table initial_order as select array_agg(post_id) ids from public.recommended_feed_v1('{}');
insert into public.post_likes values(public.fixture_id(3),public.fixture_id(102)),(public.fixture_id(5),public.fixture_id(102)),(public.fixture_id(6),public.fixture_id(102)),(public.fixture_id(8),public.fixture_id(102));
do $$ begin
 if (select ids from initial_order) is distinct from (select array_agg(post_id) from public.recommended_feed_v1('{}')) then raise exception 'Self/inactive/seed/QA feedback counted'; end if;
 if (select array_agg(post_id) from public.recommended_feed_v1(array[public.fixture_id(203)])) is distinct from (select ids from initial_order) then raise exception 'Inactive interest affected results'; end if;
 if (select array_agg(post_id) from public.recommended_feed_v1(array[public.fixture_id(201),public.fixture_id(204)])) is distinct from (select array_agg(post_id) from public.recommended_feed_v1(array[public.fixture_id(201)])) then raise exception 'Unicode interest duplication'; end if;
end $$;
insert into public.post_likes select public.fixture_id(i),public.fixture_id(102) from generate_series(20,200)i;
do $$ begin if (select post_id from public.recommended_feed_v1(array[public.fixture_id(201)]) limit 1)<>public.fixture_id(101) then raise exception 'Popularity overwhelms explicit relevance'; end if; end $$;
insert into public.saved_items values(public.fixture_id(20),public.fixture_id(102));
create temp table multi_action_order as select array_agg(post_id) ids from public.recommended_feed_v1('{}');
insert into public.comments select public.fixture_id(500+i),public.fixture_id(102),public.fixture_id(20),null,'published' from generate_series(1,20)i;
do $$ begin if (select ids from multi_action_order) is distinct from (select array_agg(post_id) from public.recommended_feed_v1('{}')) then raise exception 'Same actor comment repetition changed ranking'; end if; end $$;
insert into public.post_hides values(public.fixture_id(1),public.fixture_id(101));
select set_config('request.jwt.claim.sub',public.fixture_id(1)::text,true);
set local role authenticated;
do $$ begin if exists(select 1 from public.recommended_feed_v1(array[public.fixture_id(201)]) where post_id=public.fixture_id(101)) then raise exception 'Personal hide ignored'; end if; end $$;
reset role;
select set_config('request.jwt.claim.sub',public.fixture_id(3)::text,true);
set local role authenticated;
do $$ begin if not exists(select 1 from public.recommended_feed_v1(array[public.fixture_id(201)]) where post_id=public.fixture_id(101)) then raise exception 'Another actor hide leaked'; end if; end $$;
reset role;
select set_config('request.jwt.claim.sub',public.fixture_id(5)::text,true);
set local role authenticated;
do $$ begin begin perform public.recommended_feed_v1('{}'); raise exception 'Inactive actor allowed'; exception when insufficient_privilege then null; end; end $$;
reset role;
select set_config('request.jwt.claim.sub','',true);
-- Isolate retrieval/exploration scenarios, only in this synthetic local database.
update public.posts set status='draft';
insert into public.posts(id,author_id,published_at) select public.fixture_id(1000+i),public.fixture_id(2),now()-i*interval '1 minute' from generate_series(1,150)i;
insert into public.posts(id,author_id,published_at) values(public.fixture_id(2000),public.fixture_id(7),now()-interval '200 days');
insert into public.post_tags values(public.fixture_id(2000),public.fixture_id(201));
do $$ begin
 if not exists(select 1 from public.recommended_feed_v1(array[public.fixture_id(201)]) where post_id=public.fixture_id(2000)) then raise exception 'Only latest 30/120 recalled'; end if;
 if (select count(*) from public.recommended_feed_v1('{}',9999))<>30 then raise exception 'Result bound lost'; end if;
 begin perform public.recommended_feed_v1(array_fill(public.fixture_id(201),array[6])); raise exception 'Unbounded preference'; exception when invalid_parameter_value then null; end;
end $$;
update public.posts set status='draft';
insert into public.posts(id,author_id,published_at) select public.fixture_id(3000+i),public.fixture_id(20+i),now()-i*interval '1 minute' from generate_series(1,10)i;
insert into public.posts(id,author_id,published_at) values(public.fixture_id(4000),public.fixture_id(7),now()-interval '6 days');
insert into public.post_tags select id,public.fixture_id(201) from public.posts where status='published';
insert into public.post_likes select public.fixture_id(v),public.fixture_id(3000+i) from generate_series(1,10)i cross join generate_series(100,110)v;
do $$ declare ids uuid[]; begin
 select array_agg(post_id) into ids from public.recommended_feed_v1(array[public.fixture_id(201)]);
 if ids[6]<>public.fixture_id(4000) then raise exception 'Eligible low-feedback exploration slot missing: %',ids; end if;
 if ids is distinct from (select array_agg(post_id) from public.recommended_feed_v1(array[public.fixture_id(201)])) then raise exception 'Unstable repeat read'; end if;
end $$;
-- Past/moderated/private content remains suppressed at every new read.
update public.profiles set is_public=false where id=public.fixture_id(7);
do $$ begin if exists(select 1 from public.recommended_feed_v1('{}') where post_id=public.fixture_id(4000)) then raise exception 'Visibility change ignored'; end if; end $$;
update public.posts set status='draft';
insert into public.posts(id,author_id,published_at) values
 (public.fixture_id(6001),public.fixture_id(20),now()-interval '1 day'),
 (public.fixture_id(6002),public.fixture_id(21),now()-interval '1 day'),
 (public.fixture_id(6003),public.fixture_id(22),now()-interval '1 day');
insert into public.post_tags values(public.fixture_id(6001),public.fixture_id(201)),(public.fixture_id(6002),public.fixture_id(201)),(public.fixture_id(6003),public.fixture_id(202));
do $$ declare ids uuid[]; begin
 select array_agg(post_id) into ids from public.recommended_feed_v1('{}');
 if ids[1]<>public.fixture_id(6001) or ids[2]<>public.fixture_id(6003) then raise exception 'Equal-score topic diversification missing: %',ids; end if;
end $$;
insert into public.profile_follows values(public.fixture_id(1),public.fixture_id(21));
select set_config('request.jwt.claim.sub',public.fixture_id(1)::text,true);
set local role authenticated;
do $$ begin if (select post_id from public.recommended_feed_v1('{}') limit 1)<>public.fixture_id(6002) then raise exception 'Own-follow boost missing'; end if; end $$;
reset role;
select set_config('request.jwt.claim.sub','',true);
do $$ begin if (select post_id from public.recommended_feed_v1('{}') limit 1)<>public.fixture_id(6001) then raise exception 'Another actor follows leaked'; end if; end $$;
select 'Recommendation SQL passed: preserving activation/replay, privacy, eligibility, topic relevance, bounded feedback, actor dedup/hides, wider recall, diversity, exploration and stable reads';
rollback;
