\set ON_ERROR_STOP on
-- Only an empty isolated local database; all test objects/roles roll back.
begin;
do $$ begin if to_regclass('public.comments') is not null or exists(select 1 from pg_namespace where nspname='auth') then raise exception 'Refusing application database'; end if; end $$;
create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table public.profiles(id uuid primary key,status text,is_public boolean,display_name text);
create table public.posts(id uuid primary key,author_id uuid references public.profiles,status text,title text default '原帖');
create table public.comments(id uuid primary key,post_id uuid references public.posts,author_id uuid references public.profiles,parent_id uuid references public.comments,body text,status text default 'published',created_at timestamptz default now());
alter table public.comments enable row level security;
create policy "visible comments" on public.comments for select using(status='published');
create policy insert_comments on public.comments for insert to authenticated with check(author_id=auth.uid());
create policy update_comments on public.comments for update to authenticated using(author_id=auth.uid()) with check(author_id=auth.uid());
grant usage on schema auth,public to anon,authenticated;
grant select on public.comments to anon,authenticated;
grant insert,update on public.comments to authenticated;
insert into public.profiles values
('11111111-1111-4111-8111-111111111111','active',true,'甲'),
('22222222-2222-4222-8222-222222222222','active',true,'乙'),
('33333333-3333-4333-8333-333333333333','active',false,'私密名字'),
('44444444-4444-4444-8444-444444444444','suspended',true,'停用');
insert into public.posts(id,author_id,status) values
('51111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','published'),
('52222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-222222222222','draft');
insert into public.comments(id,post_id,author_id,body,status) values
('61111111-1111-4111-8111-111111111111','51111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','主评论','published'),
('62222222-2222-4222-8222-222222222222','51111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333','私密资料公开评论','published'),
('63333333-3333-4333-8333-333333333333','52222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-222222222222','不公开帖子评论','published');
\ir ../supabase/migrations/202610130001_comment_discussion.sql
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
select public.set_comment_interaction('61111111-1111-4111-8111-111111111111','like',true);
select public.set_comment_interaction('61111111-1111-4111-8111-111111111111','like',true);
select public.set_comment_interaction('61111111-1111-4111-8111-111111111111','hide',true);
select public.set_comment_interaction('61111111-1111-4111-8111-111111111111','save',true);
select public.set_comment_interaction('61111111-1111-4111-8111-111111111111','save',true);
select public.set_comment_interaction('62222222-2222-4222-8222-222222222222','save',true);
select public.submit_comment_reply('51111111-1111-4111-8111-111111111111','71111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111','第一条回复');
select public.submit_comment_reply('51111111-1111-4111-8111-111111111111','71111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111',' 第一条回复 ');
select public.submit_comment_reply('51111111-1111-4111-8111-111111111111','72222222-2222-4222-8222-222222222222','71111111-1111-4111-8111-111111111111','继续回复');
select public.submit_comment_report('61111111-1111-4111-8111-111111111111','81111111-1111-4111-8111-111111111111','具体问题');
select public.submit_comment_report('61111111-1111-4111-8111-111111111111','81111111-1111-4111-8111-111111111111','具体问题');
do $$ declare data jsonb; begin
 if (select count(*) from public.comment_saves)<>2 or jsonb_array_length(public.read_saved_comments())<>2 then raise exception 'Saved comments duplicates'; end if;
 if exists(select 1 from jsonb_array_elements(public.read_saved_comments()) r where r->>'display_name'='私密名字') then raise exception 'Saved private name leaked'; end if;
 if jsonb_array_length(public.read_saved_comments(now(),'62222222-2222-4222-8222-222222222222'))<>1 then raise exception 'Save cursor boundary'; end if;
 begin perform public.read_saved_comments(now(),null); raise exception 'Partial save cursor'; exception when invalid_parameter_value then null; end;
 begin insert into public.comment_saves values(auth.uid(),'61111111-1111-4111-8111-111111111111',now()); raise exception 'Direct save write'; exception when insufficient_privilege then null; end;
 begin perform public.set_comment_interaction('63333333-3333-4333-8333-333333333333','save',true); raise exception 'Invisible comment saved'; exception when insufficient_privilege then null; end;
 if (select count(*) from public.comment_likes)<>1 or (select count(*) from public.comment_reports)<>1 then raise exception 'Duplicates'; end if;
 data:=public.read_comment_engagement('51111111-1111-4111-8111-111111111111');
 if not exists(select 1 from jsonb_array_elements(data) r where r->>'id'='61111111-1111-4111-8111-111111111111' and r->>'count'='1' and r->>'liked'='true' and r->>'hidden'='true') then raise exception 'Actor states wrong'; end if;
 if public.read_comment_reply('72222222-2222-4222-8222-222222222222')->>'parent_id'<>'61111111-1111-4111-8111-111111111111' then raise exception 'Reply nesting exceeded two levels'; end if;
 if public.read_comment_reply('72222222-2222-4222-8222-222222222222')->>'reply_to_id'<>'71111111-1111-4111-8111-111111111111' then raise exception 'Lost addressed user'; end if;
 begin perform public.submit_comment_reply('51111111-1111-4111-8111-111111111111','71111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111','更改已提交内容'); raise exception 'Changed retry'; exception when invalid_parameter_value then null; end;
 begin perform public.submit_comment_reply('51111111-1111-4111-8111-111111111111','73333333-3333-4333-8333-333333333333','63333333-3333-4333-8333-333333333333','跨帖子'); raise exception 'Cross-post reply'; exception when insufficient_privilege then null; end;
 begin perform public.set_comment_interaction('63333333-3333-4333-8333-333333333333','like',true); raise exception 'Hidden post reaction'; exception when insufficient_privilege then null; end;
 begin perform public.set_comment_interaction('61111111-1111-4111-8111-111111111111','downvote',true); raise exception 'Unknown interaction'; exception when invalid_parameter_value then null; end;
 begin perform public.submit_comment_report('61111111-1111-4111-8111-111111111111','81111111-1111-4111-8111-111111111111','换原因'); raise exception 'Changed report'; exception when invalid_parameter_value then null; end;
 begin perform public.submit_comment_report('61111111-1111-4111-8111-111111111111','82222222-2222-4222-8222-222222222222',repeat('字',501)); raise exception 'Long report'; exception when invalid_parameter_value then null; end;
 begin insert into public.comment_likes values(auth.uid(),'62222222-2222-4222-8222-222222222222',now()); raise exception 'Direct reaction write'; exception when insufficient_privilege then null; end;
 begin insert into public.comment_reports(id,reporter_id,comment_id,post_id,details) values('82222222-2222-4222-8222-222222222222',auth.uid(),'61111111-1111-4111-8111-111111111111','51111111-1111-4111-8111-111111111111','绕过'); raise exception 'Direct report write'; exception when insufficient_privilege then null; end;
 begin update public.comments set parent_id='71111111-1111-4111-8111-111111111111' where id='72222222-2222-4222-8222-222222222222'; raise exception 'Ancestry rewired'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$ begin
 if exists(select 1 from public.comment_likes) or exists(select 1 from public.comment_hides) or exists(select 1 from public.comment_reports) or exists(select 1 from public.comment_saves) or jsonb_array_length(public.read_saved_comments())<>0 then raise exception 'Private rows leaked'; end if;
 if public.read_comment_report('81111111-1111-4111-8111-111111111111') is not null or public.read_comment_reply('72222222-2222-4222-8222-222222222222') is not null then raise exception 'Private receipt leaked'; end if;
 begin perform public.submit_comment_report('61111111-1111-4111-8111-111111111111','81111111-1111-4111-8111-111111111111','具体问题'); raise exception 'Other actor reuse'; exception when invalid_parameter_value then null; end;
 begin perform public.submit_comment_reply('51111111-1111-4111-8111-111111111111','71111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111','第一条回复'); raise exception 'Other actor reply id'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ declare data jsonb; begin
 data:=public.read_post_comments('51111111-1111-4111-8111-111111111111');
 if jsonb_array_length(data)<>4 then raise exception 'Public thread wrong'; end if;
 if exists(select 1 from jsonb_array_elements(data) r where r->>'display_name'='私密名字') then raise exception 'Private profile exposed'; end if;
 data:=public.read_comment_engagement('51111111-1111-4111-8111-111111111111');
 if not exists(select 1 from jsonb_array_elements(data) r where r->>'id'='61111111-1111-4111-8111-111111111111' and r->>'count'='1' and r->>'liked'='false' and r->>'hidden'='false') then raise exception 'Public totals or private state wrong'; end if;
 begin perform public.set_comment_interaction('61111111-1111-4111-8111-111111111111','like',true); raise exception 'Guest write'; exception when insufficient_privilege then null; end;
 begin perform public.read_saved_comments(); raise exception 'Guest saves'; exception when insufficient_privilege then null; end;
 if exists(select 1 from jsonb_array_elements(data) r where r->>'saved'<>'false') then raise exception 'Guest private saves'; end if;
end $$;
reset role;
update public.comments set status='archived' where id='61111111-1111-4111-8111-111111111111';
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
do $$ begin
 if jsonb_array_length(public.read_saved_comments())<>1 or public.read_saved_comments()->0->>'id'<>'62222222-2222-4222-8222-222222222222' then raise exception 'Saved moderated body leaked'; end if;
 if jsonb_array_length(public.read_post_comments('51111111-1111-4111-8111-111111111111'))<>1 then raise exception 'Moderated root descendants leaked'; end if;
 if (select count(*) from public.comments)<>1 then raise exception 'Legacy table exposes moderated descendants'; end if;
 if public.read_comment_report('81111111-1111-4111-8111-111111111111')->>'details'<>'具体问题' then raise exception 'Private receipt lost'; end if;
end $$;
select public.set_comment_interaction('61111111-1111-4111-8111-111111111111','like',false);
select public.set_comment_interaction('61111111-1111-4111-8111-111111111111','hide',false);
select public.set_comment_interaction('61111111-1111-4111-8111-111111111111','save',false);
select public.set_comment_interaction('62222222-2222-4222-8222-222222222222','save',false);
select public.set_comment_interaction('62222222-2222-4222-8222-222222222222','save',false);
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$ begin
 begin perform public.read_saved_comments(); raise exception 'Suspended saved reads'; exception when insufficient_privilege then null; end;
 begin perform public.submit_comment_report('62222222-2222-4222-8222-222222222222','82222222-2222-4222-8222-222222222222','问题'); raise exception 'Suspended reporter'; exception when insufficient_privilege then null; end;
end $$;
reset role;
savepoint paging;
select set_config('request.jwt.claim.sub','',true);
insert into public.comments(id,post_id,author_id,body,status)
 select ('90000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'51111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','分页测试','published' from generate_series(1,52) n;
insert into public.comment_saves(profile_id,comment_id,created_at)
 select '11111111-1111-4111-8111-111111111111',('90000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'2026-10-13T10:00:00Z'::timestamptz+n*interval '1 second' from generate_series(1,52) n;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
do $$ declare page jsonb; last jsonb; begin
 page:=public.read_saved_comments();
 if jsonb_array_length(page)<>51 then raise exception 'Missing look-ahead page'; end if;
 last:=page->49;
 if jsonb_array_length(public.read_saved_comments((last->>'saved_at')::timestamptz,(last->>'id')::uuid))<>2 then raise exception 'Pagination duplicated/lost rows'; end if;
end $$;
reset role;
rollback to paging;
do $$ begin
 if has_function_privilege('anon','public.submit_comment_reply(uuid,uuid,uuid,text)','execute') or has_table_privilege('authenticated','public.comment_reports','insert') then raise exception 'Excess grants'; end if;
 if has_function_privilege('anon','public.guard_comment_thread()','execute') then raise exception 'Trigger exposed'; end if;
 if (select count(*) from public.comments)<>5 or (select count(*) from public.comment_reports)<>1 then raise exception 'Unexpected rows'; end if;
end $$;
rollback;
\echo 'PASS: comment discussion permission and persistence checks rolled back'
