\set ON_ERROR_STOP on
-- EMPTY LOCAL SCRATCH DATABASE ONLY. Never run this harness on Supabase.
begin;
do $$ begin
  if to_regclass('public.profiles') is not null or exists(select 1 from pg_namespace where nspname = 'auth') then raise exception 'Refusing an application database'; end if;
end $$;
create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema public,auth to authenticated,anon;
create table public.profiles(id uuid primary key, display_name text not null, role_title text, is_public boolean not null default true, status text not null default 'active');
create publication supabase_realtime;
insert into public.profiles(id,display_name) values
  ('e1000000-0000-4000-8000-000000000001','QA A'),('e1000000-0000-4000-8000-000000000002','QA B'),('e1000000-0000-4000-8000-000000000003','QA outsider');
\ir ../supabase/migrations/202610070002_direct_messaging.sql
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ declare snapshot jsonb; first jsonb; repeated jsonb; begin
  snapshot := public.dm_thread(null,'e1000000-0000-4000-8000-000000000002');
  if snapshot->>'thread_id' is not null or not (snapshot->>'can_send')::boolean then raise exception 'Read created a thread or required follows'; end if;
  if public.dm_inbox()->'entries' <> '[]'::jsonb then raise exception 'Fake inbox'; end if;
  first := public.dm_send('e1000000-0000-4000-8000-000000000002','e2000000-0000-4000-8000-000000000001','第一条消息');
  repeated := public.dm_send('e1000000-0000-4000-8000-000000000002','e2000000-0000-4000-8000-000000000001','第一条消息');
  if first <> repeated or (select count(*) from public.dm_messages) <> 1 then raise exception 'Retry duplicated a message'; end if;
  if jsonb_array_length(public.dm_thread((first->>'thread_id')::uuid,null)->'page'->'messages') <> 1 then raise exception 'Thread persistence'; end if;
  begin perform public.dm_send('e1000000-0000-4000-8000-000000000002','e2000000-0000-4000-8000-000000000001','被替换的文字'); raise exception 'Token reuse allowed replacement'; exception when invalid_parameter_value then null; end;
  begin perform public.dm_send('e1000000-0000-4000-8000-000000000001',gen_random_uuid(),'自己'); raise exception 'Self chat allowed'; exception when insufficient_privilege then null; end;
  begin perform public.dm_send('e1000000-0000-4000-8000-000000000002',gen_random_uuid(),repeat('😀',3001)); raise exception 'Unicode limit bypass'; exception when invalid_parameter_value then null; end;
  begin insert into public.dm_messages(thread_id,sender_id,client_token,body) values((first->>'thread_id')::uuid,auth.uid(),gen_random_uuid(),'direct'); raise exception 'Direct write allowed'; exception when insufficient_privilege then null; end;
  begin update public.dm_members set last_read_seq = 999999; raise exception 'Direct read-marker write allowed'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000002',true);
do $$ declare inbox jsonb; thread uuid; first uuid; reply jsonb; report uuid; begin
  inbox := public.dm_inbox()->'entries'; thread := (inbox->0->>'thread_id')::uuid;
  first := (public.dm_thread(thread,null)->'page'->'messages'->0->>'id')::uuid;
  if (inbox->0->>'unread')::int <> 1 then raise exception 'Unread not derived'; end if;
  perform public.dm_mark_read(thread,first);
  if (public.dm_inbox()->'entries'->0->>'unread')::int <> 0 then raise exception 'Read not acknowledged'; end if;
  reply := public.dm_send('e1000000-0000-4000-8000-000000000001','e2000000-0000-4000-8000-000000000002','回复');
  if (reply->>'thread_id')::uuid <> thread then raise exception 'Reverse pair duplicated thread'; end if;
  perform public.dm_mark_read(thread,(reply->>'id')::uuid); perform public.dm_mark_read(thread,first);
  if (select last_read_seq from public.dm_members where profile_id = auth.uid()) <> (reply->>'seq')::bigint then raise exception 'Read marker moved backwards'; end if;
  report := public.dm_report(thread,first,'e3000000-0000-4000-8000-000000000001','测试举报');
  if public.dm_report(thread,first,'e3000000-0000-4000-8000-000000000001','测试举报') <> report then raise exception 'Report duplicated'; end if;
  begin perform public.dm_report(thread,(reply->>'id')::uuid,gen_random_uuid(),'自己消息'); raise exception 'Own message reported'; exception when invalid_parameter_value then null; end;
  perform public.dm_set_block('e1000000-0000-4000-8000-000000000001',true);
  if (public.dm_thread(thread,null)->>'can_send')::boolean or not (public.dm_thread(thread,null)->>'own_block')::boolean then raise exception 'Own block missing'; end if;
  begin perform public.dm_send('e1000000-0000-4000-8000-000000000001',gen_random_uuid(),'应拒绝'); raise exception 'Blocker sent'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
do $$ declare thread uuid; begin
  thread := (public.dm_inbox()->'entries'->0->>'thread_id')::uuid;
  perform public.dm_mark_read(thread,(public.dm_thread(thread,null)->'page'->'messages'->0->>'id')::uuid);
  if (public.dm_inbox()->'entries'->0->>'unread')::int <> 1 then raise exception 'An older read acknowledged a newer message'; end if;
  if (public.dm_thread(thread,null)->>'can_send')::boolean or (public.dm_thread(thread,null)->>'own_block')::boolean then raise exception 'Reciprocal safety/privacy failed'; end if;
  begin perform public.dm_send('e1000000-0000-4000-8000-000000000002',gen_random_uuid(),'应拒绝'); raise exception 'Blocked user sent'; exception when insufficient_privilege then null; end;
  -- Lost-response retry confirms the existing message without creating a new one.
  perform public.dm_send('e1000000-0000-4000-8000-000000000002','e2000000-0000-4000-8000-000000000001','第一条消息');
  if (select count(*) from public.dm_messages) <> 2 or exists(select 1 from public.dm_blocks) or exists(select 1 from public.dm_reports) then raise exception 'Blocked history, block privacy or report privacy failed'; end if;
end $$;
reset role;
-- Exercise >50 history/catch-up rows without weakening client rate checks.
insert into public.dm_messages(thread_id,sender_id,client_token,body,created_at)
select t.id,t.person_a,gen_random_uuid(),'历史 '||n,now()-interval '1 day' from public.dm_threads t cross join generate_series(1,55) n;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000002',true);
set local role authenticated;
do $$ declare thread uuid; snapshot jsonb; page jsonb; first uuid; cursor uuid; begin
  thread := (public.dm_inbox()->'entries'->0->>'thread_id')::uuid; snapshot := public.dm_thread(thread,null);
  if jsonb_array_length(snapshot->'page'->'messages') <> 50 or not (snapshot->'page'->>'has_older')::boolean then raise exception 'History cap'; end if;
  cursor := (snapshot->'page'->'messages'->0->>'id')::uuid; page := public.dm_history(thread,cursor);
  if jsonb_array_length(page->'messages') <> 7 or (page->>'has_older')::boolean then raise exception 'Older page'; end if;
  first := (page->'messages'->0->>'id')::uuid; page := public.dm_updates(thread,first);
  if jsonb_array_length(page->'messages') <> 50 or not (page->>'has_newer')::boolean then raise exception 'Catch-up cap'; end if;
  cursor := (page->'messages'->49->>'id')::uuid; page := public.dm_updates(thread,cursor);
  if jsonb_array_length(page->'messages') <> 6 or (page->>'has_newer')::boolean then raise exception 'Catch-up gap'; end if;
  perform public.dm_set_block('e1000000-0000-4000-8000-000000000001',false);
  if not (public.dm_thread(thread,null)->>'can_send')::boolean then raise exception 'Unblock failed'; end if;
end $$;
reset role;
-- Inbox continuation is not allowed to silently truncate older conversations.
insert into public.profiles(id,display_name) select md5('dm-inbox-peer-'||n)::uuid,'QA page '||n from generate_series(1,55) n;
insert into public.dm_threads(person_a,person_b)
select least('e1000000-0000-4000-8000-000000000001'::uuid,id),greatest('e1000000-0000-4000-8000-000000000001'::uuid,id) from public.profiles where display_name like 'QA page %';
insert into public.dm_members(thread_id,profile_id)
select id,person_a from public.dm_threads t where not exists(select 1 from public.dm_members m where m.thread_id=t.id)
union all select id,person_b from public.dm_threads t where not exists(select 1 from public.dm_members m where m.thread_id=t.id);
insert into public.dm_messages(thread_id,sender_id,client_token,body,created_at)
select t.id,'e1000000-0000-4000-8000-000000000001',gen_random_uuid(),'QA inbox page',now()-interval '1 day' from public.dm_threads t
where not exists(select 1 from public.dm_messages m where m.thread_id=t.id);
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ declare page jsonb; older jsonb; begin
  page := public.dm_inbox();
  older := public.dm_inbox((page->'entries'->49->>'last_seq')::bigint);
  if jsonb_array_length(page->'entries') <> 50 or not (page->>'has_older')::boolean
    or jsonb_array_length(older->'entries') <> 6 or (older->>'has_older')::boolean then raise exception 'Inbox continuation failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000003',true);
do $$ begin
  if exists(select 1 from public.dm_messages) or exists(select 1 from public.dm_members) or public.dm_inbox()->'entries' <> '[]'::jsonb then raise exception 'Outsider private data leaked'; end if;
end $$;
reset role;
do $$ declare thread uuid; message uuid; begin
  select id into thread from public.dm_threads limit 1; select id into message from public.dm_messages limit 1;
  set local role authenticated;
  begin perform public.dm_thread(thread,null); raise exception 'Outsider thread RPC'; exception when insufficient_privilege then null; end;
  begin perform public.dm_history(thread,message); raise exception 'Outsider history RPC'; exception when insufficient_privilege then null; end;
  begin perform public.dm_mark_read(thread,message); raise exception 'Outsider marker RPC'; exception when insufficient_privilege then null; end;
  begin perform public.dm_report(thread,message,gen_random_uuid(),'越权'); raise exception 'Outsider report RPC'; exception when insufficient_privilege then null; end;
  reset role;
end $$;
update public.profiles set is_public = false where id = 'e1000000-0000-4000-8000-000000000002';
set local role authenticated;
do $$ begin
  begin perform public.dm_thread(null,'e1000000-0000-4000-8000-000000000002'); raise exception 'Private new target exposed'; exception when insufficient_privilege then null; end;
  begin perform public.dm_send('e1000000-0000-4000-8000-000000000002',gen_random_uuid(),'不应发送'); raise exception 'Private first send allowed'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
do $$ begin
  if public.dm_thread(null,'e1000000-0000-4000-8000-000000000002')->>'name' <> 'momo' then raise exception 'Private profile name leaked'; end if;
end $$;
reset role;
update public.profiles set status = 'inactive' where id = 'e1000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
  if exists(select 1 from public.dm_messages) then raise exception 'Inactive reader allowed'; end if;
  begin perform public.dm_send('e1000000-0000-4000-8000-000000000002',gen_random_uuid(),'停用'); raise exception 'Inactive sender allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if has_table_privilege('anon','public.dm_messages','select') or has_table_privilege('authenticated','public.dm_messages','insert')
    or has_table_privilege('authenticated','public.dm_threads','insert')
    or has_function_privilege('anon','public.dm_send(uuid,uuid,text)','execute')
    or has_function_privilege('authenticated','public._dm_page(uuid,bigint)','execute') then raise exception 'Grant bypass'; end if;
  if (select count(*) from pg_publication_tables where pubname = 'supabase_realtime') <> 3 then raise exception 'Realtime publication missing'; end if;
end $$;
rollback;
\echo 'Direct messaging: persistence/pair reuse, retries, Unicode, private RLS/RPC, unread, pagination, blocks, reports and inactive checks passed; all data rolled back.'
