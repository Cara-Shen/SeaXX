-- Local rollback-only migration harness, including cross-account denials.
do $$
declare stranger uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid();
  pid uuid:=gen_random_uuid(); root uuid:=gen_random_uuid(); reply uuid:=gen_random_uuid();
  er timestamptz; rows jsonb;
begin
  insert into auth.users(id,email) values(a,'host@fixture.invalid'),(b,'guest@fixture.invalid'),(stranger,'stranger@fixture.invalid');
  insert into public.events(id,title,created_by,starts_at,format,status,source_kind,registration_url)
    values(eid,'Event',a,now()+interval '1 day','online','published','self_managed','https://fixture.invalid') returning updated_at into er;
  insert into public.posts(id,author_id,title,body,content_type,status,primary_topic_code,published_at,event_id)
    values(pid,a,'Event','Body','event','published','fixture',now(),eid);
  perform set_config('request.jwt.claim.sub',a::text,true);
  set local role authenticated;
  perform public.event_group_action(eid,'enable');
  insert into public.comments(id,author_id,post_id,body) values(root,a,pid,'Private after deletion');
  insert into public.saved_items(profile_id,post_id) values(a,pid);
  assert public.profile_received_saves(a)->>'received_saves'='0';
  perform set_config('request.jwt.claim.sub',b::text,true);
  perform public.event_group_action(eid,'join');
  insert into public.saved_items(profile_id,post_id) values(b,pid);
  assert public.profile_received_saves(a)->>'received_saves'='1';
  insert into public.comments(id,author_id,post_id,body,parent_id,reply_to_id) values(reply,b,pid,'Existing reply',root,root);
  begin perform public.delete_own_comment(root); raise exception 'Other comment deleted';
    exception when insufficient_privilege then null; end;
  begin perform public.cancel_owned_event(pid,eid,er); raise exception 'Non-organizer cancelled';
    exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',a::text,true);
  reset role;
  assert (select array_agg(kind)=array['reply'] from public.activity_inbox_rows() where comment_id=reply);
  set local role authenticated;
  assert public.delete_own_comment(root);
  assert public.delete_own_comment(root);
  assert not exists(select from public.comments where id=root);
  rows:=public.read_post_comments(pid);
  assert jsonb_array_length(rows)=2 and rows::text not like '%Private after deletion%';
  assert exists(select from jsonb_array_elements(rows) x where x->>'deleted'='true' and x->>'author_id' is null);
  begin perform public.cancel_owned_event(pid,eid,er-interval '1 day'); raise exception 'Stale cancellation';
    exception when serialization_failure then null; end;
  assert exists(select from public.recommended_feed_v1() where post_id=pid);
  assert public.cancel_owned_event(pid,eid,er);
  assert not exists(select from public.recommended_feed_v1() where post_id=pid);
  assert exists(select from public.posts where id=pid);
  begin
    perform public.edit_owned_event(pid,(select updated_at from public.posts where id=pid),'Moved','Body',null,null,null,null,false,null,
      jsonb_build_object('id',eid,'revision',(select updated_at from public.events where id=eid),
        'startsAt',now()+interval '3 days','timezone','UTC','format','online'));
    raise exception 'Cancelled event editable'; exception when insufficient_privilege then null; end;
  assert exists(select from public.events where id=eid and cancelled_at is not null and registration_url is null);
  update public.events set starts_at=now()+interval '3 days' where id=eid;
  assert not found;
  perform set_config('request.jwt.claim.sub',b::text,true);
  begin insert into public.comments(author_id,post_id,body,parent_id,reply_to_id) values(b,pid,'Late',root,reply);
    raise exception 'Closed thread still writable'; exception when insufficient_privilege then null; end;
  assert public.event_group_snapshot(eid)->>'cancelled'='true';
  perform public.event_group_action(eid,'send',jsonb_build_object('token',gen_random_uuid(),'body','Still here'));
  perform public.event_group_action(eid,'leave');
  begin perform public.event_group_action(eid,'join'); raise exception 'Re-join after cancellation';
    exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',stranger::text,true);
  begin perform public.event_group_action(eid,'join'); raise exception 'New join after cancellation';
    exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',b::text,true);
  assert public.delete_own_comment(reply);
  assert public.read_post_comments(pid)='[]'::jsonb;
  perform set_config('request.jwt.claim.sub',a::text,true);
  reset role;
  assert not exists(select from public.activity_inbox_rows() where comment_id in (root,reply));
end $$;
