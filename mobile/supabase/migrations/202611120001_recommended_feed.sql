-- D-075 prepared only: read-only hybrid recommendation. No new tables, logs,
-- grants on existing tables, behavior collection, AI, moderation or ads.
create function public.recommendation_rules_version() returns text
language sql immutable security definer set search_path='' as $$ select 'hybrid-v1'::text $$;

create function public.recommended_feed_v1(p_interest_ids uuid[] default '{}', p_limit integer default 30)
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
      and (p.content_type<>'event' or exists(select 1 from public.events e where e.id=p.event_id and e.status='published' and coalesce(e.ends_at,e.starts_at)>now()))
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
revoke all on function public.recommendation_rules_version(),public.recommended_feed_v1(uuid[],integer) from public,anon,authenticated;
grant execute on function public.recommendation_rules_version(),public.recommended_feed_v1(uuid[],integer) to anon,authenticated;
comment on function public.recommended_feed_v1(uuid[],integer) is 'hybrid-v1: explicit topics, freshness, capped real-feedback proxy, own follows; author/topic diversity and every-sixth eligible low-feedback exploration. No visits, identities, scores or hidden preferences returned. Not truth/verification or learned model. Following/Local unchanged.';
