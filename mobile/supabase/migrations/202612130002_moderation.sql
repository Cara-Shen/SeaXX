-- Moderation evidence and policy acknowledgements are accessible only through scoped RPCs.
create table public.app_admins (profile_id uuid primary key references public.profiles);
create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(), admin_id uuid not null references public.profiles,
  action text not null, target_kind text not null, target_id uuid not null,
  target_author_id uuid references public.profiles, note text check (length(note)<=1000),
  created_at timestamptz not null default now()
);
create index moderation_actions_by_author on public.moderation_actions(target_author_id,created_at desc);
create table public.blocked_terms (term text primary key check (length(btrim(term)) between 1 and 200));
create table public.policy_acceptances (
  profile_id uuid not null references public.profiles, version text not null,
  accepted_at timestamptz not null default now(), primary key(profile_id,version)
);
alter table public.app_admins enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.blocked_terms enable row level security;
alter table public.policy_acceptances enable row level security;
revoke all on public.app_admins, public.moderation_actions, public.blocked_terms, public.policy_acceptances from public, anon, authenticated;

alter table public.event_group_reports drop constraint event_group_reports_status_check;
update public.event_group_reports set status='resolved' where status='reviewed';
alter table public.event_group_reports add check(status in ('submitted','reviewing','resolved','dismissed'));
alter table public.dm_messages add column removed_at timestamptz;
alter table public.event_group_messages add column removed_at timestamptz;
create index reports_personal_post on public.reports(reporter_id,post_id) where post_id is not null;
create index comment_reports_personal on public.comment_reports(reporter_id,comment_id);
create index dm_reports_personal on public.dm_reports(reporter_id,message_id);
create index group_reports_personal on public.event_group_reports(reporter_id,message_id);

-- Apply the same follow invariant to blocks made by an older client.
delete from public.profile_follows f using public.dm_blocks b
 where (f.follower_id,f.following_id) in ((b.blocker_id,b.target_id),(b.target_id,b.blocker_id));

create function public.moderation_fold(value text) returns text
language sql immutable strict set search_path='' as $$
  select regexp_replace(lower(normalize(value,NFKC)), '[[:space:][:punct:]。，、！？·“”‘’—…]+','','g')
$$;
create function public.contains_blocked_term(value text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.blocked_terms where public.moderation_fold(term)<>''
    and strpos(public.moderation_fold(value), public.moderation_fold(term))>0)
$$;
create function public.check_content_terms() returns trigger
language plpgsql security definer set search_path='' as $$
declare field text; data jsonb:=to_jsonb(new);
begin
  foreach field in array tg_argv loop
    if (tg_op='INSERT' or data->>field is distinct from to_jsonb(old)->>field)
        and public.contains_blocked_term(data->>field) then
      raise exception '内容包含不允许发布的词语，请修改' using errcode='SX002';
    end if;
  end loop;
  return new;
end $$;
create trigger filter_post before insert or update of title,body,cover_text,outcome_summary on public.posts
  for each row execute function public.check_content_terms('title','body','cover_text','outcome_summary');
create trigger filter_comment before insert or update of body on public.comments for each row execute function public.check_content_terms('body');
create trigger filter_direct before insert on public.dm_messages for each row execute function public.check_content_terms('body');
create trigger filter_group before insert on public.event_group_messages for each row execute function public.check_content_terms('body');
create trigger filter_profile before insert or update of display_name,bio on public.profiles for each row when (new.deleted_at is null)
  execute function public.check_content_terms('display_name','bio');
create trigger filter_tag before insert or update of label on public.tags for each row execute function public.check_content_terms('label');
revoke all on function public.moderation_fold(text),public.contains_blocked_term(text),public.check_content_terms() from public,anon,authenticated;

create function public.viewer_blocks(person uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select from public.dm_blocks where blocker_id=auth.uid() and target_id=person)
$$;
create function public.viewer_can_read_post(target uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select from public.posts p join public.profiles a on a.id=p.author_id where p.id=target
    and (a.id=auth.uid() or (a.status='active' and a.is_public and p.status='published'))
    and not public.viewer_blocks(a.id)
    and not exists(select from public.reports r where r.post_id=p.id and r.reporter_id=auth.uid()))
$$;
-- Use the row's author directly on insert-returning; a freshly inserted row is not
-- visible to a STABLE function looking it up via a second scan.
create policy moderation_posts on public.posts as restrictive for select using
  (author_id=auth.uid() or public.viewer_can_read_post(id));
create policy moderation_profiles on public.profiles as restrictive for select using
  (id=auth.uid() or (status='active' and not public.viewer_blocks(id)));
create policy moderation_search on public.search_documents as restrictive for select using
  ((post_id is null or public.viewer_can_read_post(post_id))
   and (profile_id is null or exists(select from public.profiles a where a.id=profile_id and a.status='active' and a.is_public)));
create policy active_post_insert on public.posts as restrictive for insert to authenticated with check
  (exists(select from public.profiles a where a.id=auth.uid() and a.status='active'));
create policy active_post_update on public.posts as restrictive for update to authenticated using
  (status<>'removed' and exists(select from public.profiles a where a.id=auth.uid() and a.status='active'));
create policy moderated_comment_update on public.comments as restrictive for update to authenticated using
  (status<>'removed' and exists(select from public.profiles a where a.id=auth.uid() and a.status='active'));
revoke all on function public.viewer_blocks(uuid),public.viewer_can_read_post(uuid) from public;
grant execute on function public.viewer_blocks(uuid),public.viewer_can_read_post(uuid) to anon,authenticated;
create function public.read_my_blocks() returns table(profile_id uuid,display_name text)
language sql stable security definer set search_path='' as $$
  select p.id,p.display_name from public.dm_blocks b join public.profiles p on p.id=b.target_id
  where b.blocker_id=auth.uid() order by b.created_at desc,p.id
$$;
revoke all on function public.read_my_blocks() from public,anon;
grant execute on function public.read_my_blocks() to authenticated;

-- Internal views are shared by all message list, preview and pagination RPCs.
create view public.group_display_messages as
  select m.id,m.seq,m.event_id,m.sender_id,m.client_token,m.created_at,m.removed_at,
    case when m.removed_at is not null then '' when public.viewer_blocks(m.sender_id)
      then '已屏蔽该用户的消息' else m.body end as body
  from public.event_group_messages m join public.profiles a on a.id=m.sender_id
  where (m.removed_at is not null or a.status='active' or a.deleted_at is not null) and not exists
    (select from public.event_group_reports r where r.reporter_id=auth.uid() and r.message_id=m.id);
revoke all on public.group_display_messages from public,anon,authenticated;
create policy moderation_group_original on public.event_group_messages as restrictive for select using
  (removed_at is null and not public.viewer_blocks(sender_id)
   and exists(select from public.profiles a where a.id=sender_id and a.status='active')
   and not exists(select from public.event_group_reports r where r.message_id=event_group_messages.id and r.reporter_id=auth.uid()));
create or replace view public.dm_display_messages as
 select m.id,m.seq,m.thread_id,m.sender_id,m.client_token,
   case when m.removed_at is not null then '该消息因违反社区规则已被移除'
     when r.message_id is not null then '消息已撤回' else public.dm_retained_body(m.sender_id,m.body) end as body,
   m.created_at,m as original
 from public.dm_messages m left join public.dm_message_recalls r on r.message_id=m.id
 where not exists(select from public.dm_message_hides h where h.profile_id=auth.uid() and h.message_id=m.id)
   and not exists(select from public.dm_reports d where d.reporter_id=auth.uid() and d.message_id=m.id)
   and (m.removed_at is not null or not exists(select from public.profiles a where a.id=m.sender_id and a.status='inactive'));

CREATE OR REPLACE FUNCTION public.purge_account_data(p_user uuid, p_delete_content boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

  delete from public.app_admins where profile_id=p_user;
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
end $function$;

CREATE OR REPLACE FUNCTION public.dm_set_block(p_peer_id uuid, p_blocked boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._dm_lock_pair(p_peer_id);
  if p_blocked is null or not exists(select 1 from public.profiles where id = p_peer_id) then raise exception 'Chat unavailable' using errcode = '42501'; end if;
  if p_blocked then insert into public.dm_blocks(blocker_id,target_id) values(auth.uid(),p_peer_id) on conflict do nothing;
    delete from public.profile_follows where (follower_id,following_id) in ((auth.uid(),p_peer_id),(p_peer_id,auth.uid()));
  else delete from public.dm_blocks where blocker_id = auth.uid() and target_id = p_peer_id; end if;
end $function$;

CREATE OR REPLACE FUNCTION public.set_profile_follow(p_following_id uuid, p_following boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid := auth.uid();
begin
  if actor is null or not exists(select 1 from public.profiles where id = actor and status = 'active') then
    raise exception 'Sign in with an active account' using errcode = '42501';
  end if;
  if p_following is null or p_following_id is null or actor = p_following_id then
    raise exception 'Invalid follow' using errcode = '22023';
  end if;
  perform public._dm_lock_pair(p_following_id);
  if p_following and exists(select from public.dm_blocks where (blocker_id,target_id) in
    ((actor,p_following_id),(p_following_id,actor))) then raise exception '暂时无法互动' using errcode='42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('follow:' || actor::text || ':' || p_following_id::text, 0));
  if p_following then
    if not exists(select 1 from public.profiles where id = p_following_id and is_public and status = 'active') then
      raise exception 'Person unavailable' using errcode = '42501';
    end if;
    insert into public.profile_follows(follower_id, following_id) values(actor, p_following_id) on conflict do nothing;
  else
    -- Removal remains possible after the target becomes private/inactive.
    delete from public.profile_follows where follower_id = actor and following_id = p_following_id;
  end if;
  return p_following;
end $function$;

CREATE OR REPLACE FUNCTION public.dm_send(p_peer_id uuid, p_client_token uuid, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t public.dm_threads; m public.dm_messages; clean text := btrim(p_body);
begin
  perform public._dm_lock_pair(p_peer_id);
  if p_client_token is null or clean is null or char_length(clean) not between 1 and 3000 then raise exception 'Invalid message' using errcode = '22023'; end if;
  select * into t from public.dm_threads where person_a = least(auth.uid(),p_peer_id) and person_b = greatest(auth.uid(),p_peer_id);
  -- A deliberate retry confirms an already committed message, even after a block.
  select * into m from public.dm_messages where sender_id = auth.uid() and client_token = p_client_token;
  if m.id is not null then
    if t.id is distinct from m.thread_id or m.body <> clean then raise exception 'Message token mismatch' using errcode = '22023'; end if;
    return public._dm_message_json(m);
  end if;
  if not exists(select 1 from public.profiles where id = p_peer_id and status = 'active' and (is_public or t.id is not null))
    or exists(select 1 from public.dm_blocks where (blocker_id = auth.uid() and target_id = p_peer_id) or (blocker_id = p_peer_id and target_id = auth.uid())) then
    raise exception '暂时无法互动' using errcode = '42501';
  end if;
  if t.id is null then
    insert into public.dm_threads(person_a,person_b) values(least(auth.uid(),p_peer_id),greatest(auth.uid(),p_peer_id)) returning * into t;
    insert into public.dm_members(thread_id,profile_id) values(t.id,t.person_a),(t.id,t.person_b);
  end if;
  -- Small dev safeguard, not a substitute for public-release abuse protection.
  if (select count(*) from public.dm_messages where sender_id = auth.uid() and created_at > clock_timestamp() - interval '1 minute') >= 20 then
    raise exception 'Too many messages' using errcode = 'P0001';
  end if;
  insert into public.dm_messages(thread_id,sender_id,client_token,body) values(t.id,auth.uid(),p_client_token,clean) returning * into m;
  return public._dm_message_json(m);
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
      and c.id=p_id and c.status='published' and p.status='published'
      and a.status='active' and a.is_public and (ca.status='active' or ca.deleted_at is not null)
      and (c.parent_id is null or exists(select 1 from public.comments r
        join public.profiles ra on ra.id=r.author_id
        where not public.viewer_blocks(r.author_id) and r.id=c.parent_id and r.post_id=c.post_id and r.parent_id is null
          and r.status='published' and (ra.status='active' or ra.deleted_at is not null))))
$function$;

CREATE OR REPLACE FUNCTION public.read_comment_reply(p_comment_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result public.comments; name text;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501'; end if;
  select * into result from public.comments where id=p_comment_id and author_id=auth.uid() and reply_to_id is not null and public.comment_visible(id);
  if not found then return null; end if;
  select display_name into name from public.profiles where id=auth.uid();
  return jsonb_build_object('id',result.id,'post_id',result.post_id,'author_id',result.author_id,
    'parent_id',result.parent_id,'reply_to_id',result.reply_to_id,'body',result.body,'status',result.status,'created_at',result.created_at,'display_name',name);
end $function$;

CREATE OR REPLACE FUNCTION public.discovery_eligible_post(p_post_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists(select 1 from public.posts p
    join public.profiles a on a.id=p.author_id
    join auth.users u on u.id=a.id
    where public.viewer_can_read_post(p.id) and p.id=p_post_id and p.status='published' and p.published_at<=now() and a.is_public and a.status='active'
      and not coalesce(u.raw_app_meta_data ? 'seaxx_seed',false)
      and coalesce(u.email,'') !~* '@seaxx\.(invalid|test)$'
      and not exists(select 1 from public.discovery_exclusions e where e.post_id=p.id or e.profile_id=a.id));
$function$;

CREATE OR REPLACE FUNCTION public.post_media_readable(p_path text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select (split_part(p_path,'/',1)=auth.uid()::text and exists(select 1 from public.profiles where id=auth.uid() and status='active'))
    or exists(select 1 from public.post_media m join public.posts p on p.id=m.post_id
    join public.profiles a on a.id=p.author_id
    where (m.storage_path=p_path or m.poster_path=p_path) and (
      (p.author_id=auth.uid() and a.status='active') or
      (public.viewer_can_read_post(p.id) and p.status='published' and p.published_at<=now() and a.status='active' and a.is_public)))
$function$;

CREATE OR REPLACE FUNCTION public.dm_original_visible(p_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from public.dm_messages m where m.removed_at is null and not exists(select from public.dm_reports r where r.message_id=m.id and r.reporter_id=auth.uid())
   and not exists(select from public.profiles a where a.id=m.sender_id and a.status='inactive') and m.id=p_id and public.dm_can_read_thread(m.thread_id)
   and m.seq>public.chat_cleared_seq('direct',m.thread_id)
   and not exists(select 1 from public.dm_message_hides h where h.message_id=m.id and h.profile_id=auth.uid())
   and not exists(select 1 from public.dm_message_recalls r where r.message_id=m.id))
$function$;

CREATE OR REPLACE FUNCTION public._dm_message_json(p_message dm_messages)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('id',p_message.id,'seq',p_message.seq::text,'thread_id',p_message.thread_id,
   'sender_id',p_message.sender_id,'client_token',p_message.client_token,
   'removed',p_message.removed_at is not null,
   'body',case when p_message.removed_at is not null then '' when exists(select 1 from public.dm_message_recalls where message_id=p_message.id) then '消息已撤回' else public.dm_retained_body(p_message.sender_id,p_message.body) end,
   'created_at',p_message.created_at,'recalled',exists(select 1 from public.dm_message_recalls where message_id=p_message.id),
   'quote',(select case when public.dm_original_visible(c.quote_id) and q.thread_id=p_message.thread_id
      then jsonb_build_object('id',q.id,'body',left(public.dm_retained_body(q.sender_id,q.body),400)) else jsonb_build_object('id',c.quote_id,'unavailable',true) end
      from public.dm_message_contexts c left join public.dm_messages q on q.id=c.quote_id
      where p_message.removed_at is null and c.message_id=p_message.id and c.quote_id is not null
        and not exists(select 1 from public.dm_message_recalls where message_id=p_message.id)))
$function$;

CREATE OR REPLACE FUNCTION public.dm_message_states(p_thread_id uuid, p_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.dm_can_read_thread(p_thread_id) then raise exception 'Membership required' using errcode='42501';end if;
 if p_ids is null or cardinality(p_ids)>100 then raise exception 'Bounded messages required' using errcode='22023';end if;
 return coalesce((select jsonb_agg(case when exists(select from public.dm_reports d where d.message_id=m.id and d.reporter_id=auth.uid())
   or (m.removed_at is null and exists(select from public.profiles a where a.id=m.sender_id and a.status='inactive')) or exists(select 1 from public.dm_message_hides h where h.message_id=m.id and h.profile_id=auth.uid())
   then jsonb_build_object('id',m.id,'hidden',true) else public._dm_message_json(m) end order by m.seq)
   from public.dm_messages m where m.thread_id=p_thread_id and m.id=any(p_ids) and m.seq>public.chat_cleared_seq('direct',p_thread_id)),'[]'::jsonb);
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
  return jsonb_build_object('event_id', p_event_id, 'title', event_row.title, 'organizer_id', event_row.created_by,
    'enabled', exists(select 1 from public.event_groups where event_id = p_event_id), 'membership', member_status,
    'cleared_seq', public.chat_cleared_seq('group',p_event_id)::text, 'page', jsonb_build_object('messages', rows, 'has_older', older), 'has_newer', newer);
end $function$;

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
 select 'group',e.id,null::uuid,e.title,case when latest.removed_at is not null then '该消息因违反社区规则已被移除' else coalesce(latest.body,'还没有消息') end,coalesce(latest.created_at,g.created_at),coalesce(latest.seq,0),
   (select count(*) from public.group_display_messages x where x.event_id=e.id and x.sender_id<>auth.uid() and x.seq>greatest(own.last_read_seq,coalesce(pref.cleared_seq,0))),coalesce(pref.pinned,false)
 from public.event_group_members own join public.events e on e.id=own.event_id join public.event_groups g on g.event_id=e.id
 left join public.chat_preferences pref on pref.profile_id=auth.uid() and pref.kind='group' and pref.conversation_id=e.id
 left join lateral(select * from public.group_display_messages where event_id=e.id and seq>coalesce(pref.cleared_seq,0) order by seq desc limit 1) latest on true
 where own.profile_id=auth.uid() and public.event_group_access(e.id) and (not coalesce(pref.hidden,false) or latest.seq is not null)
$function$;

CREATE OR REPLACE FUNCTION public.event_group_inbox(p_before uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare rows jsonb;
begin
  if not exists(select 1 from public.profiles where id = auth.uid() and status = 'active') then raise exception 'Active account required' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('event_id', e.id, 'title', e.title, 'preview', coalesce(last.body, '还没有消息'),
    'unread', (select count(*) from public.group_display_messages x where x.event_id = e.id and x.seq > greatest(m.last_read_seq,public.chat_cleared_seq('group',e.id)) and x.sender_id <> auth.uid())) order by e.id desc), '[]'::jsonb) into rows
  from (select * from public.event_group_members own_m where profile_id = auth.uid() and status = 'active'
    and (not exists(select 1 from public.chat_preferences pref where pref.profile_id=auth.uid() and pref.kind='group' and pref.conversation_id=own_m.event_id and pref.hidden) or exists(select 1 from public.group_display_messages x where x.event_id=own_m.event_id and x.seq>public.chat_cleared_seq('group',own_m.event_id))) and (p_before is null or event_id < p_before) and exists(select 1 from public.events e where e.id = event_id and e.status = 'published')
    order by event_id desc limit 50) m
  join public.events e on e.id = m.event_id
  left join lateral (select case when removed_at is not null then '该消息因违反社区规则已被移除' else body end as body from public.group_display_messages where event_id = e.id and seq > public.chat_cleared_seq('group',e.id) order by seq desc limit 1) last on true;
  return jsonb_build_object('entries', rows, 'has_more', exists(select 1 from public.event_group_members m join public.events e on e.id = m.event_id
    where m.profile_id = auth.uid() and m.status = 'active' and e.status = 'published' and m.event_id < (rows->-1->>'event_id')::uuid));
end $function$;

CREATE OR REPLACE FUNCTION public.owned_posts_page(p_section text, p_before_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_before_id uuid DEFAULT NULL::uuid)
 RETURNS SETOF jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
  if p_section is null or p_section not in('active','archived','trashed') or(p_before_at is null)<>(p_before_id is null) then raise exception 'Invalid page' using errcode='22023';end if;
  return query select public.owned_post_state(p.id)||jsonb_build_object('title',p.title,'body',p.body,'createdAt',p.created_at)
  from public.posts p left join public.post_owner_controls c on c.post_id=p.id
  where p.author_id=auth.uid() and coalesce(c.section,'active')=p_section
    and(p.status='removed' or p.status='published' and p.published_at<=now() or p.status='archived' and c.post_id is not null)
    and(p_before_at is null or(p.created_at,p.id)<(p_before_at,p_before_id))
  order by p.created_at desc,p.id desc limit 30;
end $function$;

CREATE OR REPLACE FUNCTION public.owned_posts_counts()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
  select jsonb_build_object('active',count(*)filter(where coalesce(c.section,'active')='active'),'archived',count(*)filter(where c.section='archived'),'trashed',count(*)filter(where c.section='trashed')) into result
  from public.posts p left join public.post_owner_controls c on c.post_id=p.id where p.author_id=auth.uid()
    and(p.status='removed' or p.status='published' and p.published_at<=now() or p.status='archived' and c.post_id is not null);
  return result;
end $function$;

CREATE OR REPLACE FUNCTION public.owned_post_state(p_post_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
  select jsonb_build_object('postId',p.id,'title',p.title,'visibility',coalesce(c.visibility,'public'),'section',coalesce(c.section,'active'),'revision',coalesce(c.revision,0),
    'removed',p.status='removed','manageable',p.content_type<>'event' and p.event_id is null and not exists(select 1 from public.post_events e where e.post_id=p.id)
      and(p.status='published' and p.published_at<=now() or p.status='archived' and c.post_id is not null)) into result
  from public.posts p left join public.post_owner_controls c on c.post_id=p.id where p.id=p_post_id and p.author_id=auth.uid();
  return result;
end $function$;

CREATE OR REPLACE FUNCTION public.set_owned_post_tags(p_post_id uuid, p_tag_ids uuid[], p_custom_labels text[])
 RETURNS uuid[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  requested uuid[];
  raw_label text;
  clean_label text;
  resolved_id uuid;
  custom_slug text;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  perform 1 from public.posts where id = p_post_id and author_id = auth.uid()
    and status in ('draft', 'published') for update;
  if not found then raise exception 'Owned post not found' using errcode = '42501'; end if;
  if p_tag_ids is null or p_custom_labels is null
    or array_position(p_tag_ids, null) is not null or array_position(p_custom_labels, null) is not null
    or cardinality(p_tag_ids) > 5 or cardinality(p_custom_labels) > 5 then
    raise exception 'Invalid tags' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct id), '{}'::uuid[]) into requested from unnest(p_tag_ids) id;
  if exists (select 1 from unnest(requested) requested_id where
    not exists (select 1 from public.tags where id = requested_id and is_active)
    and not exists (select 1 from public.post_tags where post_id = p_post_id and tag_id = requested_id)) then
    raise exception 'Invalid tags' using errcode = '22023';
  end if;
  foreach raw_label in array p_custom_labels loop
    clean_label := regexp_replace(btrim(regexp_replace(btrim(normalize(raw_label, NFKC)), '^#+', '')), ' +', ' ', 'g');
    if public.contains_blocked_term(clean_label) then raise exception '内容包含不允许发布的词语，请修改' using errcode='SX002'; end if;
    if char_length(clean_label) not between 1 and 30 or clean_label !~ '^[[:alnum:]_-]+( [[:alnum:]_-]+)*$' then
      raise exception 'Invalid custom label' using errcode = '22023';
    end if;
    -- Never reactivate an inactive label or permit bypassing a retired term by case/hash.
    if exists (select 1 from public.tags where lower(normalize(label, NFKC)) = lower(clean_label) and not is_active) then
      raise exception 'Unavailable custom label' using errcode = '22023';
    end if;
    select id into resolved_id from public.tags where is_active
      and lower(normalize(label, NFKC)) = lower(clean_label) order by created_at, id limit 1;
    if resolved_id is null then
      custom_slug := 'custom-' || md5(lower(clean_label));
      insert into public.tags(slug, label, dimension) values (custom_slug, clean_label, 'custom')
        on conflict(slug) do nothing;
      select id into resolved_id from public.tags where slug = custom_slug and is_active
        and lower(normalize(label, NFKC)) = lower(clean_label);
      if resolved_id is null then raise exception 'Unavailable custom label' using errcode = '22023'; end if;
    end if;
    if not (resolved_id = any(requested)) then requested := array_append(requested, resolved_id); end if;
  end loop;
  if exists(select from public.tags where id=any(requested) and dimension='custom' and public.contains_blocked_term(label)) then
    raise exception '内容包含不允许发布的词语，请修改' using errcode='SX002';
  end if;
  if cardinality(requested) > 5 then raise exception 'Too many tags' using errcode = '22023'; end if;
  delete from public.post_tags where post_id = p_post_id and not (tag_id = any(requested));
  insert into public.post_tags(post_id, tag_id) select p_post_id, id from unnest(requested) id
    on conflict(post_id, tag_id) do nothing;
  return requested;
end;
$function$;

CREATE OR REPLACE FUNCTION public.submit_profile_report(p_profile_id uuid, p_report_id uuid, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid := auth.uid(); clean text := btrim(p_reason); receipt public.reports;
begin
  if actor is null or not exists(select 1 from public.profiles where id = actor and status = 'active') then
    raise exception 'Active account required' using errcode = '42501';
  end if;
  if p_profile_id is null or p_report_id is null or clean is null or char_length(clean) not between 1 and 500 then
    raise exception 'Invalid report' using errcode = '22023';
  end if;
  -- Exact retries may recover an existing private receipt even if the post was
  -- subsequently unpublished. They never create a new row or change its reason.
  select * into receipt from public.reports where id = p_report_id;
  if found then
    if receipt.reporter_id <> actor or receipt.reported_profile_id is distinct from p_profile_id
      or receipt.reason_code <> 'community_profile' or receipt.details is distinct from clean then
      raise exception 'Report intent mismatch' using errcode = '22023';
    end if;
  else
    if not exists(select 1 from public.profiles a
      where a.id = p_profile_id and a.id<>actor and a.status = 'active' and a.is_public) then
      raise exception 'Public profile required' using errcode = '42501';
    end if;
    insert into public.reports(id, reporter_id, reported_profile_id, reason_code, details)
      values(p_report_id, actor, p_profile_id, 'community_profile', clean)
      on conflict(id) do nothing;
    select * into receipt from public.reports where id = p_report_id;
    if receipt.reporter_id <> actor or receipt.reported_profile_id is distinct from p_profile_id
      or receipt.reason_code <> 'community_profile' or receipt.details is distinct from clean then
      raise exception 'Report intent mismatch' using errcode = '22023';
    end if;
  end if;
  return jsonb_build_object('id', receipt.id, 'reporter_id', receipt.reporter_id, 'reported_profile_id', receipt.reported_profile_id,
    'reason_code', receipt.reason_code, 'details', receipt.details, 'status', receipt.status, 'created_at', receipt.created_at);
end $function$;

revoke all on function public.submit_profile_report(uuid,uuid,text) from public,anon;
grant execute on function public.submit_profile_report(uuid,uuid,text) to authenticated;

create function public.require_moderator() returns void language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select from public.app_admins m join public.profiles p on p.id=m.profile_id
    where m.profile_id=auth.uid() and p.status='active') then
    raise exception '需要审核权限' using errcode='42501';
  end if;
end $$;

-- Treat a whole DM report as a case against the peer in that thread. The two
-- directions can have independent decisions. Never infer an author for a whole group.
create view public.moderation_reports as
  select 'post'::text kind,p.id target,r.id report_id,p.author_id author,r.details reason,r.status,r.created_at
  from public.reports r join public.posts p on p.id=r.post_id
  union all select 'profile',r.reported_profile_id,r.id,r.reported_profile_id,r.details,r.status,r.created_at
  from public.reports r where r.reported_profile_id is not null
  union all select 'comment',c.id,r.id,c.author_id,r.details,r.status,r.created_at
  from public.comment_reports r join public.comments c on c.id=r.comment_id
  union all select 'direct',m.id,r.id,m.sender_id,r.reason,r.status,r.created_at
  from public.dm_reports r join public.dm_messages m on m.id=r.message_id
  union all select 'conversation',first_value(r.id) over(partition by t.id,r.reporter_id order by r.created_at,r.id),
    r.id,case when t.person_a=r.reporter_id then t.person_b else t.person_a end,r.reason,r.status,r.created_at
  from public.dm_reports r join public.dm_threads t on t.id=r.thread_id where r.message_id is null
  union all select 'group_message',m.id,r.id,m.sender_id,r.reason,r.status,r.created_at
  from public.event_group_reports r join public.event_group_messages m on m.id=r.message_id
  union all select 'group',r.event_id,r.id,null,r.reason,r.status,r.created_at
  from public.event_group_reports r where r.message_id is null;
revoke all on public.moderation_reports from public,anon,authenticated;

create function public.admin_report_queue() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform public.require_moderator();
  return coalesce((select jsonb_agg(to_jsonb(q) order by q.first_at,q.target) from (
    select r.kind,r.target,p.display_name author,count(*) reports,min(r.created_at) first_at,
      left(case r.kind when 'post' then (select title from public.posts where id=r.target)
        when 'comment' then (select body from public.comments where id=r.target)
        when 'direct' then (select body from public.dm_messages where id=r.target)
        when 'group_message' then (select body from public.event_group_messages where id=r.target) end,80) summary
    from public.moderation_reports r left join public.profiles p on p.id=r.author
    where r.status in ('submitted','reviewing') group by r.kind,r.target,p.display_name
  ) q),'[]');
end $$;

create function public.admin_report_detail(kind text,target_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; person uuid; content text; context jsonb; images jsonb;
begin
  perform public.require_moderator();
  if not exists(select from public.moderation_reports r where r.kind=$1 and r.target=$2 and r.status in ('submitted','reviewing'))
    then return null; end if;
  select r.author,jsonb_build_object('reasons',jsonb_agg(jsonb_build_object('reason',r.reason,'status',r.status)
    order by r.created_at,r.report_id),'author',p.display_name,
    'can_suspend',p.deleted_at is null and p.status='active','can_restore',p.deleted_at is null and p.status='inactive')
    into person,result from public.moderation_reports r left join public.profiles p on p.id=r.author
    where r.kind=$1 and r.target=$2 group by r.author,p.display_name,p.status,p.deleted_at;
  if result is null or $1 in ('conversation','group') then return result; end if;
  case $1
    when 'post' then
      select title||E'\n'||body into content from public.posts where id=$2;
      select jsonb_agg(storage_path order by sort_order) into images from public.post_media where post_id=$2 and media_kind='image';
    when 'profile' then select concat_ws(E'\n',display_name,bio) into content from public.profiles where id=$2;
    when 'comment' then select body into content from public.comments where id=$2;
    else
      -- Bound each side independently, even when unrelated conversations interleave.
      if $1='direct' then
        select jsonb_agg(jsonb_build_object(
          'body',case when recall.message_id is null then ctx.body else '消息已撤回' end,
          'target',ctx.id=$2) order by ctx.seq) into context
        from public.dm_messages m cross join lateral (
          (select x.id,x.seq,x.body from public.dm_messages x where x.thread_id=m.thread_id and x.seq<m.seq order by x.seq desc limit 5)
          union all select m.id,m.seq,m.body
          union all (select x.id,x.seq,x.body from public.dm_messages x where x.thread_id=m.thread_id and x.seq>m.seq order by x.seq limit 5)
        ) ctx left join public.dm_message_recalls recall on recall.message_id=ctx.id and ctx.id<>m.id
        where m.id=$2;
      elsif $1='group_message' then
        select jsonb_agg(jsonb_build_object('body',ctx.body,'target',ctx.id=$2) order by ctx.seq) into context
        from public.event_group_messages m cross join lateral (
          (select x.id,x.seq,x.body from public.event_group_messages x where x.event_id=m.event_id and x.seq<m.seq order by x.seq desc limit 5)
          union all select m.id,m.seq,m.body
          union all (select x.id,x.seq,x.body from public.event_group_messages x where x.event_id=m.event_id and x.seq>m.seq order by x.seq limit 5)
        ) ctx where m.id=$2;
      end if;
  end case;
  return result||jsonb_build_object('content',content,'images',coalesce(images,'[]'),'context',context,'prior_actions',
    (select count(*) from public.moderation_actions where target_author_id=person and action<>'dismiss'));
end $$;

create function public.admin_resolve(kind text,target_id uuid,action text,note text default null)
returns void language plpgsql security definer set search_path='' as $$
declare ids uuid[]; author uuid; outcome text;
begin
  perform public.require_moderator();
  if $1 is null or $1 not in ('post','profile','comment','direct','conversation','group_message','group')
    or $2 is null or $3 is null or $3 not in ('dismiss','remove','remove_and_suspend')
    or length($4)>1000 then raise exception '无效的审核操作' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('moderation:'||$1||$2,0));
  select r.author,array_agg(r.report_id) into author,ids from public.moderation_reports r
    where r.kind=$1 and r.target=$2 and r.status in ('submitted','reviewing') group by r.author;
  if $3='remove' and $1 in ('profile','conversation','group') or $3='remove_and_suspend' and $1='group' then
    raise exception '此举报未指定可移除的消息或可暂停的账号' using errcode='22023';
  end if;
  if ids is null then return; end if;
  if $3<>'dismiss' then
    case $1 when 'post' then update public.posts set status='removed' where id=$2;
      when 'comment' then update public.comments set status='removed' where id=$2;
      when 'direct' then update public.dm_messages set removed_at=coalesce(removed_at,now()) where id=$2;
      when 'group_message' then update public.event_group_messages set removed_at=coalesce(removed_at,now()) where id=$2;
      else null;
    end case;
    if $3='remove_and_suspend' then
      update public.profiles set status='inactive' where id=author and deleted_at is null and status in ('active','inactive');
      if not found then raise exception '该账号无法暂停' using errcode='22023'; end if;
    end if;
  end if;
  outcome:=case when $3='dismiss' then 'dismissed' else 'resolved' end;
  case when $1 in ('post','profile') then update public.reports set status=outcome,resolved_at=now() where id=any(ids);
    when $1='comment' then update public.comment_reports set status=outcome where id=any(ids);
    when $1 in ('direct','conversation') then update public.dm_reports set status=outcome where id=any(ids);
    else update public.event_group_reports set status=outcome where id=any(ids);
  end case;
  insert into public.moderation_actions(admin_id,action,target_kind,target_id,target_author_id,note)
    values(auth.uid(),case when $3='remove_and_suspend' and $1 in ('profile','conversation') then 'suspend' else $3 end,$1,$2,author,nullif(btrim($4),''));
end $$;
create function public.admin_set_account_status(profile_id uuid,status text,note text default null)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform public.require_moderator();
  if $2 is null or $2 not in ('active','inactive') or length($3)>1000 then raise exception '无效的账号操作' using errcode='22023'; end if;
  update public.profiles p set status=$2::public.lifecycle_status where p.id=$1 and p.deleted_at is null and p.status in ('inactive','active') and p.status::text<>$2;
  if found then insert into public.moderation_actions(admin_id,action,target_kind,target_id,target_author_id,note)
    values(auth.uid(),case when $2='active' then 'restore' else 'suspend' end,'profile',$1,$1,nullif(btrim($3),''));
  end if;
end $$;

create function public.admin_suspended_accounts() returns table(profile_id uuid,display_name text)
language plpgsql stable security definer set search_path='' as $$
begin
  perform public.require_moderator();
  return query select p.id,p.display_name from public.profiles p where p.status='inactive' and p.deleted_at is null order by p.display_name,p.id;
end $$;

create function public.moderation_membership() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('status',p.status,'admin',p.status='active' and exists(select from public.app_admins where profile_id=p.id),
   'accepted',exists(select from public.policy_acceptances where profile_id=p.id and version='1'))
 from public.profiles p where p.id=auth.uid() and p.deleted_at is null
$$;
create function public.accept_current_policies(p_version text) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_version is distinct from '1' or not exists(select from public.profiles where id=auth.uid() and deleted_at is null for key share)
 then raise exception '请重新核对账号与规则版本' using errcode='42501'; end if;
 insert into public.policy_acceptances(profile_id,version) values(auth.uid(),p_version) on conflict do nothing;
end $$;
revoke all on function public.require_moderator(),public.admin_report_queue(),public.admin_report_detail(text,uuid),
 public.admin_resolve(text,uuid,text,text),public.admin_set_account_status(uuid,text,text),public.admin_suspended_accounts(),
 public.moderation_membership(),public.accept_current_policies(text) from public,anon,authenticated;
grant execute on function public.admin_report_queue(),public.admin_report_detail(text,uuid),
 public.admin_resolve(text,uuid,text,text),public.admin_set_account_status(uuid,text,text),public.admin_suspended_accounts(),
 public.moderation_membership(),public.accept_current_policies(text) to authenticated;

-- Email confirmation can delay the first session. Record the submitted version
-- when the profile is created so a confirmed signup does not prompt twice.
create function public.record_signup_policy() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if exists(select from auth.users u where u.id=new.id and u.raw_user_meta_data->>'policy_version'='1') then
    insert into public.policy_acceptances(profile_id,version) values(new.id,'1') on conflict do nothing;
  end if;
  return new;
end $$;
create trigger signup_policy after insert on public.profiles for each row execute function public.record_signup_policy();
revoke all on function public.record_signup_policy() from public,anon,authenticated;

create function public.read_my_report_receipts() returns table(kind text,report_id uuid,status text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
  select * from (
    select case when r.post_id is null then 'profile' else 'post' end,r.id,r.status,r.created_at
    from public.reports r where r.reporter_id=auth.uid() and (r.post_id is not null or r.reported_profile_id is not null)
    union all select 'comment',r.id,r.status,r.created_at from public.comment_reports r where r.reporter_id=auth.uid()
    union all select 'direct',r.id,r.status,r.created_at from public.dm_reports r where r.reporter_id=auth.uid()
    union all select 'group',r.id,r.status,r.created_at from public.event_group_reports r where r.reporter_id=auth.uid()
  ) receipts order by created_at desc,id desc
$$;
revoke all on function public.read_my_report_receipts() from public,anon;
grant execute on function public.read_my_report_receipts() to authenticated;

-- Access for signed post photographs is confined to pending reports on that post.
create function public.moderator_can_read_photo(path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.app_admins m join public.profiles a on a.id=m.profile_id
   where m.profile_id=auth.uid() and a.status='active')
 and exists(select from public.post_media m join public.reports r on r.post_id=m.post_id
   where m.storage_path=path and r.status in ('submitted','reviewing'))
$$;
revoke all on function public.moderator_can_read_photo(text) from public,anon;
grant execute on function public.moderator_can_read_photo(text) to authenticated;
create policy pending_report_photos on storage.objects for select to authenticated using
  (bucket_id='post-media' and public.moderator_can_read_photo(name));

CREATE OR REPLACE FUNCTION public.post_mention_activity_rows()
 RETURNS TABLE(item_key text, category text, kind text, post_id uuid, comment_id uuid, title text, body text, actor_name text, quantity bigint, occurred_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select 'mention:'||p.id,'discussion','mention',p.id,null::uuid,p.title,null::text,a.display_name,1::bigint,m.created_at
  from public.post_mentions m join public.posts p on p.id=m.post_id
  join public.profiles a on a.id=p.author_id and a.status='active' and a.is_public
  join public.profiles r on r.id=m.recipient_id and r.status='active' and r.is_public
  where public.viewer_can_read_post(p.id) and m.recipient_id=auth.uid() and p.status='published' and p.published_at<=now()
    and m.recipient_id=any(public.post_person_mentions(p.body))
    and not exists(select 1 from public.dm_blocks b where (b.blocker_id=a.id and b.target_id=r.id) or(b.blocker_id=r.id and b.target_id=a.id))
$function$;

-- Sign only images in the very same bounded evidence window shown in detail.
create function public.moderator_can_read_dm_photo(path text) returns boolean language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select from public.app_admins m join public.profiles p on p.id=m.profile_id
    where m.profile_id=auth.uid() and p.status='active') then return false; end if;
  return exists(select from public.dm_reports r join public.dm_messages target on target.id=r.message_id
    cross join lateral (
      (select x.id,x.body from public.dm_messages x where x.thread_id=target.thread_id and x.seq<target.seq order by x.seq desc limit 5)
      union all select target.id,target.body
      union all (select x.id,x.body from public.dm_messages x where x.thread_id=target.thread_id and x.seq>target.seq order by x.seq limit 5)
    ) evidence where r.status in ('submitted','reviewing') and evidence.body='seaxx://dm-image/'||path
      and (evidence.id=target.id or not exists(select from public.dm_message_recalls recall where recall.message_id=evidence.id)));
end $$;
revoke all on function public.moderator_can_read_dm_photo(text) from public,anon;
grant execute on function public.moderator_can_read_dm_photo(text) to authenticated;
create policy pending_message_photos on storage.objects for select to authenticated using
 (bucket_id='direct-message-images' and public.moderator_can_read_dm_photo(name));

CREATE OR REPLACE FUNCTION public.event_group_action(p_event_id uuid, p_action text, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid := auth.uid(); organizer uuid; member_status text; target uuid;
  token uuid; body text; message uuid; row_message public.event_group_messages; row_report public.event_group_reports;
begin
  perform 1 from public.profiles where id = actor and status = 'active' for share;
  if not found then raise exception 'Active account required' using errcode = '42501'; end if;
  select created_by into organizer from public.events where id = p_event_id and status = 'published' for share;
  if not found then raise exception 'Published event required' using errcode = '42501'; end if;
  if p_action = 'enable' then
    if organizer <> actor then raise exception 'Organizer required' using errcode = '42501'; end if;
    -- A unique event PK and conflict wait handle concurrent first enable attempts.
    insert into public.event_groups(event_id) values(p_event_id) on conflict do nothing;
  end if;
  perform 1 from public.event_groups where event_id = p_event_id for update;
  if not found then raise exception 'Group not enabled' using errcode = '42501'; end if;
  select status into member_status from public.event_group_members where event_id = p_event_id and profile_id = actor;
  if p_action in ('join', 'enable') then
    if member_status = 'removed' then raise exception 'Removed member cannot rejoin' using errcode = '42501'; end if;
    insert into public.event_group_members(event_id, profile_id) values(p_event_id, actor)
    on conflict(event_id, profile_id) do update set status = 'active';
    return jsonb_build_object('ok', true);
  end if;
  if p_action = 'leave' and member_status = 'left' then return jsonb_build_object('ok', true); end if;
  if member_status is distinct from 'active' then raise exception 'Membership required' using errcode = '42501'; end if;
  if p_action = 'leave' then
    update public.event_group_members set status = 'left' where event_id = p_event_id and profile_id = actor;
  elsif p_action = 'remove' then
    target := (p_payload->>'profile_id')::uuid;
    if organizer <> actor or target is null or target = actor then raise exception 'Organizer removal required' using errcode = '42501'; end if;
    -- Tombstone even a member who just left, so removal cannot race a rejoin.
    update public.event_group_members set status = 'removed' where event_id = p_event_id and profile_id = target;
    if not found then raise exception 'Member not found' using errcode = '22023'; end if;
  elsif p_action = 'send' then
    token := (p_payload->>'token')::uuid; body := btrim(p_payload->>'body');
    if token is null or body is null or char_length(body) not between 1 and 3000 then raise exception 'Invalid message' using errcode = '22023'; end if;
    select * into row_message from public.event_group_messages where sender_id = actor and client_token = token;
    if found then
      if row_message.event_id <> p_event_id or row_message.body <> body then raise exception 'Intent mismatch' using errcode = '22023'; end if;
    else
      if (select count(*) from public.event_group_messages where sender_id = actor and event_id = p_event_id and created_at > now() - interval '1 minute') >= 30 then raise exception 'Rate limit' using errcode = 'P0001'; end if;
      insert into public.event_group_messages(event_id, sender_id, client_token, body) values(p_event_id, actor, token, body) returning * into row_message;
    end if;
    return jsonb_build_object('id', row_message.id, 'seq', row_message.seq::text, 'thread_id', p_event_id,
      'sender_id', actor, 'client_token', token, 'removed',row_message.removed_at is not null,'body',case when row_message.removed_at is null then body else '' end, 'created_at', row_message.created_at);
  elsif p_action = 'read' then
    message := (p_payload->>'message_id')::uuid;
    select * into row_message from public.event_group_messages where id = message and event_id = p_event_id;
    if not found then raise exception 'Message not in group' using errcode = '22023'; end if;
    update public.event_group_members set last_read_seq = greatest(last_read_seq, row_message.seq) where event_id = p_event_id and profile_id = actor;
  elsif p_action = 'report' then
    token := (p_payload->>'token')::uuid; body := btrim(p_payload->>'reason');
    message := (p_payload->>'message_id')::uuid;
    if token is null or body is null or char_length(body) not between 1 and 500 then raise exception 'Invalid report' using errcode = '22023'; end if;
    if message is not null and not exists(select 1 from public.event_group_messages where id = message and event_id = p_event_id and sender_id <> actor) then raise exception 'Invalid reported message' using errcode = '22023'; end if;
    select * into row_report from public.event_group_reports where reporter_id = actor and client_token = token;
    if found then
      if row_report.event_id <> p_event_id or row_report.reason <> body or row_report.message_id is distinct from message then raise exception 'Report intent mismatch' using errcode = '22023'; end if;
    else
      insert into public.event_group_reports(event_id, reporter_id, message_id, client_token, reason)
      values(p_event_id, actor, message, token, body) returning * into row_report;
    end if;
    return jsonb_build_object('id', row_report.id,'status',row_report.status);
  else raise exception 'Invalid action' using errcode = '22023';
  end if;
  return jsonb_build_object('ok', true);
end $function$;

-- Auth masks database trigger exceptions. Check the optional nickname before
-- signUp for actionable feedback; the profile trigger still enforces every write.
create function public.check_signup_name(p_name text) returns void language plpgsql stable security definer set search_path='' as $$
begin
  if p_name is null or char_length(p_name)>160 then raise exception '昵称过长' using errcode='22023'; end if;
  if public.contains_blocked_term(p_name) then raise exception '内容包含不允许发布的词语，请修改' using errcode='SX002'; end if;
end $$;
revoke all on function public.check_signup_name(text) from public,anon,authenticated;
grant execute on function public.check_signup_name(text) to anon,authenticated;
