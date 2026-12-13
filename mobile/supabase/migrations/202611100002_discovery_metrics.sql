-- D-073: PREPARED ONLY. No legacy content, policies or grants are rewritten.
-- Private dedup state is not an activity feed, ad profile or readable history.
create table public.discovery_exclusions (
  id bigint generated always as identity primary key,
  profile_id uuid unique references public.profiles(id) on delete cascade,
  post_id uuid unique references public.posts(id) on delete cascade,
  check ((profile_id is null) <> (post_id is null))
);
create table public.post_view_windows (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  ticket uuid,
  started_at timestamptz not null,
  last_counted_at timestamptz,
  expires_at timestamptz not null,
  primary key(profile_id,post_id)
);
create index post_view_windows_expiry on public.post_view_windows(expires_at);
create table public.post_view_totals (
  post_id uuid primary key references public.posts(id) on delete cascade,
  view_count bigint not null default 0 check(view_count >= 0)
);
alter table public.discovery_exclusions enable row level security;
alter table public.post_view_windows enable row level security;
alter table public.post_view_totals enable row level security;
revoke all on public.discovery_exclusions,public.post_view_windows,public.post_view_totals from public,anon,authenticated;
revoke all on sequence public.discovery_exclusions_id_seq from public,anon,authenticated;

-- Operator-controlled QA exclusions plus trusted existing seed markers.
-- No client-supplied profile flag, display-name or hashtag can bypass this.
create function public.discovery_eligible_post(p_post_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.posts p
    join public.profiles a on a.id=p.author_id
    join auth.users u on u.id=a.id
    where p.id=p_post_id and p.status='published' and p.published_at<=now() and a.is_public and a.status='active'
      and not coalesce(u.raw_app_meta_data ? 'seaxx_seed',false)
      and coalesce(u.email,'') !~* '@seaxx\.(invalid|test)$'
      and not exists(select 1 from public.discovery_exclusions e where e.post_id=p.id or e.profile_id=a.id));
$$;
revoke all on function public.discovery_eligible_post(uuid) from public,anon,authenticated;

create function public.discovery_popular_topics()
returns table(label text,post_count bigint,author_count bigint)
language sql stable security definer set search_path='' as $$
  select min(t.label),count(distinct p.id),count(distinct p.author_id)
  from public.tags t join public.post_tags pt on pt.tag_id=t.id join public.posts p on p.id=pt.post_id
  where t.is_active and p.published_at>=now()-interval '7 days' and p.published_at<=now()
    and public.discovery_eligible_post(p.id)
  group by lower(normalize(t.label,NFKC))
  order by count(distinct p.author_id) desc,count(distinct p.id) desc,max(p.published_at) desc,min(t.label)
  limit 12;
$$;
create function public.discovery_topic_metrics(p_label text) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('post_count',count(distinct p.id),
    'recent_posts',count(distinct p.id) filter(where p.published_at>=now()-interval '7 days'),
    'recent_authors',count(distinct p.author_id) filter(where p.published_at>=now()-interval '7 days'))
  from public.posts p join public.post_tags pt on pt.post_id=p.id join public.tags t on t.id=pt.tag_id
  where t.is_active and lower(normalize(t.label,NFKC))=lower(normalize(trim(p_label),NFKC)) and char_length(p_label) between 1 and 30
    and p.published_at<=now() and public.discovery_eligible_post(p.id);
$$;
create function public.discovery_post_views(p_post_id uuid) returns bigint
language sql stable security definer set search_path='' as $$
  select coalesce((select v.view_count from public.post_view_totals v where v.post_id=p_post_id),0)
  where public.discovery_eligible_post(p_post_id);
$$;

create function public.discovery_begin_view(p_post_id uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); stamp timestamptz:=clock_timestamp(); token uuid; previous timestamptz;
begin
  if actor is null or not exists(select 1 from public.profiles a join auth.users u on u.id=a.id
    where a.id=actor and a.status='active' and not coalesce(u.raw_app_meta_data ? 'seaxx_seed',false)
      and coalesce(u.email,'') !~* '@seaxx\.(invalid|test)$'
      and not exists(select 1 from public.discovery_exclusions e where e.profile_id=actor)) then
    raise exception 'Active member required' using errcode='42501';
  end if;
  if not public.discovery_eligible_post(p_post_id) or exists(select 1 from public.posts where id=p_post_id and author_id=actor) then return null; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('view-actor:'||actor::text,0));
  if (select count(*) from public.post_view_windows where profile_id=actor and started_at>stamp-interval '1 minute')>=30 then
    raise exception 'View rate limited' using errcode='54000';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('view:'||actor::text||':'||p_post_id::text,0));
  -- Lazy physical cleanup is bounded. Expired state is logically ignored even
  -- without traffic; guaranteed wall-clock erasure needs a separately operated job.
  delete from public.post_view_windows where ctid in(select ctid from public.post_view_windows where expires_at<stamp limit 500 for update skip locked);
  select w.last_counted_at into previous from public.post_view_windows w where w.profile_id=actor and w.post_id=p_post_id and w.expires_at>stamp;
  if previous>stamp-interval '24 hours' then return null; end if;
  token:=extensions.gen_random_uuid();
  insert into public.post_view_windows(profile_id,post_id,ticket,started_at,last_counted_at,expires_at)
    values(actor,p_post_id,token,stamp,previous,stamp+interval '30 days')
    on conflict(profile_id,post_id) do update set ticket=excluded.ticket,started_at=excluded.started_at,expires_at=excluded.expires_at;
  return token;
end $$;
create function public.discovery_confirm_view(p_post_id uuid,p_ticket uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); stamp timestamptz:=clock_timestamp(); receipt public.post_view_windows;
begin
  if actor is null or not exists(select 1 from public.profiles a join auth.users u on u.id=a.id
    where a.id=actor and a.status='active' and not coalesce(u.raw_app_meta_data ? 'seaxx_seed',false)
      and coalesce(u.email,'') !~* '@seaxx\.(invalid|test)$') then
    raise exception 'Active member required' using errcode='42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('view:'||actor::text||':'||p_post_id::text,0));
  select * into receipt from public.post_view_windows where profile_id=actor and post_id=p_post_id for update;
  if receipt.ticket is null or receipt.ticket is distinct from p_ticket or receipt.started_at>stamp-interval '3 seconds'
    or receipt.started_at<stamp-interval '10 minutes' or receipt.expires_at<=stamp
    or receipt.last_counted_at>stamp-interval '24 hours'
    or not public.discovery_eligible_post(p_post_id)
    or exists(select 1 from public.posts where id=p_post_id and author_id=actor)
    or exists(select 1 from public.discovery_exclusions where profile_id=actor) then return false; end if;
  update public.post_view_windows set ticket=null,last_counted_at=stamp,expires_at=stamp+interval '30 days' where profile_id=actor and post_id=p_post_id;
  insert into public.post_view_totals(post_id,view_count) values(p_post_id,1)
    on conflict(post_id) do update set view_count=public.post_view_totals.view_count+1;
  return true;
end $$;

revoke all on function public.discovery_popular_topics(),public.discovery_topic_metrics(text),public.discovery_post_views(uuid),public.discovery_begin_view(uuid),public.discovery_confirm_view(uuid,uuid) from public,anon,authenticated;
grant execute on function public.discovery_popular_topics(),public.discovery_topic_metrics(text),public.discovery_post_views(uuid) to anon,authenticated;
grant execute on function public.discovery_begin_view(uuid),public.discovery_confirm_view(uuid,uuid) to authenticated;
comment on table public.post_view_windows is 'Private last-count/dwell dedup only; 30-day logical expiry plus bounded lazy cleanup. No client reads/writes; no IP/device/body/history. Not proof of human attention.';
comment on table public.discovery_exclusions is 'Operator-only explicit QA/sample exclusions. Existing seed markers are excluded independently. Unmarked test content needs an approved manifest before public heat rollout.';
comment on function public.discovery_popular_topics() is 'Version 1: visible active-tag posts published in rolling 7 days; distinct authors then posts then recency. No ad/AI/private-collection signals.';
