-- Uses the complete migration history in test-account-deletion.cjs.
grant usage on schema extensions to authenticated,anon;
-- Mirror Storage read enforcement in this disposable fixture only.
grant usage on schema storage to authenticated;
grant select on storage.objects to authenticated;
alter table storage.objects enable row level security;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); m uuid:=gen_random_uuid();
  pa uuid:=gen_random_uuid(); pb uuid:=gen_random_uuid(); cm uuid:=gen_random_uuid(); g uuid:=gen_random_uuid();
  t uuid:=gen_random_uuid(); dm uuid; gm uuid; whole uuid:=gen_random_uuid(); detail jsonb; rows jsonb; query_text text;
  command text; rel text; caller text; blocked_name text;
  nearby_photo text:=b::text||'/'||gen_random_uuid()::text||'.jpg';
  reported_photo text:=b::text||'/'||gen_random_uuid()::text||'.jpg';
begin
  insert into auth.users(id,email) values (a,'a@fixture.invalid'),(b,'b@fixture.invalid'),(c,'c@fixture.invalid'),(m,'m@fixture.invalid');
  insert into public.app_admins values(m);
  insert into auth.users(id,email,raw_user_meta_data) values(gen_random_uuid(),'accepted@fixture.invalid','{"policy_version":"1"}');
  assert exists(select from public.policy_acceptances p join auth.users u on u.id=p.profile_id where u.email='accepted@fixture.invalid');
  assert not exists(select from public.policy_acceptances where profile_id=a);
  insert into public.topics(code,label_en,label_zh) values('fixture','Fixture','测试');
  insert into public.posts(id,author_id,title,body,content_type,status,primary_topic_code,published_at)
    values(pa,a,'Post Alpha','body','question','published','fixture',now()),(pb,b,'Post Bravo','body','question','published','fixture',now());
  select searchable_text into strict query_text from public.search_documents where post_id=pb;
  insert into public.comments(id,post_id,author_id,body) values(cm,pa,b,'comment');
  insert into public.events(id,title,created_by,starts_at,format,status) values(g,'test group',a,now(),'online','published');
  insert into public.event_groups(event_id) values(g);
  insert into public.event_group_members(event_id,profile_id) values(g,a),(g,b),(g,c);
  insert into public.dm_threads(id,person_a,person_b) values(t,least(a,b),greatest(a,b));
  insert into public.dm_members(thread_id,profile_id) values(t,a),(t,b);
  insert into storage.objects(bucket_id,name) values('direct-message-images',nearby_photo),('direct-message-images',reported_photo);
  for i in 1..17 loop
    insert into public.dm_messages(thread_id,sender_id,client_token,body) values(t,b,gen_random_uuid(),
      case i when 7 then 'seaxx://dm-image/'||nearby_photo when 8 then 'seaxx://dm-image/'||reported_photo else 'direct '||i end);
    insert into public.event_group_messages(event_id,sender_id,client_token,body) values(g,b,gen_random_uuid(),'group '||i);
  end loop;
  select id into dm from public.dm_messages where thread_id=t and body='seaxx://dm-image/'||reported_photo;
  select id into gm from public.event_group_messages where event_id=g and body='group 8';
  insert into storage.objects(bucket_id,name) values
    ('profile-avatars',b::text||'/current1.jpg'),('profile-avatars',b::text||'/previous.jpg');
  update public.profiles set avatar_path=b::text||'/current1.jpg' where id=b;
  assert not has_function_privilege('anon','public.read_my_block_details()', 'execute');
  insert into public.profile_follows values(a,b,now()),(b,a,now());
  perform set_config('request.jwt.claim.sub',a::text,true);
  set local role authenticated;
  perform public.dm_set_block(b,true);
  assert not exists(select from public.posts where id=pb);
  assert not exists(select from public.community_feed_post_ids() where post_id=pb);
  assert not exists(select from public.recommended_feed_v1() where post_id=pb);
  assert not exists(select from public.search_public_posts_v1(query_text) where post_id=pb);
  assert public.read_post_comments(pa)='[]'::jsonb;
  assert public.event_group_snapshot(g)#>>'{page,messages,0,body}'='已屏蔽该用户的消息';
  select display_name into strict blocked_name from public.read_my_blocks() where profile_id=b;
  assert blocked_name is not null;
  assert exists(select from public.read_my_block_details() where profile_id=b and display_name=blocked_name and account_number is not null and avatar_path=b::text||'/current1.jpg');
  assert not exists(select from public.profiles where id=b);
  assert (select count(*) from storage.objects where bucket_id='profile-avatars' and name like b::text||'/%')=1;
  assert exists(select from storage.objects where bucket_id='profile-avatars' and name=b::text||'/current1.jpg');
  perform set_config('request.jwt.claim.sub',c::text,true);
  assert not exists(select from public.read_my_block_details());
  perform set_config('request.jwt.claim.sub',a::text,true);
  reset role;
  update public.profiles set is_public=false where id=b;
  set local role authenticated;
  assert exists(select from public.read_my_block_details() where profile_id=b and display_name=blocked_name and account_number is null and avatar_path is null);
  assert not exists(select from storage.objects where bucket_id='profile-avatars' and name=b::text||'/current1.jpg');
  reset role;
  update public.profiles set is_public=true where id=b;
  insert into public.dm_blocks(blocker_id,target_id) values(b,a);
  set local role authenticated;
  assert exists(select from public.read_my_block_details() where profile_id=b and display_name=blocked_name and account_number is null and avatar_path is null);
  assert not exists(select from storage.objects where bucket_id='profile-avatars' and name=b::text||'/current1.jpg');
  reset role;
  delete from public.dm_blocks where blocker_id=b and target_id=a;
  -- A suspended target keeps the legacy nickname but exposes no extra details.
  update public.profiles set status='inactive' where id=b;
  set local role authenticated;
  assert exists(select from public.read_my_block_details() where profile_id=b and display_name=blocked_name and account_number is null and avatar_path is null);
  reset role;
  update public.profiles set status='active' where id=b;
  -- Settings stay readable for suspended viewers without granting new media access.
  update public.profiles set status='inactive' where id=a;
  set local role authenticated;
  assert exists(select from public.read_my_block_details() where profile_id=b and display_name=blocked_name and account_number is null and avatar_path is null);
  assert not exists(select from storage.objects where bucket_id='profile-avatars' and name=b::text||'/current1.jpg');
  reset role;
  update public.profiles set status='active' where id=a;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',b::text,true);
  foreach command in array array[
    format('select public.dm_send(%L,gen_random_uuid(),%L)',a,'text'),
    format('select public.set_profile_follow(%L,true)',a),
    format('insert into public.comments(author_id,post_id,body) values(%L,%L,%L)',b,pa,'text')
  ] loop
    begin execute command; raise exception 'blocked interaction accepted';
    exception when insufficient_privilege then assert sqlerrm='暂时无法互动',sqlerrm; end;
  end loop;
  perform set_config('request.jwt.claim.sub',c::text,true);
  assert exists(select from public.recommended_feed_v1() where post_id=pb);
  assert exists(select from public.search_public_posts_v1(query_text) where post_id=pb);
  assert public.read_post_comments(pa)->0->>'body'='comment';
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform public.dm_set_block(b,false);
  assert not exists(select from public.read_my_block_details());
  assert exists(select from public.posts where id=pb);
  perform public.submit_post_report(pb,gen_random_uuid(),'post reason');
  assert exists(select from public.read_my_report_details() where kind='post' and subject='Post Bravo' and reason='post reason');
  perform public.submit_comment_report(cm,gen_random_uuid(),'comment reason');
  perform public.dm_report(t,dm,gen_random_uuid(),'direct reason');
  perform public.event_group_action(g,'report',jsonb_build_object('message_id',gm,'token',gen_random_uuid(),'reason','group reason'));
  assert not exists(select from public.posts where id=pb);
  assert public.read_post_comments(pa)='[]'::jsonb;
  assert not exists(select from jsonb_array_elements(public.dm_thread(t)#>'{page,messages}') x where x->>'id'=dm::text);
  assert not exists(select from jsonb_array_elements(public.event_group_snapshot(g)#>'{page,messages}') x where x->>'id'=gm::text);
  assert exists(select from public.read_my_report_details() where kind='comment' and subject='《Post Alpha》下的评论');
  assert exists(select from public.read_my_report_details() r join public.profiles p on p.id=b
    where r.kind='direct' and r.subject=p.display_name || ' · ' || p.account_number);
  assert exists(select from public.read_my_report_details() where kind='group_message' and subject='test group');
  perform public.submit_profile_report(b,gen_random_uuid(),'profile reason');
  assert exists(select from public.read_my_report_details() r join public.profiles p on p.id=b
    where r.kind='profile' and r.reason='profile reason' and r.subject=p.display_name || ' · ' || p.account_number);
  perform public.dm_set_block(b,true);
  assert exists(select from public.read_my_report_details() where kind='profile' and subject=left(b::text,8));
  assert exists(select from public.read_my_report_details() where kind='direct' and subject=left(dm::text,8));
  assert exists(select from public.read_my_report_details() where kind='post' and subject=left(pb::text,8));
  perform public.dm_set_block(b,false);
  perform set_config('request.jwt.claim.sub',c::text,true);
  assert not exists(select from public.read_my_report_details());
  assert exists(select from public.posts where id=pb);
  perform public.submit_post_report(pb,gen_random_uuid(),'second report');
  reset role;
  insert into public.dm_message_recalls(message_id)
    select id from public.dm_messages where thread_id=t and body in ('direct 9','seaxx://dm-image/'||nearby_photo,'seaxx://dm-image/'||reported_photo);
  insert into public.dm_reports(id,thread_id,reporter_id,client_token,reason) values(whole,t,a,gen_random_uuid(),'whole');
  insert into public.event_group_reports(event_id,reporter_id,client_token,reason) values(g,a,gen_random_uuid(),'whole');
  perform set_config('request.jwt.claim.sub',a::text,true);
  set local role authenticated;
  assert exists(select from public.read_my_report_details() r join public.profiles p on p.id=b
    where r.kind='conversation' and r.subject=p.display_name || ' · ' || p.account_number);
  assert exists(select from public.read_my_report_details() where kind='group' and subject='test group');
  reset role;
  update public.event_group_members set status='left' where profile_id=a and event_id=g;
  update public.posts set status='archived' where id=pa;
  set local role authenticated;
  assert exists(select from public.read_my_report_details() where kind='group_message' and subject=left(gm::text,8));
  assert exists(select from public.read_my_report_details() where kind='group' and subject=left(g::text,8));
  assert exists(select from public.read_my_report_details() where kind='comment' and subject='原帖已不可见 · '||left(cm::text,8));
  reset role;
  update public.event_group_members set status='active' where profile_id=a and event_id=g;
  update public.posts set status='published' where id=pa;
  perform set_config('request.jwt.claim.sub',c::text,true);
  assert not exists(select from public.profile_follows);
  foreach rel in array array['app_admins','moderation_actions','blocked_terms','policy_acceptances'] loop
    foreach caller in array array['anon','authenticated'] loop
      assert not has_table_privilege(caller,'public.'||rel,'SELECT,INSERT,UPDATE,DELETE');
    end loop;
  end loop;
  set local role authenticated;
  foreach command in array array['select public.admin_report_queue()',format('select public.admin_report_detail(%L,%L)','post',pb),
    format('select public.admin_resolve(%L,%L,%L)','post',pb,'dismiss'),format('select public.admin_set_account_status(%L,%L)',b,'inactive'),
    'select public.admin_suspended_accounts()'] loop
    begin execute command; raise exception 'admin check missing'; exception when insufficient_privilege then null; end;
  end loop;
  perform set_config('request.jwt.claim.sub',m::text,true);
  rows:=public.admin_report_queue();
  assert jsonb_array_length(rows)=7 and exists(select from jsonb_array_elements(rows) x where x->>'kind'='post' and x->>'reports'='2');
  detail:=public.admin_report_detail('direct',dm);
  assert jsonb_array_length(detail->'context')=11 and detail#>>'{context,0,body}'='direct 3' and detail#>>'{context,10,body}'='direct 13';
  assert detail#>>'{context,4,body}'='消息已撤回' and detail#>>'{context,6,body}'='消息已撤回', 'recalled context must be masked';
  assert detail#>>'{context,5,body}'='seaxx://dm-image/'||reported_photo and (detail#>>'{context,5,target}')::boolean;
  assert not public.moderator_can_read_dm_photo(nearby_photo) and public.moderator_can_read_dm_photo(reported_photo);
  assert detail::text not like '%'||a::text||'%';
  assert jsonb_array_length(public.admin_report_detail('group_message',gm)->'context')=11;
  detail:=public.admin_report_detail('group',g);
  assert detail->>'author' is null and not detail ? 'context';
  begin perform public.admin_resolve('group',g,'remove_and_suspend'); raise exception 'suspended inferred group author';
  exception when invalid_parameter_value then null; end;
  assert not public.admin_report_detail('conversation',whole) ? 'content';
  begin perform public.admin_resolve('conversation',whole,'remove'); raise exception 'removed whole conversation';
  exception when invalid_parameter_value then null; end;
  perform public.admin_resolve('group',g,'dismiss');
  perform public.admin_resolve('group',g,'dismiss');
  perform public.admin_resolve('direct',dm,'remove');
  perform public.admin_resolve('group_message',gm,'remove');
  perform public.admin_resolve('comment',cm,'remove');
  perform public.admin_resolve('post',pb,'remove_and_suspend');
  perform public.admin_resolve('post',pb,'remove_and_suspend');
  assert exists(select from public.admin_suspended_accounts() where profile_id=b);
  perform set_config('request.jwt.claim.sub',b::text,true);
  begin perform public.dm_send(a,gen_random_uuid(),'suspended'); raise exception 'suspended DM accepted';
  exception when insufficient_privilege then null; end;
  begin insert into public.comments(post_id,author_id,body) values(pa,b,'suspended'); raise exception 'suspended comment accepted';
  exception when insufficient_privilege then null; end;
  begin insert into public.posts(author_id,title,body,content_type,primary_topic_code) values(b,'suspended','body','question','fixture');
    raise exception 'suspended post accepted'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',m::text,true);
  perform public.admin_set_account_status(b,'active');
  assert public.admin_report_detail('direct',dm) is null;
  perform set_config('request.jwt.claim.sub',a::text,true);
  assert exists(select from public.read_my_report_details() where kind='post' and subject=left(pb::text,8) and status='resolved');
  perform set_config('request.jwt.claim.sub',b::text,true);
  update public.comments set status='published' where id=cm; assert not found;
  update public.posts set status='published' where id=pb; assert not found;
  assert exists(select from jsonb_array_elements(public.dm_thread(t)#>'{page,messages}') x where x->>'id'=dm::text and x->>'body'='' and (x->>'removed')::boolean);
  assert exists(select from jsonb_array_elements(public.event_group_snapshot(g)#>'{page,messages}') x where x->>'id'=gm::text and (x->>'removed')::boolean);
  reset role;
  assert (select count(*)=1 from public.moderation_actions where target_id=pb);
  assert (select count(*)=2 from public.reports where post_id=pb and status='resolved');
  assert (select count(*)=1 from public.moderation_actions where target_kind='group' and target_id=g);
  insert into public.blocked_terms values('FixtureWord');
  foreach command in array array[
    format('update public.posts set title=%L where id=%L','ＦＩＸＴＵＲＥ word',pa),
    format('insert into public.posts(author_id,title,body,content_type,primary_topic_code) values(%L,%L,%L,%L,%L)',b,'new post','fixture.word','question','fixture'),
    format('insert into public.comments(author_id,post_id,body) values(%L,%L,%L)',b,pa,'Fixture Word'),
    format('select public.dm_send(%L,gen_random_uuid(),%L)',a,'fix ture-word'),
    format('insert into public.event_group_messages(event_id,sender_id,client_token,body) values(%L,%L,gen_random_uuid(),%L)',g,b,'fixture WORD'),
    format('update public.profiles set display_name=%L where id=%L','fixtureword',b),
    format('update public.profiles set bio=%L where id=%L','ｆｉｘｔｕｒｅｗｏｒｄ',b),
    'insert into public.tags(slug,label,dimension) values(''fixture-test'',''fix tureword'',''custom'')'
  ] loop
    begin execute command; raise exception 'expected term rejection: %',command;
    exception when sqlstate 'SX002' then assert sqlerrm='内容包含不允许发布的词语，请修改'; end;
  end loop;
  perform public.dm_send(a,gen_random_uuid(),'ordinary message');
  perform public.accept_current_policies('1');
  perform public.accept_current_policies('1');
  assert (select count(*)=1 from public.policy_acceptances where profile_id=b);
  set local role anon;
  begin perform public.check_signup_name('Ｆｉｘｔｕｒｅ word'); raise exception 'invalid signup nickname allowed';
  exception when sqlstate 'SX002' then null; end;
  reset role;
  perform set_config('request.jwt.claim.sub',m::text,true);
  perform public.admin_set_account_status(b,'inactive');
  perform set_config('request.jwt.claim.sub','',true);
  perform public.purge_account_data(b);
  assert exists(select from public.moderation_actions where target_author_id=b);
  assert exists(select from public.policy_acceptances where profile_id=b);
end $$;
