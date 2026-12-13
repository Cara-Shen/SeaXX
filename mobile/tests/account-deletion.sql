-- Synthetic accounts only. Exercise both choices from the same seeded state.
-- Simulate the same authenticated subject before and after Auth removal.
create function pg_temp.check_closed_writer(actor uuid, post uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',actor::text,true);
  set local role authenticated;
  begin
    insert into public.saved_items(profile_id,post_id) values(actor,post);
    raise exception 'closed account created a save';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.profile_contacts(profile_id,kind,value) values(actor,'email','fixture@example.invalid');
    raise exception 'closed account added a contact';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.organizations(name,slug,created_by) values('Fixture','closed-org',actor);
    raise exception 'closed account created an organization';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.events(title,starts_at,created_by,format) values('Fixture',now(),actor,'online');
    raise exception 'closed account created an event';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.tools(name,slug,created_by) values('Fixture','closed-tool',actor);
    raise exception 'closed account created a tool';
  exception when insufficient_privilege then null; end;
  assert not has_table_privilege(current_user,'public.reports','INSERT');
  begin
    perform public.submit_post_report(post,gen_random_uuid(),'fixture');
    raise exception 'closed account submitted a report';
  exception when insufficient_privilege then null; end;
  update public.comments set body='changed after closure' where author_id=actor and post_id=post;
  assert not found, 'closed account edited a retained comment';
  reset role;
  perform set_config('request.jwt.claim.sub','',true);
end $$;
create function pg_temp.exercise_deletion(extra boolean) returns void language plpgsql as $$
declare
  a uuid := '00000000-0000-4000-a000-000000000101'; b uuid := '00000000-0000-4000-a000-000000000102';
  observer uuid := gen_random_uuid();
  pa uuid := gen_random_uuid(); pb uuid := gen_random_uuid(); ea uuid := gen_random_uuid(); eb uuid := gen_random_uuid();
  root_a uuid := gen_random_uuid(); root_b uuid := gen_random_uuid(); child_a uuid := gen_random_uuid();
  child_b uuid := gen_random_uuid(); beside_b uuid := gen_random_uuid(); gone uuid := gen_random_uuid();
  t uuid := gen_random_uuid(); image_id uuid := gen_random_uuid(); image_path text := a||'/'||image_id||'.jpg';
  group_message uuid := gen_random_uuid(); snapshot jsonb; entries jsonb; stamp timestamptz;
begin
  insert into auth.users(id,email) values(a,'a@example.invalid'),(b,'b@example.invalid'),(observer,'observer@example.invalid');
  update public.profiles set bio='fixture',industry='test',region='test',role_title='test',
    expertise_summary='test',avatar_path='preset/ray-v1',is_resource_listed=true where id=a;
  insert into public.topics(code,label_en,label_zh) values('fixture','Fixture','测试');
  insert into public.events(id,title,starts_at,created_by,format,status) values
    (ea,'owned',now(),a,'online','published'),(eb,'retained',now(),b,'online','published');
  insert into public.event_groups(event_id) values(ea),(eb);
  insert into public.event_group_members(event_id,profile_id) values(ea,a),(eb,a),(eb,b),(eb,observer);
  insert into public.event_group_messages(event_id,sender_id,client_token,body) values(ea,b,gen_random_uuid(),'removed with event');
  insert into public.event_group_messages(id,event_id,sender_id,client_token,body) values(group_message,eb,a,gen_random_uuid(),'retained group text');
  insert into public.event_group_reports(event_id,message_id,reporter_id,client_token,reason) values(eb,group_message,observer,gen_random_uuid(),'fixture');
  insert into public.posts(id,author_id,title,body,content_type,status,primary_topic_code,published_at) values
    (pa,a,'Post A','content','question','published','fixture',now()),(pb,b,'Post B','content','question','published','fixture',now());
  insert into public.comments(id,post_id,author_id,body,status) values
    (gone,pa,b,'B on A','published'),(root_a,pb,a,'A root','published'),(root_b,pb,b,'B root','published');
  insert into public.comments(id,post_id,author_id,body,status,parent_id) values
    (child_a,pb,a,'A reply','published',root_b),(child_b,pb,b,'B reply','published',root_a);
  insert into public.comments(id,post_id,author_id,body,status,parent_id,reply_to_id)
    values(beside_b,pb,b,'B reply to A in B thread','published',root_b,child_a);
  insert into public.comment_reports(id,comment_id,post_id,reporter_id,details) values
    (gen_random_uuid(),gone,pa,b,'fixture'),(gen_random_uuid(),child_b,pb,observer,'fixture'),
    (gen_random_uuid(),root_a,pb,observer,'fixture'),(gen_random_uuid(),root_b,pb,a,'keep');
  insert into public.reports(reporter_id,post_id,reason_code) values(b,pa,'fixture'),(a,pb,'fixture');
  insert into public.profile_follows(follower_id,following_id) values(a,b),(b,a);
  perform set_config('request.jwt.claim.sub',a::text,true);
  set local role authenticated;
  insert into public.saved_items(profile_id,post_id) values(a,pb);
  reset role;
  perform set_config('request.jwt.claim.sub','',true);
  insert into public.comment_saves(profile_id,comment_id) values(b,root_a);
  insert into public.dm_threads(id,person_a,person_b) values(t,a,b);
  insert into public.dm_members(thread_id,profile_id) values(t,a),(t,b);
  insert into storage.objects(bucket_id,name) values('direct-message-images',image_path);
  insert into public.dm_messages(id,thread_id,sender_id,client_token,body) values
    (gen_random_uuid(),t,a,gen_random_uuid(),'sent by A'),(gen_random_uuid(),t,b,gen_random_uuid(),'sent by B'),
    (image_id,t,a,gen_random_uuid(),'seaxx://dm-image/'||image_path);
  insert into public.dm_messages(thread_id,sender_id,client_token,body) values(t,a,gen_random_uuid(),'seaxx://dm-image/'||image_path);
  insert into public.dm_reports(thread_id,reporter_id,message_id,client_token,reason) values(t,b,image_id,gen_random_uuid(),'fixture');

  insert into public.post_events(post_id,event_id) values(pb,ea);
  begin
    perform public.purge_account_data(a,extra);
    raise exception 'missing event guard' using errcode='XX000';
  exception when sqlstate 'SX001' then
    assert sqlerrm='Another post references an owned event';
  end;
  assert exists(select from public.posts where id=pa);
  delete from public.post_events where post_id=pb;
  insert into public.tools(name,slug,created_by) values('Fixture','fixture-tool',a);
  begin
    perform public.purge_account_data(a,extra);
    raise exception 'missing tool guard';
  exception when sqlstate 'SX001' then null;
  end;
  delete from public.tools where created_by=a;
  insert into public.organizations(name,slug,created_by) values('Fixture','fixture-org',a);
  begin
    perform public.purge_account_data(a,extra);
    raise exception 'missing organization guard';
  exception when sqlstate 'SX001' then null;
  end;
  delete from public.organizations where created_by=a;
  assert exists(select from public.posts where id=pa);
  set local role service_role;
  if extra then perform public.purge_account_data(a,true); else perform public.purge_account_data(a); end if;
  reset role;

  perform pg_temp.check_closed_writer(a,pb);
  assert not exists(select from public.posts where id=pa);
  assert not exists(select from public.comments where post_id=pa);
  assert not exists(select from public.reports where post_id=pa);
  assert not exists(select from public.comment_reports where post_id=pa);
  assert not exists(select from public.events where id=ea);
  assert not exists(select from public.event_groups where event_id=ea);
  assert not exists(select from public.profile_follows);
  assert not exists(select from public.saved_items where profile_id=a);
  assert not exists(select from public.search_documents where profile_id=a);
  assert exists(select from public.profiles where id=a and display_name='已注销用户' and status='archived'
    and deleted_at is not null and not is_public and not is_resource_listed
    and num_nonnulls(avatar_path,bio,role_title,region,industry,expertise_summary)=0);
  assert exists(select from public.event_group_members where event_id=eb and profile_id=a and status='left');
  assert exists(select from public.reports where reporter_id=a and post_id=pb);
  assert exists(select from public.comment_reports where reporter_id=a and comment_id=root_b);
  perform set_config('request.jwt.claim.sub',b::text,true);
  entries := public.read_post_comments(pb);
  assert exists(select from jsonb_array_elements(entries) x where x->>'id'=beside_b::text);
  snapshot := public.dm_thread(t);
  assert snapshot->>'name'='已注销用户' and snapshot->>'can_send'='false';
  assert exists(select from jsonb_array_elements(snapshot#>'{page,messages}') x where x->>'body'='sent by B');
  assert public.dm_inbox()#>>'{entries,0,name}'='已注销用户';
  assert exists(select from jsonb_array_elements(public.chat_inbox()->'entries') x where x->>'name'='已注销用户');
  if extra then
    assert not exists(select from public.comments where author_id=a or id=child_b);
    assert exists(select from public.comments where id=beside_b and reply_to_id is null);
    assert not exists(select from public.dm_messages where sender_id=a);
    assert not exists(select from public.event_group_messages where sender_id=a);
    assert not exists(select from public.dm_reports where message_id=image_id);
    assert not exists(select from public.event_group_reports where message_id=group_message);
  else
    assert exists(select from jsonb_array_elements(entries) x where x->>'id'=root_a::text
      and x->'author_id'='null'::jsonb and x->>'display_name'='已注销用户');
    assert exists(select from jsonb_array_elements(entries) x where x->>'id'=child_b::text);
    assert public.read_saved_comments()#>>'{0,display_name}'='已注销用户';
    assert exists(select from jsonb_array_elements(snapshot#>'{page,messages}') x where x->>'body'='图片已删除');
    assert public.event_group_snapshot(eb)#>>'{page,messages,0,sender_name}'='已注销用户';
  end if;
  perform set_config('request.jwt.claim.sub','',true);
  select deleted_at into stamp from public.profiles where id=a;
  delete from auth.users where id=a;
  perform pg_temp.check_closed_writer(a,pb);
  perform public.purge_account_data(a,extra);
  assert exists(select from public.profiles where id=a and deleted_at=stamp);
end $$;
savepoint seed;
select pg_temp.exercise_deletion(false);
set constraints all immediate;
rollback to seed;
select pg_temp.exercise_deletion(true);
set constraints all immediate;
rollback to seed;

do $$
begin
  assert not has_function_privilege('anon','public.purge_account_data(uuid,boolean)','execute');
  assert not has_function_privilege('authenticated','public.purge_account_data(uuid,boolean)','execute');
  assert has_function_privilege('service_role','public.purge_account_data(uuid,boolean)','execute');
end $$;

-- A new profile FK must have a deliberate deletion or retention decision.
-- Track the column too: saved_items and profile_follows each reference both ends.
create temporary table profile_fk_plan (edge text primary key, disposition text not null);
insert into profile_fk_plan select unnest(array[
 'profile_contacts.profile_id','profile_company_details.profile_id','organization_memberships.profile_id',
 'posts.author_id','events.created_by','post_profiles.profile_id','profile_follows.follower_id','profile_follows.following_id',
 'saved_items.profile_id','saved_items.saved_profile_id','search_documents.profile_id','post_likes.profile_id','post_hides.profile_id',
 'dm_blocks.blocker_id','dm_blocks.target_id','comment_likes.profile_id','comment_hides.profile_id','comment_saves.profile_id',
 'chat_preferences.profile_id','discovery_exclusions.profile_id','post_view_windows.profile_id','post_mentions.recipient_id',
 'app_admins.profile_id','dm_message_hides.profile_id']), 'remove';
insert into profile_fk_plan values ('organizations.created_by','guard'),('tools.created_by','guard'),('event_group_members.profile_id','leave');
insert into profile_fk_plan select unnest(array[
 'comments.author_id','dm_messages.sender_id','event_group_messages.sender_id']), 'anonymous or remove by choice';
insert into profile_fk_plan select unnest(array['dm_threads.person_a','dm_threads.person_b','dm_members.profile_id',
 'reports.reporter_id','dm_reports.reporter_id','event_group_reports.reporter_id','comment_reports.reporter_id',
 'moderation_actions.admin_id','moderation_actions.target_author_id','policy_acceptances.profile_id','reports.reported_profile_id']), 'retain reference to tombstone';

create temporary view actual_profile_fks as
select n.nspname as schema_name, t.relname||'.'||a.attname as edge
from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace n on n.oid=t.relnamespace
cross join lateral unnest(c.conkey) as k(attnum)
join pg_attribute a on a.attrelid=t.oid and a.attnum=k.attnum
where c.contype='f' and c.confrelid='public.profiles'::regclass;
select f.schema_name,f.edge,p.disposition from actual_profile_fks f left join profile_fk_plan p using(edge) order by f.edge;
do $$
begin
  assert not exists(select from actual_profile_fks f full join profile_fk_plan p on f.schema_name='public' and f.edge=p.edge
    where f.edge is null or p.edge is null), 'Unclassified or obsolete profile FK';
  assert not exists(select from profile_fk_plan p where p.disposition in ('remove','guard','leave')
    and not exists(select from regexp_split_to_table(pg_get_functiondef('public.purge_account_data(uuid,boolean)'::regprocedure), ';') stmt
      where position('public.'||split_part(p.edge,'.',1)||' ' in stmt)>0
        and position(split_part(p.edge,'.',2)||'=p_user' in stmt)>0)), 'Profile FK missing from its purge operation';
end $$;

set local role anon;
do $$ begin
  perform public.purge_account_data(gen_random_uuid());
  raise exception 'anon reached purge';
exception when insufficient_privilege then null;
end $$;
reset role;
set local role authenticated;
do $$ begin
  perform public.purge_account_data(gen_random_uuid());
  raise exception 'authenticated reached purge';
exception when insufficient_privilege then null;
end $$;
reset role;
set local role service_role;
select public.purge_account_data(gen_random_uuid());
reset role;
