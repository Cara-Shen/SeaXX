-- Only new schedules and changed starts need a future date. Preserve historical events.
create function public.check_event_start() returns trigger language plpgsql set search_path='' as $$
begin
  if new.source_kind='self_managed' and
    (tg_op='INSERT' or old.starts_at is distinct from new.starts_at or
      (old.status='draft' and new.status='published')) and
    (not isfinite(new.starts_at) or new.starts_at < clock_timestamp()) then
    raise exception 'Start time has passed' using errcode='22023';
  end if;
  return new;
end $$;
revoke all on function public.check_event_start() from public,anon,authenticated;
create trigger check_event_start before insert or update of starts_at,status on public.events
  for each row execute function public.check_event_start();

-- Same transaction as the existing revision-checked post/media edit. No new table grants.
create function public.edit_owned_event(p_post_id uuid,p_revision timestamptz,p_title text,p_body text,p_media jsonb,
  p_topic_code text,p_tag_ids uuid[],p_custom_labels text[],p_set_cover_text boolean,p_cover_text text,p_event jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare p public.posts; e public.events; start_time timestamptz; place text; meeting text; registration text;
begin
  select * into p from public.posts where id=p_post_id and author_id=auth.uid() and content_type='event'
    and status='published' and published_at<=now() for update;
  if not found or p.event_id is null then raise exception 'Event unavailable' using errcode='42501'; end if;
  select * into e from public.events where id=p.event_id and created_by=auth.uid()
    and status='published' and source_kind='self_managed' for update;
  if not found or e.id is distinct from (p_event->>'id')::uuid then raise exception 'Not owned' using errcode='42501'; end if;
  if p.updated_at is distinct from p_revision or e.updated_at is distinct from (p_event->>'revision')::timestamptz then
    raise exception 'Reload event' using errcode='40001';
  end if;
  start_time := (p_event->>'startsAt')::timestamptz;
  place := nullif(btrim(p_event->>'locationName'),'');
  meeting := nullif(btrim(p_event->>'onlineUrl'),'');
  registration := nullif(btrim(p_event->>'registrationUrl'),'');
  if start_time is null or not exists(select from pg_catalog.pg_timezone_names where name=p_event->>'timezone')
    or coalesce(p_event->>'format','') not in ('in_person','online','hybrid')
    or (place is null and p_event->>'format'<>'online')
    or (meeting is not null and p_event->>'format'='in_person')
    or exists(select from unnest(array[meeting,registration]) u where u !~* '^https?://[^/@[:space:]?#]+([/?#][^[:space:]]*)?$')
    then raise exception 'Invalid event' using errcode='22023'; end if;
  if p_media is null then
    perform public.edit_owned_post_mentions(p_post_id,p_title,p_body,p_topic_code,p_tag_ids,p_custom_labels,p_set_cover_text,p_cover_text);
  else
    perform public.edit_owned_post_media(p_post_id,p_revision,p_title,p_body,p_media,p_topic_code,p_tag_ids,p_custom_labels,p_set_cover_text,p_cover_text);
  end if;
  update public.events set title=btrim(p_title),summary=btrim(p_body),starts_at=start_time,
    ends_at=case when start_time=e.starts_at or e.ends_at is null then e.ends_at
                 else start_time+make_interval(secs=>extract(epoch from e.ends_at-e.starts_at)) end,
    timezone=p_event->>'timezone',format=(p_event->>'format')::public.event_format,location_name=place,
    region=nullif(btrim(p_event->>'region'),''),online_url=meeting,registration_url=registration where id=e.id;
  if not found then raise exception 'Event unavailable' using errcode='42501'; end if;
end $$;
revoke all on function public.edit_owned_event(uuid,timestamptz,text,text,jsonb,text,uuid[],text[],boolean,text,jsonb) from public,anon;
grant execute on function public.edit_owned_event(uuid,timestamptz,text,text,jsonb,text,uuid[],text[],boolean,text,jsonb) to authenticated;

-- On the caller's own receipts, show only the title of a still-public post or a public profile label.
-- The report itself hides the post from the reporter's feed. Never return bodies or moderator notes.
create function public.read_my_report_details() returns table(kind text, report_id uuid, status text, created_at timestamptz, reason text, subject text)
language sql stable security definer set search_path='' as $$
  select * from (
    select case when r.post_id is null then 'profile' else 'post' end,r.id,r.status,r.created_at,r.details,
      coalesce(case when r.post_id is not null and p.id is not null then nullif(btrim(post.title),'')
                    when r.post_id is null then p.display_name || ' · ' || p.account_number end,
               left(coalesce(r.post_id,r.reported_profile_id)::text,8))
      from public.reports r
      left join public.posts post on post.id=r.post_id and post.status='published' and post.published_at<=now()
      left join public.profiles p on p.id=case when r.post_id is null then r.reported_profile_id else post.author_id end
        and p.status='active' and p.is_public and not public.viewer_blocks(p.id)
      where r.reporter_id=auth.uid() and (r.post_id is not null or r.reported_profile_id is not null)
    union all select 'comment',r.id,r.status,r.created_at,r.details,left(r.comment_id::text,8)
      from public.comment_reports r where r.reporter_id=auth.uid()
    union all select case when r.message_id is null then 'conversation' else 'direct' end,r.id,r.status,r.created_at,r.reason,left(coalesce(r.message_id,r.thread_id)::text,8)
      from public.dm_reports r where r.reporter_id=auth.uid()
    union all select case when r.message_id is null then 'group' else 'group_message' end,r.id,r.status,r.created_at,r.reason,left(coalesce(r.message_id,r.event_id)::text,8)
      from public.event_group_reports r where r.reporter_id=auth.uid()
  ) receipts order by created_at desc,id desc
$$;
revoke all on function public.read_my_report_details() from public,anon;
grant execute on function public.read_my_report_details() to authenticated;
