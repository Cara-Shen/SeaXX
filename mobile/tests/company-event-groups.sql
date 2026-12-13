\set ON_ERROR_STOP on
-- EMPTY LOCAL SCRATCH DATABASE ONLY. Refuse application/cloud schemas.
begin;
do $$ begin
  if to_regclass('public.profiles') is not null or exists(select 1 from pg_namespace where nspname = 'auth') then raise exception 'Refusing an application database'; end if;
end $$;
create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to authenticated, anon;
create table public.profiles(
  id uuid primary key, display_name text not null, role_title text, region text, industry text, bio text,
  expertise_summary text, avatar_path text, is_public boolean not null default true, status text not null default 'active',
  check (role_title is distinct from 'REJECTED_BY_DATABASE')
);
alter table public.profiles enable row level security;
create policy visible_profiles on public.profiles for select using ((is_public and status = 'active') or id = auth.uid());
grant select on public.profiles to anon, authenticated;
create table public.events(id uuid primary key, title text not null, created_by uuid not null references public.profiles(id), status text not null);
create publication supabase_realtime;
insert into public.profiles(id, display_name) values
('e1000000-0000-4000-8000-000000000001', 'Organizer'),
('e1000000-0000-4000-8000-000000000002', 'Member'),
('e1000000-0000-4000-8000-000000000003', 'Outsider');
insert into public.events values
('e2000000-0000-4000-8000-000000000001', 'Activity One', 'e1000000-0000-4000-8000-000000000001', 'published'),
('e2000000-0000-4000-8000-000000000002', 'Activity Two', 'e1000000-0000-4000-8000-000000000001', 'published'),
('e2000000-0000-4000-8000-000000000003', 'Draft', 'e1000000-0000-4000-8000-000000000001', 'draft');
\ir ../supabase/migrations/202610090002_profile_company.sql
\ir ../supabase/migrations/202610070002_direct_messaging.sql
\ir ../supabase/migrations/202610090003_event_groups.sql

select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000001', true);
set local role authenticated;
do $$ declare row jsonb; begin
  row := public.update_profile_with_company('{"displayName":"Organizer","companyName":"  SeaXX  ","companyPublic":false,"status":"suspended","id":"e1000000-0000-4000-8000-000000000003","is_public":false}');
  if row->>'company_name' <> 'SeaXX' or row->>'id' <> auth.uid()::text then raise exception 'Canonical company save failed'; end if;
  if (select status <> 'active' or not is_public from public.profiles where id = auth.uid()) then raise exception 'Protected profile fields changed'; end if;
  if public.profile_company(auth.uid())->>'name' <> 'SeaXX' then raise exception 'Owner lost private company'; end if;
  begin insert into public.profile_company_details values(auth.uid(), 'bypass', true); raise exception 'Direct company write allowed'; exception when insufficient_privilege then null; end;
  begin perform public.update_profile_with_company(jsonb_build_object('displayName','Changed','companyName',repeat('😀',121))); raise exception 'Company limit failed'; exception when invalid_parameter_value then null; end;
  if (select display_name from public.profiles where id = auth.uid()) <> 'Organizer' then raise exception 'Invalid company partially saved'; end if;
  begin perform public.update_profile_with_company('{"displayName":"Changed","roleTitle":"REJECTED_BY_DATABASE","companyName":"Changed"}'); raise exception 'Atomic failure missing'; exception when check_violation then null; end;
  if public.profile_company(auth.uid())->>'name' <> 'SeaXX' then raise exception 'Failed profile save changed company'; end if;
end $$;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000002', true);
do $$ begin
  if public.profile_company('e1000000-0000-4000-8000-000000000001')->>'name' <> '' or (select count(*) from public.profile_company_details) <> 0 then raise exception 'Private company leaked to peer'; end if;
end $$;
reset role;
update public.profile_company_details set is_public = true;
set local role anon;
do $$ begin
  if public.profile_company('e1000000-0000-4000-8000-000000000001')->>'name' <> 'SeaXX' then raise exception 'Public company unavailable'; end if;
  begin perform public.update_profile_with_company('{}'); raise exception 'Anonymous profile write'; exception when insufficient_privilege then null; end;
  begin select count(*) from public.profile_company_details; raise exception 'Anonymous raw company read'; exception when insufficient_privilege then null; end;
  begin perform public.event_group_snapshot('e2000000-0000-4000-8000-000000000001'); raise exception 'Anonymous group RPC'; exception when insufficient_privilege then null; end;
  begin select count(*) from public.event_group_messages; raise exception 'Anonymous group history'; exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.profiles set is_public = false where id = 'e1000000-0000-4000-8000-000000000001';
set local role anon;
do $$ begin
  if public.profile_company('e1000000-0000-4000-8000-000000000001')->>'name' <> '' then raise exception 'Private profile company leaked'; end if;
end $$;
reset role;
update public.profiles set is_public = true;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000001', true);
do $$ begin
  perform public.update_profile_with_company(jsonb_build_object('displayName','Organizer','companyName',repeat('😀',120),'companyPublic',true));
  perform public.update_profile_with_company('{"displayName":"Organizer","companyName":" ","companyPublic":true}');
  if public.profile_company(auth.uid())->>'name' <> '' or (public.profile_company(auth.uid())->>'is_public')::boolean then raise exception 'Blank company stays public'; end if;
  if (public.event_group_snapshot('e2000000-0000-4000-8000-000000000001')->>'enabled')::boolean then raise exception 'Read enabled group'; end if;
  begin perform public.event_group_action('e2000000-0000-4000-8000-000000000003','enable'); raise exception 'Draft group enabled'; exception when insufficient_privilege then null; end;
  perform public.event_group_action('e2000000-0000-4000-8000-000000000001','enable');
  perform public.event_group_action('e2000000-0000-4000-8000-000000000001','enable');
  perform public.event_group_action('e2000000-0000-4000-8000-000000000002','enable');
  if (select count(*) from public.event_groups) <> 2 or (select count(*) from public.event_group_members) <> 2 then raise exception 'Enable duplicated rows'; end if;
end $$;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000003', true);
do $$ declare snapshot jsonb; begin
  snapshot := public.event_group_snapshot('e2000000-0000-4000-8000-000000000001');
  if snapshot->'page'->'messages' <> '[]'::jsonb or (select count(*) from public.event_group_members) <> 0 then raise exception 'Outsider history/member leakage'; end if;
  begin perform public.event_group_member_page('e2000000-0000-4000-8000-000000000001'); raise exception 'Outsider member RPC'; exception when insufficient_privilege then null; end;
  begin perform public.event_group_action('e2000000-0000-4000-8000-000000000001','enable'); raise exception 'Non-organizer enabled'; exception when insufficient_privilege then null; end;
  begin perform public.event_group_action('e2000000-0000-4000-8000-000000000001','send','{"token":"e3000000-0000-4000-8000-000000000001","body":"Denied"}'); raise exception 'Outsider sent'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000002', true);
do $$ declare first jsonb; report jsonb; begin
  perform public.dm_set_block('e1000000-0000-4000-8000-000000000001',true);
  if (public.dm_thread(null,'e1000000-0000-4000-8000-000000000001')->>'can_send')::boolean then raise exception 'Direct block not active'; end if;
  perform public.event_group_action('e2000000-0000-4000-8000-000000000001','join');
  perform public.event_group_action('e2000000-0000-4000-8000-000000000001','join');
  if jsonb_array_length(public.event_group_member_page('e2000000-0000-4000-8000-000000000001')->'members') <> 2 then raise exception 'Join duplicate/member read failed'; end if;
  first := public.event_group_action('e2000000-0000-4000-8000-000000000001','send','{"token":"e3000000-0000-4000-8000-000000000001","body":"Hello group"}');
  if public.event_group_action('e2000000-0000-4000-8000-000000000001','send','{"token":"e3000000-0000-4000-8000-000000000001","body":"Hello group"}') <> first then raise exception 'Send retry duplicated'; end if;
  begin perform public.event_group_action('e2000000-0000-4000-8000-000000000001','send','{"token":"e3000000-0000-4000-8000-000000000001","body":"Changed"}'); raise exception 'Intent replacement allowed'; exception when invalid_parameter_value then null; end;
  begin perform public.event_group_action('e2000000-0000-4000-8000-000000000001','send',jsonb_build_object('token',gen_random_uuid(),'body',repeat('😀',3001))); raise exception 'Unicode message limit bypass'; exception when invalid_parameter_value then null; end;
  begin perform public.event_group_action('e2000000-0000-4000-8000-000000000001','remove','{"profile_id":"e1000000-0000-4000-8000-000000000001"}'); raise exception 'Non-owner removed organizer'; exception when insufficient_privilege then null; end;
  begin insert into public.event_group_messages(event_id,sender_id,client_token,body) values('e2000000-0000-4000-8000-000000000001',auth.uid(),gen_random_uuid(),'direct'); raise exception 'Direct message write'; exception when insufficient_privilege then null; end;
  begin update public.event_group_members set status = 'active'; raise exception 'Direct membership write'; exception when insufficient_privilege then null; end;
  begin select last_read_seq from public.event_group_members; raise exception 'Raw read cursor leaked'; exception when insufficient_privilege then null; end;
  report := public.event_group_action('e2000000-0000-4000-8000-000000000001','report','{"token":"e4000000-0000-4000-8000-000000000001","reason":"QA safety report"}');
  if public.event_group_action('e2000000-0000-4000-8000-000000000001','report','{"token":"e4000000-0000-4000-8000-000000000001","reason":"QA safety report"}') <> report then raise exception 'Report duplicate'; end if;
  begin perform public.event_group_action('e2000000-0000-4000-8000-000000000001','report',jsonb_build_object('token',gen_random_uuid(),'reason','own','message_id',first->>'id')); raise exception 'Own message reported'; exception when invalid_parameter_value then null; end;
  perform public.event_group_action('e2000000-0000-4000-8000-000000000001','leave');
  if (select count(*) from public.event_group_messages) <> 0 or (select count(*) from public.event_group_members) <> 0 then raise exception 'Leave did not revoke raw read'; end if;
  if public.event_group_snapshot('e2000000-0000-4000-8000-000000000001')->'page'->'messages' <> '[]'::jsonb then raise exception 'Left snapshot leaked'; end if;
  begin perform public.event_group_action('e2000000-0000-4000-8000-000000000001','read',jsonb_build_object('message_id',first->>'id')); raise exception 'Left read acknowledged'; exception when insufficient_privilege then null; end;
  perform public.event_group_action('e2000000-0000-4000-8000-000000000001','join');
  if (select count(*) from public.event_group_messages) <> 1 then raise exception 'Rejoin history lost'; end if;
  if not (public.dm_thread(null,'e1000000-0000-4000-8000-000000000001')->>'own_block')::boolean then raise exception 'Group operations changed direct block'; end if;
end $$;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000001', true);
do $$ begin
  if (select count(*) from public.event_group_reports) <> 0 then raise exception 'Organizer reads others reports'; end if;
  if (public.event_group_inbox()->'entries'->1->>'unread')::int <> 1 then raise exception 'Unread count wrong'; end if;
  perform public.event_group_action('e2000000-0000-4000-8000-000000000001','remove','{"profile_id":"e1000000-0000-4000-8000-000000000002"}');
end $$;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000002', true);
do $$ begin
  if public.event_group_snapshot('e2000000-0000-4000-8000-000000000001')->>'membership' <> 'removed' then raise exception 'Removal missing'; end if;
  if (select count(*) from public.event_group_messages) <> 0 then raise exception 'Removed member reads messages'; end if;
  begin perform public.event_group_action('e2000000-0000-4000-8000-000000000001','join'); raise exception 'Removed member rejoined'; exception when insufficient_privilege then null; end;
  begin perform public.event_group_action('e2000000-0000-4000-8000-000000000001','send','{"token":"e3000000-0000-4000-8000-000000000001","body":"Hello group"}'); raise exception 'Removed retry bypassed permission'; exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Seed history/membership pagination independently from the send rate guard.
insert into public.event_group_messages(event_id,sender_id,client_token,body)
select 'e2000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000003',gen_random_uuid(),'history ' || n from generate_series(1,115) n;
insert into public.profiles(id,display_name) select ('f1000000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid,'Paged '||n from generate_series(1,60) n;
insert into public.event_group_members(event_id,profile_id) select 'e2000000-0000-4000-8000-000000000001', id from public.profiles where id::text like 'f100%';
insert into public.events(id,title,created_by,status) select ('f2000000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid,'Paged event '||n,'e1000000-0000-4000-8000-000000000001','published' from generate_series(1,60) n;
insert into public.event_groups(event_id) select id from public.events where id::text like 'f200%';
insert into public.event_group_members(event_id,profile_id) select id,'e1000000-0000-4000-8000-000000000001' from public.events where id::text like 'f200%';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'e1000000-0000-4000-8000-000000000001', true);
do $$ declare snapshot jsonb; older jsonb; updates jsonb; first uuid; latest uuid; page jsonb; begin
  snapshot := public.event_group_snapshot('e2000000-0000-4000-8000-000000000001');
  if jsonb_array_length(snapshot->'page'->'messages') <> 50 or not (snapshot->'page'->>'has_older')::boolean then raise exception 'History not bounded'; end if;
  latest := (snapshot->'page'->'messages'->-1->>'id')::uuid;
  older := public.event_group_snapshot('e2000000-0000-4000-8000-000000000001',(snapshot->'page'->'messages'->0->>'id')::uuid);
  older := public.event_group_snapshot('e2000000-0000-4000-8000-000000000001',(older->'page'->'messages'->0->>'id')::uuid);
  if jsonb_array_length(older->'page'->'messages') <> 16 or (older->'page'->>'has_older')::boolean then raise exception 'Older history cursor failed'; end if;
  first := (older->'page'->'messages'->0->>'id')::uuid;
  updates := public.event_group_snapshot('e2000000-0000-4000-8000-000000000001',null,first);
  if jsonb_array_length(updates->'page'->'messages') <> 50 or not (updates->>'has_newer')::boolean then raise exception 'Catchup first page failed'; end if;
  updates := public.event_group_snapshot('e2000000-0000-4000-8000-000000000001',null,(updates->'page'->'messages'->-1->>'id')::uuid);
  updates := public.event_group_snapshot('e2000000-0000-4000-8000-000000000001',null,(updates->'page'->'messages'->-1->>'id')::uuid);
  if jsonb_array_length(updates->'page'->'messages') <> 15 or (updates->>'has_newer')::boolean then raise exception 'Catchup gap'; end if;
  perform public.event_group_action('e2000000-0000-4000-8000-000000000001','read',jsonb_build_object('message_id',latest));
  perform public.event_group_action('e2000000-0000-4000-8000-000000000001','read',jsonb_build_object('message_id',first));
  page := public.event_group_inbox('f2000000-0000-4000-8000-000000000001');
  if (page->'entries'->1->>'unread')::int <> 0 then raise exception 'Read marker regressed'; end if;
  page := public.event_group_member_page('e2000000-0000-4000-8000-000000000001');
  if jsonb_array_length(page->'members') <> 50 or not (page->>'has_more')::boolean then raise exception 'Member paging missing'; end if;
  page := public.event_group_member_page('e2000000-0000-4000-8000-000000000001',(page->'members'->-1->>'profile_id')::uuid);
  if jsonb_array_length(page->'members') <> 11 or (page->>'has_more')::boolean then raise exception 'Member last page failed'; end if;
  page := public.event_group_inbox();
  if jsonb_array_length(page->'entries') <> 50 or not (page->>'has_more')::boolean then raise exception 'Inbox paging missing'; end if;
  page := public.event_group_inbox((page->'entries'->-1->>'event_id')::uuid);
  if jsonb_array_length(page->'entries') <> 12 or (page->>'has_more')::boolean then raise exception 'Inbox last page failed'; end if;
  begin perform public.event_group_snapshot('e2000000-0000-4000-8000-000000000002',first); raise exception 'Foreign cursor accepted'; exception when invalid_parameter_value then null; end;
  perform public.event_group_action('e2000000-0000-4000-8000-000000000002','join');
  perform public.event_group_action('e2000000-0000-4000-8000-000000000002','send','{"token":"e3000000-0000-4000-8000-000000000009","body":"Owner message"}');
  begin perform public.event_group_action('e2000000-0000-4000-8000-000000000001','send','{"token":"e3000000-0000-4000-8000-000000000009","body":"Owner message"}'); raise exception 'Cross-group intent accepted'; exception when invalid_parameter_value then null; end;
  for i in 1..29 loop perform public.event_group_action('e2000000-0000-4000-8000-000000000002','send',jsonb_build_object('token',gen_random_uuid(),'body','rate '||i)); end loop;
  begin perform public.event_group_action('e2000000-0000-4000-8000-000000000002','send',jsonb_build_object('token',gen_random_uuid(),'body','rate exceeded')); raise exception 'Rate guard bypassed' using errcode = '22023'; exception when raise_exception then null; end;
  perform public.event_group_action('e2000000-0000-4000-8000-000000000002','send','{"token":"e3000000-0000-4000-8000-000000000009","body":"Owner message"}');
end $$;
reset role;
update public.events set status = 'draft' where id = 'e2000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
  if (select count(*) from public.event_group_messages where event_id = 'e2000000-0000-4000-8000-000000000001') <> 0 then raise exception 'Unpublished event leaked group history'; end if;
  begin perform public.event_group_snapshot('e2000000-0000-4000-8000-000000000001'); raise exception 'Unpublished group RPC'; exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.profiles set status = 'suspended' where id = 'e1000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
  begin perform public.update_profile_with_company('{"displayName":"Forbidden"}'); raise exception 'Inactive company write'; exception when insufficient_privilege then null; end;
  begin perform public.event_group_action('e2000000-0000-4000-8000-000000000002','join'); raise exception 'Inactive member joined'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if exists(select 1 from pg_proc where proname in ('profile_company','update_profile_with_company','event_group_access','event_group_action','event_group_snapshot','event_group_member_page','event_group_inbox') and (not prosecdef or not ('search_path=""' = any(proconfig)))) then raise exception 'Unsafe function boundary'; end if;
end $$;
rollback;
\echo 'PASS: company visibility/atomic save; group membership, RLS, retries, reports, pagination and revocation. All scratch changes rolled back.'
