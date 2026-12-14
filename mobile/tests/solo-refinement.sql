-- Disposable SQL fixture. Run after moderation.sql in the local migration harness.
do $$
declare actor uuid:=gen_random_uuid(); eid uuid:=gen_random_uuid(); pid uuid:=gen_random_uuid();
  pr timestamptz; er timestamptz; payload jsonb; original_start timestamptz;
begin
  insert into auth.users(id,email) values(actor,'solo@fixture.invalid');
  insert into public.events(id,title,created_by,starts_at,format,status,source_kind)
    values(eid,'Original event',actor,clock_timestamp()+interval '500 milliseconds','online','published','self_managed')
    returning updated_at,starts_at into er,original_start;
  insert into public.posts(id,author_id,title,body,content_type,status,primary_topic_code,published_at,event_id)
    values(pid,actor,'Original event','Original body','event','published','fixture',now(),eid) returning updated_at into pr;
  payload:=jsonb_build_object('id',eid,'revision',er,'startsAt',now()-interval '1 day','timezone','UTC','format','online');
  perform set_config('request.jwt.claim.sub',actor::text,true);
  set local role authenticated;
  assert not exists(select from public.read_my_report_details());
  begin
    perform public.edit_owned_event(pid,pr,'New title','New body',null,null,null,null,false,null,payload);
    raise exception 'Past start accepted';
  exception when invalid_parameter_value then null; end;
  assert (select title='Original event' from public.posts where id=pid);
  -- Let the real clock pass the original start without disabling the schedule guard.
  perform pg_sleep_until(original_start);
  assert original_start <= clock_timestamp();
  payload:=payload||jsonb_build_object('startsAt',now()+interval '2 days','format','hybrid','locationName','LA','onlineUrl','https://fixture.invalid/room');
  perform public.edit_owned_event(pid,pr,'New title','New body','[]'::jsonb,null,null,null,false,null,payload);
  assert exists(select from public.events e join public.posts p on p.event_id=e.id where p.id=pid and e.id=eid and e.starts_at=now()+interval '2 days' and e.title=p.title and p.title='New title' and e.summary=p.body and e.location_name='LA' and e.format='hybrid');
  assert (select ends_at is null from public.events where id=eid);
  -- Existing events can have an end time even though the mobile form only edits the start.
  update public.events set ends_at=starts_at+interval '90 minutes' where id=eid returning updated_at into er;
  select updated_at into pr from public.posts where id=pid;
  payload:=payload||jsonb_build_object('revision',er,'startsAt',now()+interval '5 days');
  perform public.edit_owned_event(pid,pr,'Moved event','New body',null,null,null,null,false,null,payload);
  assert exists(select from public.events where id=eid and starts_at=now()+interval '5 days'
    and ends_at=starts_at+interval '90 minutes');
  begin
    perform public.edit_owned_event(pid,pr-interval '1 day','Oops','Body',null,null,null,null,false,null,payload);
    raise exception 'Stale edit accepted';
  exception when serialization_failure then null; end;
  reset role;
end $$;
