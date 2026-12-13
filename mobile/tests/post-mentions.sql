\set ON_ERROR_STOP on
-- ACTIVITY_FIXTURE
alter table auth.users add column email text,add column raw_app_meta_data jsonb default '{}';
insert into auth.users(id,email) select id,id||'@fixture.invalid' from public.profiles;
alter table public.profiles add column role_title text,add column region text,add column account_number text;
update public.profiles set account_number='0000001';
create table public.events(id uuid primary key,created_by uuid,status text);
alter table public.posts add column body text default '原有正文',add column published_at timestamptz default now(),add column primary_topic_code text default 'operations',add column event_id uuid references public.events;
alter table public.posts enable row level security;
create policy post_read on public.posts for select using(status='published' or author_id=auth.uid());
create policy post_write on public.posts for update to authenticated using(author_id=auth.uid()) with check(author_id=auth.uid());
grant select,update on public.posts to authenticated;
grant select on public.profiles to authenticated;
create table public.dm_blocks(blocker_id uuid,target_id uuid,primary key(blocker_id,target_id));
create table public.topics(code text primary key,is_active boolean);
create table public.tags(id uuid primary key default gen_random_uuid(),slug text unique,label text,dimension text constraint tags_dimension_check check(dimension in('function')),is_active boolean default true,created_at timestamptz default now());
create table public.post_tags(post_id uuid references public.posts,tag_id uuid references public.tags,primary key(post_id,tag_id));
insert into public.topics values('operations',true);
grant select on public.topics,public.tags,public.post_tags to authenticated;
\ir ../supabase/migrations/202610050001_owned_post_taxonomy.sql
\ir ../supabase/migrations/202610070001_custom_post_tags.sql
\ir ../supabase/migrations/202611160002_post_cover_text.sql
insert into public.profiles(id,status,is_public,display_name) values
('55555555-5555-4555-8555-555555555555','active',true,'Blocked'),
('66666666-6666-4666-8666-666666666666','active',true,'Blocked reverse'),
('77777777-7777-4777-8777-777777777777','active',true,'New peer'),
('88888888-8888-4888-8888-888888888888','active',true,'Seed');
insert into auth.users(id,email,raw_app_meta_data) select id,id||'@fixture.invalid',case when display_name='Seed' then '{"seaxx_seed":true}'::jsonb else '{}'::jsonb end from public.profiles where display_name in('Blocked','Blocked reverse','New peer','Seed');
insert into public.profile_follows values
('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',now()),
('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222',now());
insert into public.dm_blocks values('22222222-2222-4222-8222-222222222222','55555555-5555-4555-8555-555555555555'),('66666666-6666-4666-8666-666666666666','22222222-2222-4222-8222-222222222222');
update public.posts set title='原有帖子标题',body='旧版[@甲](seaxx://person/11111111-1111-4111-8111-111111111111)';
-- MENTIONS_ACTIVATION
do $$ begin
 if (select count(*) from public.post_mentions)<>0 then raise exception 'Historical backfill';end if;
 if has_table_privilege('authenticated','public.post_mentions','select') or has_table_privilege('authenticated','public.post_mentions','insert') or has_function_privilege('authenticated','public.record_post_mentions(uuid,uuid[])','execute') then raise exception 'Raw privilege exposed';end if;
 if public.post_person_mentions(E'[@甲](seaxx://person/11111111-1111-4111-8111-111111111111) `[@乙](seaxx://person/22222222-2222-4222-8222-222222222222)`\n```\n[@私](seaxx://person/33333333-3333-4333-8333-333333333333)\n```')<>array['11111111-1111-4111-8111-111111111111']::uuid[] then raise exception 'Parser/code parity failed';end if;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
set local role authenticated;
do $$ begin
 begin perform public.record_post_mentions('51111111-1111-4111-8111-111111111111');raise exception 'Private writer callable';exception when insufficient_privilege then null;end;
 begin perform 1 from public.post_mentions;raise exception 'Raw delivery table readable';exception when insufficient_privilege then null;end;
 if (select id from public.post_mention_candidates('') limit 1)<>'11111111-1111-4111-8111-111111111111'::uuid then raise exception 'Mutual priority missing';end if;
 if (select count(*) from public.post_mention_candidates(''))<>2 then raise exception 'Private/inactive/block/self/seed leaked';end if;
 if (select count(*) from public.post_mention_candidates('New'))<>1 then raise exception 'Name filter broken';end if;
 begin perform public.post_mention_candidates(repeat('a',41));raise exception 'Long query accepted';exception when invalid_parameter_value then null;end;
 begin perform public.publish_owned_post_mentions('53333333-3333-4333-8333-333333333333');raise exception 'Peer published';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role anon;
do $$ begin begin perform public.post_mentions_version();raise exception 'Anonymous protocol available';exception when insufficient_privilege then null;end;end $$;
reset role;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
set local role authenticated;
do $$ begin begin perform public.post_mention_candidates('');raise exception 'Inactive reader accepted';exception when insufficient_privilege then null;end;end $$;
reset role;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
set local role authenticated;
-- Old APIs/direct writes remain non-notifying; unrelated edits do not backfill.
update public.posts set body=body||' 旧客户端正文调整' where id='51111111-1111-4111-8111-111111111111';
select public.edit_owned_post_mentions('51111111-1111-4111-8111-111111111111','仅修改标题测试','旧版[@甲](seaxx://person/11111111-1111-4111-8111-111111111111) 旧客户端正文调整');
reset role;
do $$ begin if (select count(*) from public.post_mentions)<>0 then raise exception 'Legacy edit notified';end if;end $$;
insert into public.posts(id,author_id,status,title,body) values('54444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222','draft','新版本发布测试','[@甲](seaxx://person/11111111-1111-4111-8111-111111111111) [@甲2](seaxx://person/11111111-1111-4111-8111-111111111111) [@私](seaxx://person/33333333-3333-4333-8333-333333333333) [@停](seaxx://person/44444444-4444-4444-8444-444444444444) [@拉黑](seaxx://person/55555555-5555-4555-8555-555555555555) [@反向](seaxx://person/66666666-6666-4666-8666-666666666666) [@示例](seaxx://person/88888888-8888-4888-8888-888888888888) [@本人](seaxx://person/22222222-2222-4222-8222-222222222222)');
set local role authenticated;
select public.publish_owned_post_mentions('54444444-4444-4444-8444-444444444444');
select public.publish_owned_post_mentions('54444444-4444-4444-8444-444444444444');
reset role;
do $$ begin if (select count(*) from public.post_mentions)<>1 then raise exception 'Delivery filters/dedup failed';end if;end $$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
do $$ begin
 if (select count(*) from public.activity_inbox_v2('discussion') where kind='mention')<>1 then raise exception 'Own mention absent';end if;
 if (select body from public.activity_inbox_v2('discussion') where kind='mention') is not null then raise exception 'Unexpected body snapshot';end if;
 if not(public.activity_inbox_summary_v2() ? 'discussion') then raise exception 'Summary absent';end if;
 begin perform public.edit_owned_post_mentions('54444444-4444-4444-8444-444444444444','越权修改测试','越权修改正文');raise exception 'Peer edit';exception when insufficient_privilege then null;end;
end $$;
reset role;
update public.posts set status='removed' where id='54444444-4444-4444-8444-444444444444';
set local role authenticated;
do $$ begin if exists(select 1 from public.activity_inbox_v2('discussion') where kind='mention') then raise exception 'Removed post leaked';end if;end $$;
reset role;
update public.posts set status='published' where id='54444444-4444-4444-8444-444444444444';
insert into public.dm_blocks values('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');
set local role authenticated;
do $$ begin if exists(select 1 from public.activity_inbox_v2('discussion') where kind='mention') then raise exception 'Block ignored';end if;end $$;
reset role;
delete from public.dm_blocks where blocker_id=auth.uid();
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
set local role authenticated;
select public.edit_owned_post_mentions('54444444-4444-4444-8444-444444444444','编辑后的帖子标题','移除全部提及');
reset role;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
do $$ begin if exists(select 1 from public.activity_inbox_v2('discussion') where kind='mention') then raise exception 'Removed mention remained';end if;end $$;
reset role;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
set local role authenticated;
select public.edit_owned_post_mentions('54444444-4444-4444-8444-444444444444','编辑后的帖子标题','再次[@甲](seaxx://person/11111111-1111-4111-8111-111111111111) 新增[@同行](seaxx://person/77777777-7777-4777-8777-777777777777)');
reset role;
do $$ begin if (select count(*) from public.post_mentions)<>2 then raise exception 'Re-add duplicated or new target missing';end if;end $$;
-- Invalid copy rolls back all text/notification changes in the edit transaction.
set local role authenticated;
do $$ begin begin perform public.edit_owned_post_mentions('54444444-4444-4444-8444-444444444444','不应修改的标题','不应修改的正文',null,null,null,true,repeat('字',81));raise exception 'Invalid copy accepted';exception when invalid_parameter_value then null;end;end $$;
reset role;
do $$ begin if (select title from public.posts where id='54444444-4444-4444-8444-444444444444')<>'编辑后的帖子标题' then raise exception 'Partial edit committed';end if;end $$;
insert into public.events values('99999999-9999-4999-8999-999999999999','22222222-2222-4222-8222-222222222222','draft');
insert into public.posts(id,author_id,status,title,body,event_id) values('59999999-9999-4999-8999-999999999999','22222222-2222-4222-8222-222222222222','draft','活动发布原子测试','活动邀请[@甲](seaxx://person/11111111-1111-4111-8111-111111111111)','99999999-9999-4999-8999-999999999999');
set local role authenticated;
select public.publish_owned_post_mentions('59999999-9999-4999-8999-999999999999');
reset role;
do $$ begin if (select status from public.events where id='99999999-9999-4999-8999-999999999999')<>'published' or (select status from public.posts where id='59999999-9999-4999-8999-999999999999')<>'published' then raise exception 'Partial event publication';end if;end $$;
-- Same-time cursor ties still page without duplicates across comments and mentions.
insert into public.posts(id,author_id,status,title,body) select md5('mention-page-'||n)::uuid,'22222222-2222-4222-8222-222222222222','draft','分页提及测试','[@甲](seaxx://person/11111111-1111-4111-8111-111111111111)' from generate_series(1,35) n;
set local role authenticated;
select public.publish_owned_post_mentions(md5('mention-page-'||n)::uuid) from generate_series(1,35)n;
reset role;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
do $$ declare first_keys text[];tail_at timestamptz;tail_key text;begin
 select array_agg(item_key) into first_keys from public.activity_inbox_v2('discussion');
 if cardinality(first_keys)<>30 then raise exception 'Page cap';end if;
 select occurred_at,item_key into tail_at,tail_key from public.activity_inbox_v2('discussion') offset 29 limit 1;
 if exists(select 1 from public.activity_inbox_v2('discussion',tail_at,tail_key) where item_key=any(first_keys)) then raise exception 'Cursor duplicate';end if;
 if not exists(select 1 from public.activity_inbox_v2('discussion',tail_at,tail_key)) then raise exception 'Next page absent';end if;
end $$;
reset role;
-- REPLAY_CHECK
rollback;
\echo 'Post mentions local: parser, mutual/filter privacy, atomic publish/edit/event, legacy no-backfill, dedup, visibility, paging and guards PASS (rolled back)'
