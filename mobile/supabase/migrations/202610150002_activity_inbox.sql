-- Owner-approved anonymous, read-only recent activity. NOT push or unread history.
-- No stored event copies, triggers, backfill, raw grants or existing row changes.
create function public.activity_inbox_rows()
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
  select 'comment:'||c.id,'discussion',case when p.author_id=auth.uid() then 'comment' else 'reply' end,
    c.post_id,c.id,p.title,left(c.body,400),case when u.is_public then u.display_name else null end,1::bigint,c.created_at
  from public.comments c join public.posts p on p.id=c.post_id
  join public.profiles u on u.id=c.author_id
  cross join actor a
  where c.author_id<>a.id and public.comment_visible(c.id) and (
    p.author_id=a.id or exists(select 1 from public.comments addressed
      where addressed.id=coalesce(c.reply_to_id,c.parent_id) and addressed.author_id=a.id
        and addressed.post_id=c.post_id and public.comment_visible(addressed.id)))
$$;
revoke all on function public.activity_inbox_rows() from public,anon,authenticated;

create function public.activity_inbox(p_category text, p_before_at timestamptz default null, p_before_key text default null)
returns table(item_key text, category text, kind text, post_id uuid, comment_id uuid,
  title text, body text, actor_name text, quantity bigint, occurred_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then
    raise exception 'Active account required' using errcode='42501';
  end if;
  if p_category not in ('appreciation','followers','discussion') or p_category is null
    or (p_before_at is null)<>(p_before_key is null) or char_length(p_before_key)>100 then
    raise exception 'Invalid activity query' using errcode='22023';
  end if;
  return query select r.* from public.activity_inbox_rows() r
    where r.category=p_category and (p_before_at is null or (r.occurred_at,r.item_key)<(p_before_at,p_before_key))
    order by r.occurred_at desc,r.item_key desc limit 30;
end $$;
revoke all on function public.activity_inbox(text,timestamptz,text) from public,anon;
grant execute on function public.activity_inbox(text,timestamptz,text) to authenticated;

create function public.activity_inbox_summary() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then
    raise exception 'Active account required' using errcode='42501';
  end if;
  select coalesce(jsonb_object_agg(s.category,jsonb_build_object('latest_at',s.latest_at)),'{}'::jsonb)
    into result from (select r.category,max(r.occurred_at) latest_at from public.activity_inbox_rows() r group by r.category) s;
  return result;
end $$;
revoke all on function public.activity_inbox_summary() from public,anon;
grant execute on function public.activity_inbox_summary() to authenticated;
