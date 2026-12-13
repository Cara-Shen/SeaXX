alter table public.profiles add column deleted_at timestamptz;

-- Keep the anonymous identity used by retained conversations after Auth removal.
do $$
declare fk name;
begin
  select c.conname into strict fk from pg_catalog.pg_constraint c
  where c.contype='f' and c.conrelid='public.profiles'::regclass and c.confrelid='auth.users'::regclass
    and c.conkey=array[(select attnum from pg_catalog.pg_attribute where attrelid=c.conrelid and attname='id')]
    and c.confkey=array[(select attnum from pg_catalog.pg_attribute where attrelid=c.confrelid and attname='id')];
  execute format('alter table public.profiles drop constraint %I', fk);
end $$;

alter policy "users update own profile" on public.profiles
  using (auth.uid()=id and deleted_at is null) with check (auth.uid()=id and deleted_at is null);

-- A still-valid JWT cannot publish new posts or refill the post-media prefix after purge.
alter policy "users create posts" on public.posts with check
  (auth.uid()=author_id and exists(select from public.profiles where id=auth.uid() and deleted_at is null));
alter policy "authenticated users upload own post media" on storage.objects with check
  (bucket_id='post-media' and (storage.foldername(name))[1]=auth.uid()::text
   and exists(select from public.profiles where id=auth.uid() and deleted_at is null));

-- Direct owner writes must serialize with purge_account_data locking the profile.
alter policy "users create own saves" on public.saved_items with check
  (auth.uid()=profile_id and exists(select from public.profiles where id=auth.uid() and deleted_at is null for key share));
alter policy "users manage own contacts" on public.profile_contacts with check
  (auth.uid()=profile_id and exists(select from public.profiles where id=auth.uid() and deleted_at is null for key share));
alter policy "users create organizations" on public.organizations with check
  (auth.uid()=created_by and exists(select from public.profiles where id=auth.uid() and deleted_at is null for key share));
alter policy "users create events" on public.events with check
  (auth.uid()=created_by and exists(select from public.profiles where id=auth.uid() and deleted_at is null for key share));
alter policy "users create tools" on public.tools with check
  (auth.uid()=created_by and exists(select from public.profiles where id=auth.uid() and deleted_at is null for key share));
alter policy "users submit reports" on public.reports with check
  (auth.uid()=reporter_id and exists(select from public.profiles where id=auth.uid() and deleted_at is null for key share));
alter policy "authors update comments" on public.comments
  using (auth.uid()=author_id and exists(select from public.profiles where id=auth.uid() and deleted_at is null))
  with check (auth.uid()=author_id and exists(select from public.profiles where id=auth.uid() and deleted_at is null for key share));

create function public.purge_account_data(p_user uuid, p_delete_content boolean default false)
returns void language plpgsql security definer set search_path='' as $$
declare owned_events uuid[]; removed_comments uuid[];
begin
  if p_user is null or p_delete_content is null then raise exception 'Invalid deletion request'; end if;
  perform 1 from public.profiles where id=p_user for update;
  if not found then return; end if;

  delete from public.reports where post_id in (select id from public.posts where author_id=p_user);
  delete from public.comment_reports where post_id in (select id from public.posts where author_id=p_user);
  delete from public.posts where author_id=p_user;

  select array(select id from public.events where created_by=p_user for update) into owned_events;
  if exists(select from public.posts where event_id=any(owned_events))
    or exists(select from public.post_events where event_id=any(owned_events)) then
    raise exception 'Another post references an owned event' using errcode='SX001';
  end if;
  if exists(select from public.organizations where created_by=p_user)
    or exists(select from public.tools where created_by=p_user) then
    raise exception 'Transfer the owned organization or tool before closing this account' using errcode='SX001';
  end if;
  delete from public.reports where event_id=any(owned_events);
  delete from public.event_group_reports where event_id=any(owned_events);
  delete from public.event_group_messages where event_id=any(owned_events);
  delete from public.event_group_members where event_id=any(owned_events);
  delete from public.event_groups where event_id=any(owned_events);
  delete from public.chat_preferences where kind='group' and conversation_id=any(owned_events);
  delete from public.events where id=any(owned_events);

  if p_delete_content then
    -- The parent FK also removes other people's replies in the deleted root threads.
    select array(select c.id from public.comments c where c.author_id=p_user or c.parent_id in
      (select id from public.comments where author_id=p_user and parent_id is null) for update) into removed_comments;
    update public.comments set reply_to_id=null where reply_to_id=any(removed_comments) and not (id=any(removed_comments));
    delete from public.comment_reports where comment_id=any(removed_comments);
    delete from public.comments where author_id=p_user;
    delete from public.dm_reports where message_id in (select id from public.dm_messages where sender_id=p_user);
    delete from public.dm_messages where sender_id=p_user;
    delete from public.event_group_reports where message_id in (select id from public.event_group_messages where sender_id=p_user);
    delete from public.event_group_messages where sender_id=p_user;
  end if;

  delete from public.profile_contacts where profile_id=p_user;
  delete from public.profile_company_details where profile_id=p_user;
  delete from public.organization_memberships where profile_id=p_user;
  delete from public.post_profiles where profile_id=p_user;
  delete from public.profile_follows where follower_id=p_user or following_id=p_user;
  delete from public.saved_items where profile_id=p_user or saved_profile_id=p_user;
  delete from public.post_likes where profile_id=p_user;
  delete from public.post_hides where profile_id=p_user;
  delete from public.comment_likes where profile_id=p_user;
  delete from public.comment_hides where profile_id=p_user;
  delete from public.comment_saves where profile_id=p_user;
  delete from public.dm_blocks where blocker_id=p_user or target_id=p_user;
  delete from public.dm_message_hides where profile_id=p_user;
  delete from public.chat_preferences where profile_id=p_user;
  delete from public.post_mentions where recipient_id=p_user;
  delete from public.post_view_windows where profile_id=p_user;
  delete from public.discovery_exclusions where profile_id=p_user;
  update public.event_group_members set status='left' where profile_id=p_user and status<>'left';

  update public.profiles set display_name='已注销用户',avatar_path=null,bio=null,role_title=null,
    region=null,industry=null,expertise_summary=null,is_public=false,is_resource_listed=false,
    status='archived',deleted_at=now() where id=p_user and deleted_at is null;
  delete from public.search_documents where profile_id=p_user;
end $$;
revoke all on function public.purge_account_data(uuid,boolean) from public,anon,authenticated;
grant execute on function public.purge_account_data(uuid,boolean) to service_role;

-- Storage is cleared for both choices. Readers must not try to fetch a deleted picture.
create function public.dm_retained_body(p_sender uuid,p_body text) returns text
language sql stable security invoker set search_path='' as $$
  select case when p_body like 'seaxx://dm-image/%' and exists
    (select from public.profiles where id=p_sender and deleted_at is not null)
    then '图片已删除' else p_body end
$$;
revoke all on function public.dm_retained_body(uuid,text) from public,anon,authenticated;

create or replace view public.dm_display_messages as
 select m.id,m.seq,m.thread_id,m.sender_id,m.client_token,
   case when r.message_id is not null then '消息已撤回' else public.dm_retained_body(m.sender_id,m.body) end as body,m.created_at,m as original
 from public.dm_messages m left join public.dm_message_recalls r on r.message_id=m.id
 where not exists(select 1 from public.dm_message_hides h where h.profile_id=auth.uid() and h.message_id=m.id);

CREATE OR REPLACE FUNCTION public._dm_message_json(p_message public.dm_messages)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('id',p_message.id,'seq',p_message.seq::text,'thread_id',p_message.thread_id,
   'sender_id',p_message.sender_id,'client_token',p_message.client_token,
   'body',case when exists(select 1 from public.dm_message_recalls where message_id=p_message.id) then '消息已撤回' else public.dm_retained_body(p_message.sender_id,p_message.body) end,
   'created_at',p_message.created_at,'recalled',exists(select 1 from public.dm_message_recalls where message_id=p_message.id),
   'quote',(select case when public.dm_original_visible(c.quote_id) and q.thread_id=p_message.thread_id
      then jsonb_build_object('id',q.id,'body',left(public.dm_retained_body(q.sender_id,q.body),400)) else jsonb_build_object('id',c.quote_id,'unavailable',true) end
      from public.dm_message_contexts c left join public.dm_messages q on q.id=c.quote_id
      where c.message_id=p_message.id and c.quote_id is not null
        and not exists(select 1 from public.dm_message_recalls where message_id=p_message.id)))
$function$;

CREATE OR REPLACE FUNCTION public.chat_inbox_rows()
 RETURNS TABLE(kind text, id uuid, peer_id uuid, name text, preview text, created_at timestamp with time zone, last_seq bigint, unread bigint, pinned boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select 'direct',t.id,case when p.deleted_at is null then p.id end,case when p.deleted_at is not null then '已注销用户' when p.is_public then p.display_name else 'xx' end,
   latest.body,latest.created_at,latest.seq,
   (select count(*) from public.dm_display_messages x where x.thread_id=t.id and x.sender_id<>auth.uid() and x.seq>greatest(own.last_read_seq,coalesce(pref.cleared_seq,0))),coalesce(pref.pinned,false)
 from public.dm_members own join public.dm_threads t on t.id=own.thread_id
 join public.profiles p on p.id=case when t.person_a=auth.uid() then t.person_b else t.person_a end
 left join public.chat_preferences pref on pref.profile_id=auth.uid() and pref.kind='direct' and pref.conversation_id=t.id
 cross join lateral(select * from public.dm_display_messages where thread_id=t.id and seq>coalesce(pref.cleared_seq,0) order by seq desc limit 1) latest
 where own.profile_id=auth.uid() and public.dm_can_read_thread(t.id)
 union all
 select 'group',e.id,null::uuid,e.title,coalesce(latest.body,'还没有消息'),coalesce(latest.created_at,g.created_at),coalesce(latest.seq,0),
   (select count(*) from public.event_group_messages x where x.event_id=e.id and x.sender_id<>auth.uid() and x.seq>greatest(own.last_read_seq,coalesce(pref.cleared_seq,0))),coalesce(pref.pinned,false)
 from public.event_group_members own join public.events e on e.id=own.event_id join public.event_groups g on g.event_id=e.id
 left join public.chat_preferences pref on pref.profile_id=auth.uid() and pref.kind='group' and pref.conversation_id=e.id
 left join lateral(select * from public.event_group_messages where event_id=e.id and seq>coalesce(pref.cleared_seq,0) order by seq desc limit 1) latest on true
 where own.profile_id=auth.uid() and public.event_group_access(e.id) and (not coalesce(pref.hidden,false) or latest.seq is not null)
$function$;

CREATE OR REPLACE FUNCTION public.comment_visible(p_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists(select 1 from public.comments c
    join public.posts p on p.id=c.post_id join public.profiles a on a.id=p.author_id
    join public.profiles ca on ca.id=c.author_id
    where c.id=p_id and c.status='published' and p.status='published'
      and a.status='active' and a.is_public and (ca.status='active' or ca.deleted_at is not null)
      and (c.parent_id is null or exists(select 1 from public.comments r
        join public.profiles ra on ra.id=r.author_id
        where r.id=c.parent_id and r.post_id=c.post_id and r.parent_id is null
          and r.status='published' and (ra.status='active' or ra.deleted_at is not null))))
$function$;

CREATE OR REPLACE FUNCTION public.dm_inbox(p_before bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with candidates as (
    select latest.seq last_seq, jsonb_build_object('thread_id', t.id, 'peer_id', p.id,
      'last_seq', latest.seq::text,'peer_deleted',p.deleted_at is not null,
      'name', case when p.deleted_at is not null then '已注销用户' when p.is_public then p.display_name else 'xx' end,
      'role', case when p.is_public then p.role_title else null end,
      'preview', latest.body, 'created_at', latest.created_at,
      'unread', (select count(*) from public.dm_display_messages where thread_id = t.id and sender_id <> auth.uid() and seq > greatest(own.last_read_seq,public.chat_cleared_seq('direct',t.id)))) item
    from public.dm_members own join public.dm_threads t on t.id = own.thread_id
    join public.profiles p on p.id = case when t.person_a = auth.uid() then t.person_b else t.person_a end
    cross join lateral (select * from public.dm_display_messages where thread_id = t.id and seq > public.chat_cleared_seq('direct',t.id) order by seq desc limit 1) latest
    where own.profile_id = auth.uid() and public.dm_can_read_thread(t.id) and (p_before is null or latest.seq < p_before)
    order by latest.seq desc limit 51
  ), page as (select * from candidates order by last_seq desc limit 50)
  select jsonb_build_object('entries',coalesce((select jsonb_agg(item order by last_seq desc) from page),'[]'::jsonb),
    'has_older',(select count(*) > 50 from candidates))
$function$;

CREATE OR REPLACE FUNCTION public.dm_thread(p_thread_id uuid DEFAULT NULL::uuid, p_peer_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t public.dm_threads; peer public.profiles; own_block boolean; blocked boolean;
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id = auth.uid() and status = 'active') then
    raise exception 'Chat unavailable' using errcode = '42501';
  end if;
  if p_thread_id is not null then
    if p_peer_id is not null or not public.dm_can_read_thread(p_thread_id) then raise exception 'Chat unavailable' using errcode = '42501'; end if;
    select * into t from public.dm_threads where id = p_thread_id;
    p_peer_id := case when t.person_a = auth.uid() then t.person_b else t.person_a end;
  else
    if p_peer_id is null or p_peer_id = auth.uid() then raise exception 'Chat unavailable' using errcode = '42501'; end if;
    select * into t from public.dm_threads where person_a = least(auth.uid(),p_peer_id) and person_b = greatest(auth.uid(),p_peer_id);
  end if;
  select * into peer from public.profiles where id = p_peer_id;
  if peer.id is null or (t.id is null and (not peer.is_public or peer.status <> 'active')) then raise exception 'Chat unavailable' using errcode = '42501'; end if;
  own_block := exists(select 1 from public.dm_blocks where blocker_id = auth.uid() and target_id = p_peer_id);
  blocked := own_block or exists(select 1 from public.dm_blocks where blocker_id = p_peer_id and target_id = auth.uid());
  return jsonb_build_object('thread_id', t.id, 'peer_id', peer.id,
    'name', case when peer.deleted_at is not null then '已注销用户' when peer.is_public then peer.display_name else 'xx' end,
    'role', case when peer.is_public then peer.role_title else null end,
    'peer_deleted',peer.deleted_at is not null,'own_block', own_block, 'can_send', not blocked and peer.status = 'active',
    'cleared_seq', public.chat_cleared_seq('direct',t.id)::text, 'page', public._dm_page(t.id));
end $function$;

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
      'sender_id', m.sender_id, 'client_token', m.client_token, 'body', m.body, 'created_at', m.created_at,
      'sender_deleted',p.deleted_at is not null,'sender_name', coalesce(p.display_name, 'xx')) order by m.seq), '[]'::jsonb) into rows
    from (select * from public.event_group_messages where event_id = p_event_id
      and seq > public.chat_cleared_seq('group',p_event_id) and (p_before is null or seq < boundary) and (p_after is null or seq > boundary)
      order by case when p_after is not null then seq end asc, seq desc limit 50) m
    left join public.profiles p on p.id = m.sender_id and (p.status = 'active' or p.deleted_at is not null);
    if jsonb_array_length(rows) > 0 then
      select exists(select 1 from public.event_group_messages where event_id = p_event_id and seq > public.chat_cleared_seq('group',p_event_id) and seq < (rows->0->>'seq')::bigint) into older;
      select exists(select 1 from public.event_group_messages where event_id = p_event_id and seq > (rows->-1->>'seq')::bigint) into newer;
    end if;
  end if;
  return jsonb_build_object('event_id', p_event_id, 'title', event_row.title, 'organizer_id', event_row.created_by,
    'enabled', exists(select 1 from public.event_groups where event_id = p_event_id), 'membership', member_status,
    'cleared_seq', public.chat_cleared_seq('group',p_event_id)::text, 'page', jsonb_build_object('messages', rows, 'has_older', older), 'has_newer', newer);
end $function$;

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
    if new.author_id<>auth.uid() or not exists(select 1 from public.profiles where id=auth.uid() and status='active')
      or not exists(select 1 from public.posts p join public.profiles a on a.id=p.author_id
        where p.id=new.post_id and p.status='published' and a.status='active' and a.is_public) then
      raise exception 'Active account and public post required' using errcode='42501';
    end if;
  end if;
  if new.parent_id is null then
    if new.reply_to_id is not null then raise exception 'Reply root required' using errcode='22023'; end if;
  else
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

CREATE OR REPLACE FUNCTION public.read_post_comments(p_post_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'author_id',case when a.deleted_at is null then c.author_id end,'body',c.body,
    'parent_id',c.parent_id,'reply_to_id',c.reply_to_id,'created_at',c.created_at,
    'display_name',case when a.deleted_at is not null then '已注销用户' when a.is_public or a.id=auth.uid() then a.display_name else null end)
    order by c.created_at,c.id),'[]'::jsonb)
  from public.comments c join public.profiles a on a.id=c.author_id
  where c.post_id=p_post_id and public.comment_visible(c.id)
$function$;

CREATE OR REPLACE FUNCTION public.read_saved_comments(p_before_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_before_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501'; end if;
  if (p_before_at is null)<>(p_before_id is null) then raise exception 'Complete cursor required' using errcode='22023'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(r) order by r.saved_at desc,r.id desc),'[]'::jsonb) from (
    select c.id,c.post_id,case when a.deleted_at is null then c.author_id end as author_id,c.body,p.title as post_title,s.profile_id,s.created_at as saved_at,
      case when a.deleted_at is not null then '已注销用户' when a.is_public or a.id=auth.uid() then a.display_name else null end as display_name
    from public.comment_saves s join public.comments c on c.id=s.comment_id
      join public.posts p on p.id=c.post_id join public.profiles a on a.id=c.author_id
    where s.profile_id=auth.uid() and public.comment_visible(c.id)
      and (p_before_at is null or (s.created_at,s.comment_id)<(p_before_at,p_before_id))
    order by s.created_at desc,s.comment_id desc limit 51
  ) r);
end $function$;
