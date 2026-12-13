-- Lightweight one-way follows, post likes and private reversible feed hiding.
-- No notifications, mutual-friend gate, location collection or recommendation scoring.
create table public.profile_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create table public.post_likes (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, post_id)
);
create index post_likes_by_post on public.post_likes(post_id);
create table public.post_hides (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, post_id)
);
alter table public.profile_follows enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_hides enable row level security;
revoke all on public.profile_follows, public.post_likes, public.post_hides from public, anon, authenticated;
grant select on public.profile_follows, public.post_likes, public.post_hides to authenticated;
create policy own_follows on public.profile_follows for select to authenticated using (follower_id = auth.uid());
create policy own_likes on public.post_likes for select to authenticated using (profile_id = auth.uid());
create policy own_hides on public.post_hides for select to authenticated using (profile_id = auth.uid());

create function public.set_profile_follow(p_following_id uuid, p_following boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not exists(select 1 from public.profiles where id = actor and status = 'active') then
    raise exception 'Sign in with an active account' using errcode = '42501';
  end if;
  if p_following is null or p_following_id is null or actor = p_following_id then
    raise exception 'Invalid follow' using errcode = '22023';
  end if;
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
end $$;

create function public.set_post_like(p_post_id uuid, p_liked boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not exists(select 1 from public.profiles where id = actor and status = 'active') then
    raise exception 'Sign in with an active account' using errcode = '42501';
  end if;
  if p_liked is null or p_post_id is null then raise exception 'Invalid like' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('like:' || actor::text || ':' || p_post_id::text, 0));
  if p_liked then
    if not exists(select 1 from public.posts where id = p_post_id and status = 'published') then
      raise exception 'Post unavailable' using errcode = '42501';
    end if;
    insert into public.post_likes(profile_id, post_id) values(actor, p_post_id) on conflict do nothing;
  else
    delete from public.post_likes where profile_id = actor and post_id = p_post_id;
  end if;
  return p_liked;
end $$;

create function public.set_post_hidden(p_post_id uuid, p_hidden boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or not exists(select 1 from public.profiles where id = actor and status = 'active') then
    raise exception 'Sign in with an active account' using errcode = '42501';
  end if;
  if p_hidden is null or p_post_id is null then raise exception 'Invalid feedback' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('hide:' || actor::text || ':' || p_post_id::text, 0));
  if p_hidden then
    if not exists(select 1 from public.posts where id = p_post_id and status = 'published') then
      raise exception 'Post unavailable' using errcode = '42501';
    end if;
    insert into public.post_hides(profile_id, post_id) values(actor, p_post_id) on conflict do nothing;
  else
    delete from public.post_hides where profile_id = actor and post_id = p_post_id;
  end if;
  return p_hidden;
end $$;

create function public.post_like_counts(p_post_ids uuid[])
returns table(post_id uuid, like_count bigint) language sql stable security definer set search_path = '' as $$
  select p.id, count(l.profile_id) from public.posts p
  left join public.post_likes l on l.post_id = p.id
  where p.status = 'published' and p.id = any(p_post_ids[1:100])
  group by p.id;
$$;

create function public.community_feed_post_ids(p_view text default 'recommended', p_region text default '', p_limit integer default 30)
returns table(post_id uuid) language plpgsql stable security invoker set search_path = '' as $$
begin
  if p_view not in ('recommended', 'local', 'following') or p_view is null then
    raise exception 'Invalid feed view' using errcode = '22023';
  end if;
  if p_view = 'following' and auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  return query
    select p.id from public.posts p
    left join public.profiles a on a.id = p.author_id
    where p.status = 'published'
      and (auth.uid() is null or not exists(select 1 from public.post_hides h where h.profile_id = auth.uid() and h.post_id = p.id))
      and (p_view <> 'local' or (
        a.is_public and a.status = 'active' and nullif(btrim(p_region), '') is not null
        and lower(regexp_replace(btrim(a.region), '\s+', ' ', 'g')) = lower(regexp_replace(btrim(p_region), '\s+', ' ', 'g'))
      ))
      and (p_view <> 'following' or (a.is_public and a.status = 'active' and exists(
        select 1 from public.profile_follows f where f.follower_id = auth.uid() and f.following_id = p.author_id
      )))
    order by p.published_at desc nulls last, p.id
    limit greatest(1, least(coalesce(p_limit, 30), 100));
end $$;

-- Anonymous feed callers need table SELECT but RLS supplies no rows for them.
grant select on public.profile_follows, public.post_hides to anon;
revoke all on function public.set_profile_follow(uuid,boolean), public.set_post_like(uuid,boolean), public.set_post_hidden(uuid,boolean), public.post_like_counts(uuid[]), public.community_feed_post_ids(text,text,integer) from public, anon, authenticated;
grant execute on function public.set_profile_follow(uuid,boolean), public.set_post_like(uuid,boolean), public.set_post_hidden(uuid,boolean) to authenticated;
grant execute on function public.post_like_counts(uuid[]), public.community_feed_post_ids(text,text,integer) to anon, authenticated;
