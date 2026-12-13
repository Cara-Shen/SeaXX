-- Synthetic database. Full-text matching is a local stand-in operator, not PGroonga QA.
create role anon nologin;
create role authenticated nologin;
create schema extensions;
grant usage on schema extensions to anon,authenticated;
create function extensions.fixture_match(text,text) returns boolean language sql immutable as $$ select position(lower($2) in lower($1))>0 $$;
create operator extensions.&@~ (function=extensions.fixture_match,leftarg=text,rightarg=text);
create type public.search_document_kind as enum('post','profile','event');
create table public.profiles(id uuid primary key,is_public boolean,status text);
create table public.posts(id uuid primary key,author_id uuid,status text,published_at timestamptz);
create table public.post_media(post_id uuid,media_kind text);
create table public.search_documents(kind public.search_document_kind,post_id uuid,title text,searchable_text text,is_public boolean);
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.post_media enable row level security;
alter table public.search_documents enable row level security;
create policy profiles_read on public.profiles for select using(is_public or current_user='authenticated');
create policy posts_read on public.posts for select using(status='published' or current_user='authenticated');
create policy media_read on public.post_media for select using(true);
create policy documents_read on public.search_documents for select using(is_public);
grant select on public.profiles,public.posts,public.post_media,public.search_documents to anon,authenticated;
create function public.search_public_documents(text,public.search_document_kind[],integer) returns setof public.search_documents language sql stable as $$ select * from public.search_documents limit $3 $$;
create function public.fixture_id(n integer) returns uuid language sql immutable as $$ select ('10000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid $$;
create function public.fixture_assert(ok boolean,label text) returns void language plpgsql as $$ begin if ok is not true then raise exception 'Failed: %',label; end if; end $$;
insert into public.profiles values(public.fixture_id(1),true,'active'),(public.fixture_id(2),false,'active'),(public.fixture_id(3),true,'suspended');
-- More than30 recent text hits must not hide the older eligible image.
insert into public.posts select public.fixture_id(100+n),public.fixture_id(1),'published',now()-n*interval '1 minute' from generate_series(1,35)n;
insert into public.posts values
  (public.fixture_id(200),public.fixture_id(1),'published',now()-interval '2 days'),
  (public.fixture_id(201),public.fixture_id(1),'published',now()-interval '8 days'),
  (public.fixture_id(202),public.fixture_id(1),'draft',now()),
  (public.fixture_id(203),public.fixture_id(1),'published',now()+interval '1 day'),
  (public.fixture_id(204),public.fixture_id(2),'published',now()),
  (public.fixture_id(205),public.fixture_id(3),'published',now()),
  (public.fixture_id(206),public.fixture_id(1),'published',now()-interval '5 days'),
  (public.fixture_id(207),public.fixture_id(1),'published',now()-interval '10 days');
insert into public.post_media values(public.fixture_id(200),'image'),(public.fixture_id(201),'image'),(public.fixture_id(206),'video');
insert into public.search_documents select 'post',id,case when id=public.fixture_id(207) then '仓储' else '仓储交流' end,'仓储交流公开正文',true from public.posts;
insert into public.search_documents values('post',public.fixture_id(999),'仓储 ghost','仓储',true),('profile',null,'仓储用户','仓储',true);
-- SEARCH_ACTIVATION
select public.fixture_assert((select count(*)=2 and bool_and(not p.prosecdef) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in('post_search_version','search_public_posts_v1')),'both functions retain invoker rights');
select public.fixture_assert(not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join lateral aclexplode(p.proacl) acl where n.nspname='public' and p.proname in('post_search_version','search_public_posts_v1') and acl.grantee=0),'PUBLIC execution revoked');
set role anon;
select public.fixture_assert(public.post_search_version()='post-search-v1','version');
select public.fixture_assert((select count(*)=1 and min(post_id::text)=public.fixture_id(200)::text from public.search_public_posts_v1('仓储','latest',7,'image',30)),'all candidates filtered before limiting');
select public.fixture_assert((select count(*)=2 from public.search_public_posts_v1('仓储','latest',0,'image',30)),'all-time image coverage');
select public.fixture_assert((select count(*)=0 from public.search_public_posts_v1('仓储','latest',1,'image',30)),'time window excludes old images');
select public.fixture_assert((select count(*)=0 from public.search_public_posts_v1('unknown','latest',0,'all',30)),'empty match');
select public.fixture_assert((select count(*)=0 from public.search_public_posts_v1(' ','latest',0,'all',30)),'blank query');
select public.fixture_assert((select count(*)=30 from public.search_public_posts_v1('仓储','latest',0,'all',500)),'maximum30');
select public.fixture_assert((select post_id=public.fixture_id(207) from public.search_public_posts_v1('仓储','relevance',0,'all',1)),'exact-title relevance');
select public.fixture_assert((select post_id=public.fixture_id(101) from public.search_public_posts_v1('仓储','latest',0,'all',1)),'latest order');
select public.fixture_assert(not exists(select 1 from public.search_public_posts_v1('仓储','latest',0,'text',30) where post_id=public.fixture_id(206)),'video is not text');
select public.fixture_assert(not has_table_privilege('anon','public.posts','INSERT'),'no new content write grant');
reset role;
set role authenticated;
select public.fixture_assert(not exists(select 1 from public.search_public_posts_v1('仓储','latest',0,'all',30) where post_id in(public.fixture_id(202),public.fixture_id(203),public.fixture_id(204),public.fixture_id(205),public.fixture_id(999))),'draft/future/private/inactive/stale entries excluded even for signed-in callers');
do $$ begin
  begin perform public.search_public_posts_v1('仓储','hot',0,'all',30); raise exception 'Invalid sort accepted'; exception when sqlstate '22023' then null; end;
  begin perform public.search_public_posts_v1('仓储','latest',2,'all',30); raise exception 'Invalid days accepted'; exception when sqlstate '22023' then null; end;
  begin perform public.search_public_posts_v1('仓储','latest',0,'video',30); raise exception 'Invalid media accepted'; exception when sqlstate '22023' then null; end;
  begin perform public.search_public_posts_v1(repeat('字',81),'latest',0,'all',30); raise exception 'Overlong query accepted'; exception when sqlstate '22023' then null; end;
end $$;
reset role;
-- REPLAY_CHECK
select 'PASS: readonly post search filters, visibility, limits, grants and guarded activation';
