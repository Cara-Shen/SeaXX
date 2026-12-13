-- Prepared only. New-client explicit publish/edit protocol; legacy APIs stay intact.
create table public.post_mentions (
  post_id uuid not null references public.posts(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,recipient_id)
);
create index post_mentions_recipient_time on public.post_mentions(recipient_id,created_at desc,post_id);
alter table public.post_mentions enable row level security;
revoke all on public.post_mentions from public,anon,authenticated;

create function public.post_mentions_version() returns text
language sql immutable security invoker set search_path='' as $$ select 'post-mentions-v1'::text $$;

-- Same stable-link grammar/code exclusions as the client; never resolves a name.
create function public.post_person_mentions(p_body text) returns uuid[]
language sql immutable security invoker set search_path='' as $$
  select coalesce(array_agg(distinct m[1]::uuid),'{}'::uuid[]) from regexp_matches(
    regexp_replace(coalesce(p_body,''),'```[\s\S]*?```|`[^`\n]*`','','g'),
    '\[@[^\]\n]{1,159}\]\(seaxx://person/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)','gi') m
$$;

create function public.record_post_mentions(p_post_id uuid,p_exclude uuid[] default '{}') returns void
language sql security definer set search_path='' as $$
  insert into public.post_mentions(post_id,recipient_id)
  select p.id,u.id from public.posts p
  join public.profiles a on a.id=p.author_id and a.status='active' and a.is_public
  join public.profiles u on u.id=any(public.post_person_mentions(p.body)) and u.status='active' and u.is_public
  where p.id=p_post_id and p.author_id=auth.uid() and p.status='published' and p.published_at<=now()
    and u.id<>p.author_id and not(u.id=any(p_exclude))
    and exists(select 1 from auth.users au where au.id=u.id and not coalesce(au.raw_app_meta_data ? 'seaxx_seed',false) and coalesce(au.email,'') !~* '@seaxx\.(invalid|test)$')
    and not exists(select 1 from public.dm_blocks b where (b.blocker_id=a.id and b.target_id=u.id) or(b.blocker_id=u.id and b.target_id=a.id))
  on conflict(post_id,recipient_id) do nothing
$$;

create function public.post_mention_candidates(p_query text default '')
returns table(id uuid,display_name text,role_title text,region text,mutual boolean)
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select 1 from public.profiles where profiles.id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
  if p_query is null or char_length(p_query)>40 then raise exception 'Invalid mention query' using errcode='22023';end if;
  return query select u.id,u.display_name,u.role_title,u.region,
    exists(select 1 from public.profile_follows f join public.profile_follows r on r.follower_id=f.following_id and r.following_id=f.follower_id where f.follower_id=auth.uid() and f.following_id=u.id) as mutual
  from public.profiles u where u.status='active' and u.is_public and u.id<>auth.uid()
    and exists(select 1 from auth.users au where au.id=u.id and not coalesce(au.raw_app_meta_data ? 'seaxx_seed',false) and coalesce(au.email,'') !~* '@seaxx\.(invalid|test)$')
    and (btrim(p_query)='' or strpos(lower(u.display_name),lower(btrim(p_query)))>0 or starts_with(u.account_number,btrim(p_query)))
    and not exists(select 1 from public.dm_blocks b where (b.blocker_id=auth.uid() and b.target_id=u.id) or(b.blocker_id=u.id and b.target_id=auth.uid()))
  order by mutual desc,u.display_name,u.id limit 8;
end $$;

create function public.publish_owned_post_mentions(p_post_id uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare p public.posts; e public.events;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
  select * into p from public.posts where id=p_post_id and author_id=auth.uid() and status in('draft','published') for update;
  if not found then raise exception 'Owned post not found' using errcode='42501';end if;
  if p.event_id is not null then
    select * into e from public.events where id=p.event_id and created_by=auth.uid() and status in('draft','published') for update;
    if not found or(p.status='published' and e.status<>'published') then raise exception 'Owned event unavailable' using errcode='42501';end if;
  end if;
  if p.status='published' then return p.id;end if;
  if p.event_id is not null then update public.events set status='published' where id=p.event_id;end if;
  update public.posts set status='published',published_at=now() where id=p.id;
  perform public.record_post_mentions(p.id);
  return p.id;
end $$;

create function public.edit_owned_post_mentions(
  p_post_id uuid,p_title text,p_body text,p_topic_code text default null,p_tag_ids uuid[] default null,
  p_custom_labels text[] default null,p_set_cover_text boolean default false,p_cover_text text default null
) returns void language plpgsql security definer set search_path='' as $$
declare old_body text;old_status text;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
  select body,status into old_body,old_status from public.posts where id=p_post_id and author_id=auth.uid() and status in('draft','published') for update;
  if not found then raise exception 'Owned post not found' using errcode='42501';end if;
  if p_title is null or char_length(btrim(p_title)) not between 4 and 160 or p_body is null or char_length(btrim(p_body)) not between 1 and 30000 or p_set_cover_text is null then raise exception 'Invalid post text' using errcode='22023';end if;
  if p_topic_code is null and(p_tag_ids is not null or p_custom_labels is not null) then raise exception 'Invalid taxonomy' using errcode='22023';end if;
  if p_set_cover_text then
    perform public.edit_owned_post_cover_text(p_post_id,p_title,p_body,p_cover_text,p_topic_code,p_tag_ids,p_custom_labels);
  elsif p_topic_code is not null and p_custom_labels is not null then
    perform public.edit_owned_post_with_tags(p_post_id,p_title,p_body,p_topic_code,p_tag_ids,p_custom_labels);
  elsif p_topic_code is not null then
    perform public.edit_owned_post(p_post_id,p_title,p_body,p_topic_code,p_tag_ids);
  else
    update public.posts set title=btrim(p_title),body=btrim(p_body) where id=p_post_id;
  end if;
  perform public.record_post_mentions(p_post_id,case when old_status='published' then public.post_person_mentions(old_body) else '{}'::uuid[] end);
end $$;

create function public.post_mention_activity_rows()
returns table(item_key text,category text,kind text,post_id uuid,comment_id uuid,title text,body text,actor_name text,quantity bigint,occurred_at timestamptz)
language sql stable security definer set search_path='' as $$
  select 'mention:'||p.id,'discussion','mention',p.id,null::uuid,p.title,null::text,a.display_name,1::bigint,m.created_at
  from public.post_mentions m join public.posts p on p.id=m.post_id
  join public.profiles a on a.id=p.author_id and a.status='active' and a.is_public
  join public.profiles r on r.id=m.recipient_id and r.status='active' and r.is_public
  where m.recipient_id=auth.uid() and p.status='published' and p.published_at<=now()
    and m.recipient_id=any(public.post_person_mentions(p.body))
    and not exists(select 1 from public.dm_blocks b where (b.blocker_id=a.id and b.target_id=r.id) or(b.blocker_id=r.id and b.target_id=a.id))
$$;

create function public.activity_inbox_v2(p_category text,p_before_at timestamptz default null,p_before_key text default null)
returns table(item_key text,category text,kind text,post_id uuid,comment_id uuid,title text,body text,actor_name text,quantity bigint,occurred_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
  if p_category is null or p_category not in('appreciation','followers','discussion') or(p_before_at is null)<>(p_before_key is null) or char_length(p_before_key)>100 then raise exception 'Invalid activity query' using errcode='22023';end if;
  return query with rows as(select * from public.activity_inbox_rows() union all select * from public.post_mention_activity_rows())
  select r.* from rows r where r.category=p_category and(p_before_at is null or(r.occurred_at,r.item_key)<(p_before_at,p_before_key)) order by r.occurred_at desc,r.item_key desc limit 30;
end $$;
create function public.activity_inbox_summary_v2() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
  with rows as(select * from public.activity_inbox_rows() union all select * from public.post_mention_activity_rows())
  select coalesce(jsonb_object_agg(s.category,jsonb_build_object('latest_at',s.latest_at)),'{}'::jsonb) into result from(select r.category,max(r.occurred_at) latest_at from rows r group by r.category) s;
  return result;
end $$;

revoke all on function public.post_person_mentions(text),public.record_post_mentions(uuid,uuid[]),public.post_mention_activity_rows() from public,anon,authenticated;
revoke all on function public.post_mentions_version(),public.post_mention_candidates(text),public.publish_owned_post_mentions(uuid),public.edit_owned_post_mentions(uuid,text,text,text,uuid[],text[],boolean,text),public.activity_inbox_v2(text,timestamptz,text),public.activity_inbox_summary_v2() from public,anon;
grant execute on function public.post_mentions_version(),public.post_mention_candidates(text),public.publish_owned_post_mentions(uuid),public.edit_owned_post_mentions(uuid,text,text,text,uuid[],text[],boolean,text),public.activity_inbox_v2(text,timestamptz,text),public.activity_inbox_summary_v2() to authenticated;
