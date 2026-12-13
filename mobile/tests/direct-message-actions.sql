-- Appended to the fresh local inbox fixture, never a hosted database.
reset role;
update public.profiles set status='active';
alter table storage.buckets add column name text,add column public boolean default false,add column file_size_limit bigint,add column allowed_mime_types text[];
alter table storage.objects add column bucket_id text,add column name text,add column metadata jsonb;
alter table storage.objects enable row level security;
create function storage.foldername(value text) returns text[] language sql immutable as $$select (string_to_array(value,'/'))[1:array_length(string_to_array(value,'/'),1)-1]$$;
grant usage on schema storage to authenticated;
grant select on storage.objects to authenticated;
create table public.posts(id uuid primary key,author_id uuid references public.profiles,status text,published_at timestamptz);
create table public.comments(id uuid primary key,post_id uuid references public.posts,status text);
create function public.comment_visible(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.comments where id=p_id and status='published')$$;
create table public.profile_follows(follower_id uuid,following_id uuid);
\ir ../supabase/migrations/202610150001_direct_chat_media.sql
insert into storage.objects(id,bucket_id,name,metadata) values
('f9000000-0000-4000-8000-000000000001','direct-message-images','e1000000-0000-4000-8000-000000000002/f9000000-0000-4000-8000-000000000002.png','{"mimetype":"image/png"}'),
('f9000000-0000-4000-8000-000000000003','direct-message-images','e1000000-0000-4000-8000-000000000001/f9000000-0000-4000-8000-000000000004.png','{"mimetype":"image/png"}');
\ir ../supabase/migrations/202611170002_direct_message_actions.sql
do $$begin
 if has_table_privilege('authenticated','public.dm_message_hides','select') or has_table_privilege('authenticated','public.dm_message_contexts','insert') or has_table_privilege('authenticated','public.dm_display_messages','select') or has_function_privilege('anon','public.dm_message_action(uuid,text,uuid)','execute') then raise exception 'Private grants leaked';end if;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$declare source jsonb;reply jsonb;again jsonb;begin
 source:=public.dm_send_context('e1000000-0000-4000-8000-000000000002','f1000000-0000-4000-8000-000000000001','本机原消息',p_expected_owner=>auth.uid());
 perform set_config('fixture.source',source->>'id',true);
 reply:=public.dm_send_context('e1000000-0000-4000-8000-000000000002','f1000000-0000-4000-8000-000000000002','引用后回复',(source->>'id')::uuid,p_expected_owner=>auth.uid());
 perform set_config('fixture.quote',reply->>'id',true);
 if reply->'quote'->>'body'<>'本机原消息' then raise exception 'Quote missing';end if;
 again:=public.dm_send_context('e1000000-0000-4000-8000-000000000002','f1000000-0000-4000-8000-000000000002','引用后回复',(source->>'id')::uuid,p_expected_owner=>auth.uid());
 if reply->>'id'<>again->>'id' then raise exception 'Retry duplicated';end if;
 if not public.dm_delivery_receipt('e1000000-0000-4000-8000-000000000002','f1000000-0000-4000-8000-000000000002','引用后回复') or public.dm_delivery_receipt('e1000000-0000-4000-8000-000000000003','f1000000-0000-4000-8000-000000000002','引用后回复') then raise exception 'Receipt peer binding';end if;
 begin perform public.dm_send_context('e1000000-0000-4000-8000-000000000002','f1000000-0000-4000-8000-000000000002','引用后回复',p_expected_owner=>auth.uid());raise exception 'Receipt context mismatch accepted';exception when invalid_parameter_value then null;end;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000002',true);
do $$declare rows jsonb;begin
 perform public.dm_message_action(current_setting('fixture.source')::uuid,'delete',auth.uid());
 if exists(select 1 from public.dm_messages where id=current_setting('fixture.source')::uuid) then raise exception 'Personal hidden raw read';end if;
 rows:=public.dm_thread('e2000000-0000-4000-8000-000000000001')->'page'->'messages';
 if exists(select 1 from jsonb_array_elements(rows)x where x->>'id'=current_setting('fixture.source')) then raise exception 'Personal hidden paged read';end if;
 if not(select (x->'quote'->>'unavailable')::boolean from jsonb_array_elements(rows)x where x->>'id'=current_setting('fixture.quote')) then raise exception 'Hidden quoted content leaked';end if;
 begin perform public.dm_message_action(current_setting('fixture.quote')::uuid,'recall',auth.uid());raise exception 'Peer recalled message';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
do $$declare rows jsonb;begin
 if not exists(select 1 from public.dm_messages where id=current_setting('fixture.source')::uuid) then raise exception 'Peer deletion affected sender';end if;
 perform public.dm_message_action(current_setting('fixture.source')::uuid,'recall',auth.uid());
 perform public.dm_message_action(current_setting('fixture.source')::uuid,'recall',auth.uid());
 if exists(select 1 from public.dm_messages where id=current_setting('fixture.source')::uuid) then raise exception 'Recalled original raw read';end if;
 rows:=public.dm_thread('e2000000-0000-4000-8000-000000000001')->'page'->'messages';
 if not exists(select 1 from jsonb_array_elements(rows)x where x->>'id'=current_setting('fixture.source') and (x->>'recalled')::boolean and x->>'body'='消息已撤回') then raise exception 'Missing recall placeholder';end if;
 begin perform public.dm_send_context('e1000000-0000-4000-8000-000000000003','f1000000-0000-4000-8000-000000000003','本机原消息',null,current_setting('fixture.source')::uuid,p_expected_owner=>auth.uid());raise exception 'Recalled message forwarded';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000003',true);
do $$begin
 begin perform public.dm_message_states('e2000000-0000-4000-8000-000000000001',array[current_setting('fixture.source')::uuid]);raise exception 'Stranger state read';exception when insufficient_privilege then null;end;
 begin perform public.dm_message_action(current_setting('fixture.source')::uuid,'delete',auth.uid());raise exception 'Stranger deletion';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000002',true);
do $$declare image jsonb;begin
 image:=public.dm_send('e1000000-0000-4000-8000-000000000001','f1000000-0000-4000-8000-000000000005','seaxx://dm-image/e1000000-0000-4000-8000-000000000002/f9000000-0000-4000-8000-000000000002.png');
 perform set_config('fixture.image',image->>'id',true);
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
do $$declare forwarded jsonb;begin
 if (select count(*) from storage.objects)<>2 then raise exception 'Receiver image access';end if;
 begin perform public.dm_send_context('e1000000-0000-4000-8000-000000000003','f1000000-0000-4000-8000-000000000006','seaxx://dm-image/e1000000-0000-4000-8000-000000000002/f9000000-0000-4000-8000-000000000002.png',null,current_setting('fixture.image')::uuid,p_expected_owner=>auth.uid());raise exception 'Borrowed foreign image';exception when invalid_parameter_value then null;end;
 forwarded:=public.dm_send_context('e1000000-0000-4000-8000-000000000003','f1000000-0000-4000-8000-000000000007','seaxx://dm-image/e1000000-0000-4000-8000-000000000001/f9000000-0000-4000-8000-000000000004.png',null,current_setting('fixture.image')::uuid,p_expected_owner=>auth.uid());
 if forwarded->>'body' not like 'seaxx://dm-image/e1000000-0000-4000-8000-000000000001/%' then raise exception 'Forward copy ownership';end if;
end $$;
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000002',true);
select public.dm_message_action(current_setting('fixture.image')::uuid,'recall',auth.uid());
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
do $$begin if (select count(*) from storage.objects)<>1 then raise exception 'Recalled image receiver access not revoked';end if;end $$;
reset role;
insert into public.dm_messages(thread_id,sender_id,client_token,body,created_at) values('e2000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','f1000000-0000-4000-8000-000000000008','过期原消息',clock_timestamp()-interval '6 minutes');
select set_config('request.jwt.claim.sub','e1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$declare target uuid;begin
 select id into target from public.dm_messages where client_token='f1000000-0000-4000-8000-000000000008';
 begin perform public.dm_message_action(target,'recall',auth.uid());raise exception 'Expired recall accepted';exception when invalid_parameter_value then null;end;
 if public.dm_delivery_receipt('e1000000-0000-4000-8000-000000000002','f1000000-0000-4000-8000-000000000008','wrong body') then raise exception 'Receipt body mismatch';end if;
end $$;
reset role;
do $$begin
 if (select body from public.dm_messages where id=current_setting('fixture.source')::uuid)<>'本机原消息' or (select count(*) from storage.objects)<>2 then raise exception 'Physical content removed';end if;
end $$;
\echo 'Direct actions: exact receipts, same-thread quotes, private delete, recall window/placeholders, raw reads, quote masking, stranger denial, immutable image forwarding and revoked receiver image reads PASS'

reset role;
insert into public.posts(id,author_id,status,published_at) values
('fa000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','published',now()-interval '1 hour'),
('fa000000-0000-4000-8000-000000000002','e1000000-0000-4000-8000-000000000001','archived',now()-interval '1 hour'),
('fa000000-0000-4000-8000-000000000003','e1000000-0000-4000-8000-000000000001','published',now()+interval '1 day');
insert into public.comments values('fb000000-0000-4000-8000-000000000001','fa000000-0000-4000-8000-000000000001','published'),('fb000000-0000-4000-8000-000000000002','fa000000-0000-4000-8000-000000000001','hidden');
set local role authenticated;
do $$begin
 begin perform public.dm_send_context('e1000000-0000-4000-8000-000000000002',gen_random_uuid(),'账户隔离',p_expected_owner=>'e1000000-0000-4000-8000-000000000002');raise exception 'Changed account accepted';exception when insufficient_privilege then null;end;
 begin perform public.dm_message_action(current_setting('fixture.quote')::uuid,'delete','e1000000-0000-4000-8000-000000000002');raise exception 'Changed account deleted';exception when insufficient_privilege then null;end;
 perform public.dm_send_context('e1000000-0000-4000-8000-000000000002',gen_random_uuid(),'seaxx://comment/fa000000-0000-4000-8000-000000000001/fb000000-0000-4000-8000-000000000001',p_expected_owner=>auth.uid());
 begin perform public.dm_send_context('e1000000-0000-4000-8000-000000000002',gen_random_uuid(),'seaxx://post/fa000000-0000-4000-8000-000000000002',p_expected_owner=>auth.uid());raise exception 'Private post shared';exception when insufficient_privilege then null;end;
 begin perform public.dm_send_context('e1000000-0000-4000-8000-000000000002',gen_random_uuid(),'seaxx://post/fa000000-0000-4000-8000-000000000003',p_expected_owner=>auth.uid());raise exception 'Future post shared';exception when insufficient_privilege then null;end;
 begin perform public.dm_send_context('e1000000-0000-4000-8000-000000000002',gen_random_uuid(),'seaxx://comment/fa000000-0000-4000-8000-000000000001/fb000000-0000-4000-8000-000000000002',p_expected_owner=>auth.uid());raise exception 'Hidden comment shared';exception when insufficient_privilege then null;end;
end $$;
reset role;
\echo 'Shared content: current public post/comment, future/private/hidden rejection and captured-account isolation PASS'
