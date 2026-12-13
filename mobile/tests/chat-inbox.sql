\set ON_ERROR_STOP on
begin;
do $$ begin if to_regclass('public.profiles') is not null or exists(select 1 from pg_namespace where nspname='auth') then raise exception 'Refusing application database'; end if; end $$;
create role anon; create role authenticated;
create schema auth; create schema storage;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema public,auth to anon,authenticated;
create table auth.users(id uuid); create table auth.identities(id uuid); create table auth.sessions(id uuid);
create table storage.objects(id uuid); create table storage.buckets(id text);
create table public.profiles(id uuid primary key,display_name text,status text default 'active',is_public boolean default true,role_title text);
create table public.events(id uuid primary key,title text,created_by uuid references public.profiles,status text default 'published');
grant select on public.profiles to authenticated;
create publication supabase_realtime;
insert into public.profiles(id,display_name) select ('e1000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'本机用户'||n from generate_series(1,4) n;
\ir ../supabase/migrations/202610070002_direct_messaging.sql
\ir ../supabase/migrations/202610090003_event_groups.sql
insert into public.dm_threads(id,person_a,person_b) values
('e2000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000002'),
('e2000000-0000-4000-8000-000000000002','e1000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000003');
insert into public.dm_members(thread_id,profile_id) select id,person_a from public.dm_threads union all select id,person_b from public.dm_threads;
insert into public.dm_messages(thread_id,sender_id,client_token,body,created_at) select 'e2000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000002',gen_random_uuid(),'原私聊'||n,'2026-10-15T10:00:00Z' from generate_series(1,5) n;
insert into public.dm_messages(thread_id,sender_id,client_token,body,created_at) values('e2000000-0000-4000-8000-000000000002','e1000000-0000-4000-8000-000000000003',gen_random_uuid(),'较早的聊天','2026-10-14T10:00:00Z');
insert into public.events(id,title,created_by) select ('e3000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'本机活动'||n,'e1000000-0000-4000-8000-000000000001' from generate_series(1,35)n;
insert into public.event_groups(event_id,created_at) select id,'2026-10-15T12:00:00Z' from public.events;
insert into public.event_group_members(event_id,profile_id) select id,'e1000000-0000-4000-8000-000000000001'::uuid from public.events union all select id,'e1000000-0000-4000-8000-000000000002'::uuid from public.events;
insert into public.event_group_messages(event_id,sender_id,client_token,body) select 'e3000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000002',gen_random_uuid(),'原群消息'||n from generate_series(1,3)n;
\ir ../supabase/migrations/202610150003_chat_inbox_controls.sql
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ declare first jsonb; second jsonb; state jsonb; begin
 first:=public.chat_inbox(); second:=public.chat_inbox('all',first->'cursor');
 if jsonb_array_length(first->'entries')<>30 or jsonb_array_length(second->'entries')<>7 then raise exception 'Bounded pagination'; end if;
 if exists(select 1 from jsonb_array_elements(first->'entries')a join jsonb_array_elements(second->'entries')b on a->>'id'=b->>'id') then raise exception 'Tied cursor duplicated'; end if;
 if jsonb_array_length(public.chat_inbox('direct')->'entries')<>2 or not(public.chat_inbox('groups')->>'has_more')::boolean then raise exception 'Type filters'; end if;
 state:=public.chat_manage('direct','e2000000-0000-4000-8000-000000000002','pin');
 if not(state->>'pinned')::boolean or public.chat_inbox()->'entries'->0->>'id'<>'e2000000-0000-4000-8000-000000000002' then raise exception 'Old direct not pinned above group'; end if;
 perform public.chat_manage('direct','e2000000-0000-4000-8000-000000000002','unpin');
 if (public.chat_preference('direct','e2000000-0000-4000-8000-000000000002')->>'pinned')::boolean then raise exception 'Unpin'; end if;
 begin perform public.chat_manage('direct','e2000000-0000-4000-8000-000000000001','clear',999); raise exception 'Future clear accepted'; exception when invalid_parameter_value then null; end;
 perform public.chat_manage('direct','e2000000-0000-4000-8000-000000000001','clear',5);
 if jsonb_array_length(public.dm_thread('e2000000-0000-4000-8000-000000000001')->'page'->'messages')<>0 or (select count(*) from public.dm_messages where thread_id='e2000000-0000-4000-8000-000000000001')<>0 then raise exception 'Cleared direct history leaked'; end if;
 if exists(select 1 from jsonb_array_elements(public.dm_inbox()->'entries')x where x->>'thread_id'='e2000000-0000-4000-8000-000000000001') then raise exception 'Legacy inbox resurrected clear'; end if;
 perform public.chat_manage('group','e3000000-0000-4000-8000-000000000001','clear',3);
 perform public.chat_manage('group','e3000000-0000-4000-8000-000000000002','clear',0);
 if jsonb_array_length(public.event_group_snapshot('e3000000-0000-4000-8000-000000000001')->'page'->'messages')<>0 or (select count(*) from public.event_group_messages)<>0 then raise exception 'Cleared group history leaked'; end if;
 if exists(select 1 from jsonb_array_elements(public.event_group_inbox()->'entries')x where x->>'event_id' in('e3000000-0000-4000-8000-000000000001','e3000000-0000-4000-8000-000000000002')) then raise exception 'Legacy group resurrected clear'; end if;
 if (public.event_group_snapshot('e3000000-0000-4000-8000-000000000001')->>'membership')<>'active' then raise exception 'Clear left group'; end if;
 begin update public.chat_preferences set pinned=true; raise exception 'Direct update granted'; exception when insufficient_privilege then null; end;
 begin perform public.chat_inbox_rows(); raise exception 'Private helper granted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000002',true);
do $$ begin
 if (select count(*) from public.chat_preferences)<>0 then raise exception 'Peer preferences leaked'; end if;
 if jsonb_array_length(public.dm_thread('e2000000-0000-4000-8000-000000000001')->'page'->'messages')<>5 or jsonb_array_length(public.event_group_snapshot('e3000000-0000-4000-8000-000000000001')->'page'->'messages')<>3 then raise exception 'Peer history changed'; end if;
 perform public.dm_send('e1000000-0000-4000-8000-000000000001',gen_random_uuid(),'删除后新消息');
 perform public.event_group_action('e3000000-0000-4000-8000-000000000001','send',jsonb_build_object('token',gen_random_uuid(),'body','删除后群新消息'));
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
do $$ declare data jsonb; begin
 -- Repeating the original clear does not delete messages sent afterwards.
 perform public.chat_manage('direct','e2000000-0000-4000-8000-000000000001','clear',5);
 perform public.chat_manage('group','e3000000-0000-4000-8000-000000000001','clear',3);
 data:=public.chat_inbox('direct');
 if jsonb_array_length(data->'entries')<>2 or data->'entries'->0->>'unread'<>'1' then raise exception 'New direct/unread missing'; end if;
 if jsonb_array_length(public.dm_thread('e2000000-0000-4000-8000-000000000001')->'page'->'messages')<>1 or jsonb_array_length(public.event_group_snapshot('e3000000-0000-4000-8000-000000000001')->'page'->'messages')<>1 then raise exception 'New history or safe retry failed'; end if;
 if exists(select 1 from jsonb_array_elements(public.chat_inbox('groups')->'entries')x where x->>'id'='e3000000-0000-4000-8000-000000000001' and x->>'unread'<>'1') then raise exception 'New group unread'; end if;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000004',true);
do $$ begin
 if jsonb_array_length(public.chat_inbox()->'entries')<>0 then raise exception 'Outsider inbox leaked'; end if;
 begin perform public.chat_manage('direct','e2000000-0000-4000-8000-000000000001','pin'); raise exception 'Outsider management'; exception when insufficient_privilege then null; end;
 begin perform public.chat_manage('group','e3000000-0000-4000-8000-000000000001','clear',4); raise exception 'Nonmember management'; exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.profiles set status='suspended' where id='e1000000-0000-4000-8000-000000000001';
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ begin begin perform public.chat_inbox(); raise exception 'Inactive inbox'; exception when insufficient_privilege then null; end; end $$;
reset role;
set local role anon;
do $$ begin begin perform public.chat_inbox(); raise exception 'Anonymous inbox'; exception when insufficient_privilege then null; end; end $$;
reset role;
do $$ begin if (select count(*) from public.dm_messages)<>7 or (select count(*) from public.event_group_messages)<>4 or (select count(*) from public.event_group_members where status='active')<>70 then raise exception 'Original data/membership removed'; end if; end $$;
rollback;
\echo 'Chat controls: guarded activation / pin-unpin / both types / tied paging / private clear / raw RLS / peer preservation / new messages / exact repeat / grants PASS (local rollback only)'
