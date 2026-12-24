-- Build 12. Retain the underlying rows for existing moderation and account-erasure flows.
alter table public.events add column cancelled_at timestamptz;
create policy events_create_uncancelled on public.events as restrictive for insert to authenticated
  with check (cancelled_at is null);
create policy events_lock_cancelled on public.events as restrictive for update to authenticated
  using (cancelled_at is null) with check (cancelled_at is null);

create function public.cancel_owned_event(p_post_id uuid,p_event_id uuid,p_revision timestamptz)
returns boolean language plpgsql security definer set search_path='' as $$
declare e public.events;
begin
  perform 1 from public.profiles where id=auth.uid() and status='active' for share;
  if not found then raise exception 'Active account required' using errcode='42501'; end if;
  perform 1 from public.posts where id=p_post_id and event_id=p_event_id and author_id=auth.uid()
    and content_type='event' and status='published' and published_at<=now() for update;
  if not found then raise exception 'Event post unavailable' using errcode='42501'; end if;
  select * into e from public.events where id=p_event_id and created_by=auth.uid()
    and status='published' and source_kind='self_managed' for update;
  if not found then raise exception 'Organizer required' using errcode='42501'; end if;
  if e.cancelled_at is not null then return true; end if;
  if e.updated_at is distinct from p_revision then raise exception 'Reload event' using errcode='40001'; end if;
  update public.events set cancelled_at=clock_timestamp(),registration_url=null,online_url=null where id=e.id;
  return true;
end $$;

-- event_group_action locks the event for share. Both initial joins and re-joins use INSERT ... ON CONFLICT.
create function public.guard_group_admission() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from public.events where id=new.event_id and cancelled_at is not null) then
    raise exception 'Event cancelled' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function public.guard_group_admission() from public,anon,authenticated;
create trigger guard_group_admission before insert on public.event_group_members
  for each row execute function public.guard_group_admission();

CREATE OR REPLACE FUNCTION public.event_group_snapshot(p_event_id uuid, p_before uuid DEFAULT NULL::uuid, p_after uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare event_row public.events; member_status text; rows jsonb := '[]'::jsonb; boundary bigint; older boolean := false; newer boolean := false;
begin
  if not exists(select 1 from public.profiles where id = auth.uid() and status = 'active') then raise exception 'Active account required' using errcode = '42501'; end if;
  select * into event_row from public.events where id = p_event_id and status = 'published';
  if not found then raise exception 'Event unavailable' using errcode = '42501'; end if;
  select status into member_status from public.event_group_members where event_id = p_event_id and profile_id = auth.uid();
  if member_status = 'active' then
    if p_before is not null and p_after is not null then raise exception 'Invalid cursor' using errcode = '22023'; end if;
    if p_before is not null or p_after is not null then
      select seq into boundary from public.event_group_messages where event_id = p_event_id and id = coalesce(p_before, p_after);
      if not found then raise exception 'Invalid cursor' using errcode = '22023'; end if;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'seq', m.seq::text, 'thread_id', m.event_id,
      'removed',m.removed_at is not null,'sender_id', m.sender_id, 'client_token', m.client_token, 'body', m.body, 'created_at', m.created_at,
      'sender_deleted',p.deleted_at is not null,'sender_name', coalesce(p.display_name, 'xx')) order by m.seq), '[]'::jsonb) into rows
    from (select * from public.group_display_messages where event_id = p_event_id
      and seq > public.chat_cleared_seq('group',p_event_id) and (p_before is null or seq < boundary) and (p_after is null or seq > boundary)
      order by case when p_after is not null then seq end asc, seq desc limit 50) m
    left join public.profiles p on p.id = m.sender_id and (p.status = 'active' or p.deleted_at is not null);
    if jsonb_array_length(rows) > 0 then
      select exists(select 1 from public.group_display_messages where event_id = p_event_id and seq > public.chat_cleared_seq('group',p_event_id) and seq < (rows->0->>'seq')::bigint) into older;
      select exists(select 1 from public.group_display_messages where event_id = p_event_id and seq > (rows->-1->>'seq')::bigint) into newer;
    end if;
  end if;
  return jsonb_build_object('event_id', p_event_id, 'cancelled', event_row.cancelled_at is not null, 'title', event_row.title, 'organizer_id', event_row.created_by,
    'enabled', exists(select 1 from public.event_groups where event_id = p_event_id), 'membership', member_status,
    'cleared_seq', public.chat_cleared_seq('group',p_event_id)::text, 'page', jsonb_build_object('messages', rows, 'has_older', older), 'has_newer', newer);
end $function$;

alter table public.comments add column author_deleted_at timestamptz;
create policy hide_deleted_comments on public.comments as restrictive for all
  using (author_deleted_at is null) with check (author_deleted_at is null);

create function public.delete_own_comment(p_comment_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare c public.comments;
begin
  perform 1 from public.profiles where id=auth.uid() and status='active' for share;
  if not found then raise exception 'Active account required' using errcode='42501'; end if;
  select * into c from public.comments where id=p_comment_id and author_id=auth.uid() and status='published' for update;
  if not found then raise exception 'Own comment required' using errcode='42501'; end if;
  if c.author_deleted_at is not null then return true; end if;
  if not public.comment_visible(c.id) then raise exception 'Comment unavailable' using errcode='42501'; end if;
  update public.comments set author_deleted_at=clock_timestamp() where id=c.id;
  return true;
end $$;
revoke all on function public.delete_own_comment(uuid), public.cancel_owned_event(uuid,uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.delete_own_comment(uuid), public.cancel_owned_event(uuid,uuid,timestamptz) to authenticated;

CREATE OR REPLACE FUNCTION public.guard_comment_thread()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare target public.comments;
begin
  if tg_op='UPDATE' then
    if new.id<>old.id or new.author_id<>old.author_id or new.post_id<>old.post_id
      or new.parent_id is distinct from old.parent_id or (new.reply_to_id is distinct from old.reply_to_id and not (
        new.reply_to_id is null and (current_setting('role')='service_role' or
          (current_setting('role')='none' and pg_has_role(session_user,'service_role','usage'))))) then
      raise exception 'Comment identity and ancestry are immutable' using errcode='22023';
    end if;
    return new;
  end if;
  if auth.uid() is not null then
    if exists(select from public.posts p join public.dm_blocks b on
      (b.blocker_id,b.target_id) in ((p.author_id,auth.uid()),(auth.uid(),p.author_id)) where p.id=new.post_id)
      then raise exception '暂时无法互动' using errcode='42501'; end if;
    if new.author_id<>auth.uid() or not exists(select 1 from public.profiles where id=auth.uid() and status='active')
      or not exists(select 1 from public.posts p join public.profiles a on a.id=p.author_id
        where p.id=new.post_id and p.status='published' and a.status='active' and a.is_public) then
      raise exception 'Active account and public post required' using errcode='42501';
    end if;
  end if;
  if new.parent_id is null then
    if new.reply_to_id is not null then raise exception 'Reply root required' using errcode='22023'; end if;
  else
    -- Serialize a reply with author deletion of either its root or its direct target.
    perform 1 from public.comments where id in (new.parent_id,new.reply_to_id) order by id for share;
    if not public.comment_visible(new.parent_id) or not exists(select 1 from public.comments
      where id=new.parent_id and parent_id is null and post_id=new.post_id) then
      raise exception 'Visible same-post root required' using errcode='42501';
    end if;
    if new.reply_to_id is not null then
      select * into target from public.comments where id=new.reply_to_id;
      if not found or not public.comment_visible(target.id) or target.post_id<>new.post_id
        or coalesce(target.parent_id,target.id)<>new.parent_id then
        raise exception 'Invalid reply target' using errcode='42501';
      end if;
    end if;
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.comment_visible(p_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists(select 1 from public.comments c
    join public.posts p on p.id=c.post_id join public.profiles a on a.id=p.author_id
    join public.profiles ca on ca.id=c.author_id
    where public.viewer_can_read_post(c.post_id) and not public.viewer_blocks(c.author_id)
      and not exists(select from public.comment_reports cr where cr.reporter_id=auth.uid() and cr.comment_id in (c.id,c.parent_id))
      and c.id=p_id and c.author_deleted_at is null and c.status='published' and p.status='published'
      and a.status='active' and a.is_public and (ca.status='active' or ca.deleted_at is not null)
      and (c.parent_id is null or exists(select 1 from public.comments r
        join public.profiles ra on ra.id=r.author_id
        where not public.viewer_blocks(r.author_id) and r.id=c.parent_id and r.post_id=c.post_id and r.parent_id is null
          and r.status='published' and (ra.status='active' or ra.deleted_at is not null))))
$function$;

CREATE OR REPLACE FUNCTION public.read_post_comments(p_post_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'author_id',case when c.author_deleted_at is null and a.deleted_at is null then c.author_id end,'deleted',c.author_deleted_at is not null,
    'body',case when c.author_deleted_at is null then c.body else '该评论已删除' end,
    'parent_id',c.parent_id,'reply_to_id',c.reply_to_id,'created_at',c.created_at,
    'display_name',case when c.author_deleted_at is not null then null when a.deleted_at is not null then '已注销用户' when a.is_public or a.id=auth.uid() then a.display_name else null end)
    order by c.created_at,c.id),'[]'::jsonb)
  from public.comments c join public.profiles a on a.id=c.author_id
  where c.post_id=p_post_id and (public.comment_visible(c.id) or
    (c.author_deleted_at is not null and c.parent_id is null and exists(
      select from public.comments child where child.parent_id=c.id and public.comment_visible(child.id))))
$function$;

create or replace function public.activity_inbox_rows()
returns table(item_key text, category text, kind text, post_id uuid, comment_id uuid,
  title text, body text, actor_name text, quantity bigint, occurred_at timestamptz)
language sql stable security definer set search_path='' as $$
  with actor as (
    select id from public.profiles where id=auth.uid() and status='active'
  ), own_posts as (
    select p.id,p.title from public.posts p join actor a on a.id=p.author_id
    join public.profiles author on author.id=p.author_id
    where p.status='published' and author.is_public
  )
  select 'post_like:'||p.id,'appreciation','post_like',p.id,null::uuid,p.title,null::text,null::text,count(*),max(l.created_at)
  from own_posts p join public.post_likes l on l.post_id=p.id
  join public.profiles u on u.id=l.profile_id and u.status='active'
  where l.profile_id<>auth.uid() group by p.id,p.title
  union all
  select 'post_save:'||p.id,'appreciation','post_save',p.id,null::uuid,p.title,null::text,null::text,count(*),max(s.created_at)
  from own_posts p join public.saved_items s on s.post_id=p.id
  join public.profiles u on u.id=s.profile_id and u.status='active'
  where s.profile_id<>auth.uid() group by p.id,p.title
  union all
  select 'comment_like:'||c.id,'appreciation','comment_like',c.post_id,c.id,p.title,left(c.body,400),null::text,count(*),max(l.created_at)
  from public.comments c join actor a on a.id=c.author_id join public.posts p on p.id=c.post_id
  join public.comment_likes l on l.comment_id=c.id
  join public.profiles u on u.id=l.profile_id and u.status='active'
  where l.profile_id<>auth.uid() and public.comment_visible(c.id) group by c.id,c.post_id,p.title,c.body
  union all
  select 'followers','followers','follow',null::uuid,null::uuid,null::text,null::text,null::text,count(*),max(f.created_at)
  from public.profile_follows f join actor a on a.id=f.following_id
  join public.profiles u on u.id=f.follower_id and u.status='active'
  where f.follower_id<>auth.uid() having count(*)>0
  union all
  select 'comment:'||c.id,'discussion',case when exists(
    select from public.comments addressed where addressed.id=coalesce(c.reply_to_id,c.parent_id)
      and addressed.author_id=a.id and addressed.post_id=c.post_id and public.comment_visible(addressed.id)
    ) then 'reply' else 'comment' end,
    c.post_id,c.id,p.title,left(c.body,400),case when u.is_public then u.display_name else null end,1::bigint,c.created_at
  from public.comments c join public.posts p on p.id=c.post_id
  join public.profiles u on u.id=c.author_id
  cross join actor a
  where c.author_id<>a.id and public.comment_visible(c.id) and (
    p.author_id=a.id or exists(select 1 from public.comments addressed
      where addressed.id=coalesce(c.reply_to_id,c.parent_id) and addressed.author_id=a.id
        and addressed.post_id=c.post_id and public.comment_visible(addressed.id)))
$$;

create or replace function public.profile_received_saves(p_profile_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('received_saves', (
    select count(*) from public.saved_items s join public.posts n on n.id=s.post_id
    where n.author_id=p.id and s.profile_id<>p.id and n.status='published'
  )) from public.profiles p
  where p.id=p_profile_id and p.status='active' and (p.is_public or p.id=auth.uid());
$$;

create or replace function public.read_my_report_details() returns table(kind text, report_id uuid, status text, created_at timestamptz, reason text, subject text)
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
    union all select 'comment',r.id,r.status,r.created_at,r.details,
      case when p.id is null then '原帖已不可见 · '||left(r.comment_id::text,8)
        else '《'||coalesce(nullif(btrim(p.title),''),'无标题帖子')||'》下的评论' end
      from public.comment_reports r
      left join public.posts p on p.id=r.post_id and p.status='published' and p.published_at<=now()
        and public.viewer_can_read_post(p.id)
      where r.reporter_id=auth.uid()
    union all select case when r.message_id is null then 'conversation' else 'direct' end,
      r.id,r.status,r.created_at,r.reason,
      coalesce(p.display_name || ' · ' || p.account_number,left(coalesce(r.message_id,r.thread_id)::text,8))
      from public.dm_reports r
      join public.dm_threads t on t.id=r.thread_id and auth.uid() in (t.person_a,t.person_b)
      left join public.profiles p on p.id=case when t.person_a=auth.uid() then t.person_b else t.person_a end
        and p.status='active' and p.is_public and p.deleted_at is null and not public.viewer_blocks(p.id)
        and not exists(select from public.dm_blocks b where b.blocker_id=p.id and b.target_id=auth.uid())
      where r.reporter_id=auth.uid()
    union all select case when r.message_id is null then 'group' else 'group_message' end,
      r.id,r.status,r.created_at,r.reason,
      coalesce(nullif(btrim(e.title),''),left(coalesce(r.message_id,r.event_id)::text,8))
      from public.event_group_reports r
      left join public.events e on e.id=r.event_id and e.status='published' and not public.viewer_blocks(e.created_by)
        and exists(select from public.event_group_members m join public.profiles me on me.id=m.profile_id
          where m.event_id=e.id and m.profile_id=auth.uid() and m.status='active' and me.status='active')
      where r.reporter_id=auth.uid()
  ) receipts order by created_at desc,id desc
$$;

create or replace function public.recommended_feed_v1(p_interest_ids uuid[] default '{}', p_limit integer default 30)
returns table(post_id uuid)
language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid:=auth.uid(); interests text[]; items jsonb; chosen record;
  selected uuid[]:='{}'; authors uuid[]:='{}'; topics text[]:='{}';
  last_author uuid; last_topic text; explore boolean; different_author boolean;
  target integer:=greatest(1,least(coalesce(p_limit,30),30));
begin
  if coalesce(cardinality(p_interest_ids),0)>5 or array_position(p_interest_ids,null) is not null then
    raise exception 'At most five topic interests' using errcode='22023';
  end if;
  if actor is not null and not exists(select 1 from public.profiles where id=actor and status='active') then
    raise exception 'Active account required' using errcode='42501';
  end if;
  select array_agg(distinct lower(normalize(t.label,NFKC))) into interests
    from public.tags t where t.is_active and t.id=any(p_interest_ids);
  with eligible as not materialized (
    select p.* from public.posts p where public.discovery_eligible_post(p.id)
      and not exists(select 1 from public.post_hides h where h.profile_id=actor and h.post_id=p.id)
      and (p.content_type<>'event' or exists(select 1 from public.events e where e.id=p.event_id and e.status='published' and e.cancelled_at is null and coalesce(e.ends_at,e.starts_at)>now()))
  ), recent as (select id from eligible order by published_at desc,id limit 120),
  relevant as (select p.id from eligible p where exists(select 1 from public.post_tags pt join public.tags t on t.id=pt.tag_id
      where pt.post_id=p.id and t.is_active and lower(normalize(t.label,NFKC))=any(interests)) order by p.published_at desc,p.id limit 120),
  network as (select p.id from eligible p where exists(select 1 from public.profile_follows f where f.follower_id=actor and f.following_id=p.author_id)
      order by p.published_at desc,p.id limit 60),
  author_latest as (select distinct on(p.author_id) p.id,p.published_at from eligible p order by p.author_id,p.published_at desc,p.id),
  discover as (select id from author_latest order by published_at desc,id limit 60),
  candidates as (select id from recent union select id from relevant union select id from network union select id from discover),
  feedback as (
    select l.post_id,l.profile_id,1 strength from public.post_likes l join candidates c on c.id=l.post_id
    union all select s.post_id,s.profile_id,2 from public.saved_items s join candidates c on c.id=s.post_id
    union all select r.post_id,r.author_id,2 from public.comments r join candidates c on c.id=r.post_id where public.comment_visible(r.id)
  ), real_feedback as (
    select f.post_id,f.profile_id,max(f.strength) strength from feedback f
    join public.posts p on p.id=f.post_id and p.author_id<>f.profile_id
    join public.profiles a on a.id=f.profile_id and a.status='active'
    join auth.users u on u.id=a.id
    where not coalesce(u.raw_app_meta_data ? 'seaxx_seed',false) and coalesce(u.email,'') !~* '@seaxx\.(invalid|test)$'
      and not exists(select 1 from public.discovery_exclusions x where x.profile_id=a.id)
    group by f.post_id,f.profile_id
  ), signals as (
    select p.id,p.author_id,p.published_at,
      coalesce((select count(distinct lower(normalize(t.label,NFKC))) from public.post_tags pt join public.tags t on t.id=pt.tag_id
        where pt.post_id=p.id and t.is_active and lower(normalize(t.label,NFKC))=any(interests)),0) matches,
      (select min(lower(normalize(t.label,NFKC))) from public.post_tags pt join public.tags t on t.id=pt.tag_id where pt.post_id=p.id and t.is_active) topic,
      1.0/(1.0+extract(epoch from (now()-p.published_at))/86400.0/
        case when p.content_type in('experience','pitfall','resource_recommendation') then 30.0 else 7.0 end) freshness,
      coalesce((select sum(f.strength) from real_feedback f where f.post_id=p.id),0) feedback,
      exists(select 1 from public.profile_follows f where f.follower_id=actor and f.following_id=p.author_id) followed
    from public.posts p join candidates c on c.id=p.id
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'author',s.author_id,'topic',s.topic,'published',s.published_at,
    'explore',s.published_at>=now()-interval '7 days' and s.feedback<3,
    'score',4.0*least(s.matches,2)/greatest(1,least(coalesce(cardinality(interests),0),2))
      +2.0*s.freshness+least(1.0,ln(1.0+s.feedback)/ln(11.0))+case when s.followed then 0.5 else 0 end)), '[]') into items from signals s;
  -- Deterministic greedy reranking; no impression ledger or per-user history.
  while cardinality(selected)<target loop
    select exists(select 1 from jsonb_array_elements(items) j where not (j->>'id')::uuid=any(selected) and (j->>'author')::uuid is distinct from last_author) into different_author;
    explore:=(cardinality(selected)+1)%6=0 and exists(select 1 from jsonb_array_elements(items) j
      where not (j->>'id')::uuid=any(selected) and (j->>'explore')::boolean
        and (not different_author or (j->>'author')::uuid is distinct from last_author));
    select (j->>'id')::uuid id,(j->>'author')::uuid author,j->>'topic' topic into chosen
      from jsonb_array_elements(items) j where not (j->>'id')::uuid=any(selected)
        and (not explore or (j->>'explore')::boolean)
      order by (different_author and (j->>'author')::uuid=last_author) asc nulls first,
        (j->>'score')::numeric/(1.0+0.75*(select count(*) from unnest(authors) a where a=(j->>'author')::uuid)
          +0.25*(select count(*) from unnest(topics) t where t=j->>'topic')
          +case when j->>'topic' is not null and j->>'topic'=last_topic then 0.5 else 0 end) desc,
        (j->>'published')::timestamptz desc,j->>'id';
    if not found then exit; end if;
    selected:=array_append(selected,chosen.id); authors:=array_append(authors,chosen.author); topics:=array_append(topics,chosen.topic);
    last_author:=chosen.author; last_topic:=chosen.topic;
    post_id:=chosen.id; return next;
  end loop;
end $$;
