-- LOCAL PREPARATION ONLY: separate owner approval before hosted activation.
-- Root comments remain compatible with old clients. No existing rows rewritten.
do $$ begin
  if exists(select 1 from public.comments c left join public.comments r on r.id=c.parent_id
    where c.parent_id is not null and (r.id is null or r.parent_id is not null or r.post_id<>c.post_id)) then
    raise exception 'Existing cross-post/deep comment ancestry needs review before activation';
  end if;
  if exists(select 1 from pg_catalog.pg_policies where schemaname='public' and tablename='comments'
    and cmd in ('SELECT','ALL') and policyname<>'visible comments') then
    raise exception 'Unexpected comment read policy needs review before activation';
  end if;
end $$;
alter table public.comments add column reply_to_id uuid references public.comments(id);
create index comments_parent_created on public.comments(parent_id, created_at);
create table public.comment_likes (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  comment_id uuid not null references public.comments(id) on delete cascade,
  created_at timestamptz not null default now(), primary key(profile_id,comment_id)
);
create index comment_likes_by_comment on public.comment_likes(comment_id);
create table public.comment_hides (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  comment_id uuid not null references public.comments(id) on delete cascade,
  created_at timestamptz not null default now(), primary key(profile_id,comment_id)
);
create table public.comment_saves (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  comment_id uuid not null references public.comments(id) on delete cascade,
  created_at timestamptz not null default now(), primary key(profile_id,comment_id)
);
create index comment_saves_by_owner_date on public.comment_saves(profile_id,created_at desc,comment_id desc);
create table public.comment_reports (
  id uuid primary key,
  reporter_id uuid not null references public.profiles(id),
  comment_id uuid not null references public.comments(id),
  post_id uuid not null references public.posts(id),
  details text not null check(char_length(details) between 1 and 500),
  status text not null default 'submitted' check(status in ('submitted','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now()
);
alter table public.comment_likes enable row level security;
alter table public.comment_hides enable row level security;
alter table public.comment_reports enable row level security;
alter table public.comment_saves enable row level security;
revoke all on public.comment_likes, public.comment_hides, public.comment_reports, public.comment_saves from public, anon, authenticated;
grant select on public.comment_likes, public.comment_hides, public.comment_reports, public.comment_saves to authenticated;
create policy own_comment_likes on public.comment_likes for select to authenticated using(profile_id=auth.uid());
create policy own_comment_hides on public.comment_hides for select to authenticated using(profile_id=auth.uid());
create policy own_comment_reports on public.comment_reports for select to authenticated using(reporter_id=auth.uid());
create policy own_comment_saves on public.comment_saves for select to authenticated using(profile_id=auth.uid());

-- Shared visibility, including the root of a reply. No liker identities or
-- reporter details are part of the public reading projection.
create function public.comment_visible(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.comments c
    join public.posts p on p.id=c.post_id join public.profiles a on a.id=p.author_id
    join public.profiles ca on ca.id=c.author_id
    where c.id=p_id and c.status='published' and p.status='published'
      and a.status='active' and a.is_public and ca.status='active'
      and (c.parent_id is null or exists(select 1 from public.comments r
        join public.profiles ra on ra.id=r.author_id
        where r.id=c.parent_id and r.post_id=c.post_id and r.parent_id is null
          and r.status='published' and ra.status='active')))
$$;

-- Apply the same visibility to direct table reads as to RPC projections, so
-- moderating a root cannot leave its replies exposed through the legacy API.
drop policy if exists "visible comments" on public.comments;
create policy "visible comments" on public.comments for select using(public.comment_visible(id));

create function public.guard_comment_thread() returns trigger
language plpgsql security definer set search_path='' as $$
declare target public.comments;
begin
  if tg_op='UPDATE' then
    if new.id<>old.id or new.author_id<>old.author_id or new.post_id<>old.post_id
      or new.parent_id is distinct from old.parent_id or new.reply_to_id is distinct from old.reply_to_id then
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
end $$;
create trigger comments_guard_thread before insert or update on public.comments
  for each row execute function public.guard_comment_thread();

create function public.read_post_comments(p_post_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'author_id',c.author_id,'body',c.body,
    'parent_id',c.parent_id,'reply_to_id',c.reply_to_id,'created_at',c.created_at,
    'display_name',case when a.is_public or a.id=auth.uid() then a.display_name else null end)
    order by c.created_at,c.id),'[]'::jsonb)
  from public.comments c join public.profiles a on a.id=c.author_id
  where c.post_id=p_post_id and public.comment_visible(c.id)
$$;
create function public.read_comment_engagement(p_post_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,
    'count',(select count(*) from public.comment_likes l join public.profiles a on a.id=l.profile_id where l.comment_id=c.id and a.status='active'),
    'liked',exists(select 1 from public.comment_likes l where l.comment_id=c.id and l.profile_id=auth.uid()),
    'hidden',exists(select 1 from public.comment_hides h where h.comment_id=c.id and h.profile_id=auth.uid()),
    'saved',exists(select 1 from public.comment_saves s where s.comment_id=c.id and s.profile_id=auth.uid()))),'[]'::jsonb)
  from public.comments c where c.post_id=p_post_id and public.comment_visible(c.id)
$$;
create function public.set_comment_interaction(p_comment_id uuid,p_kind text,p_desired boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
  if actor is null or not exists(select 1 from public.profiles where id=actor and status='active') then raise exception 'Active account required' using errcode='42501'; end if;
  if p_comment_id is null or p_kind is null or p_kind not in ('like','hide','save') or p_desired is null then raise exception 'Invalid interaction' using errcode='22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('comment:'||actor::text||':'||p_comment_id::text||':'||p_kind,0));
  if p_desired and not public.comment_visible(p_comment_id) then raise exception 'Visible comment required' using errcode='42501'; end if;
  if p_kind='like' then
    if p_desired then insert into public.comment_likes(profile_id,comment_id) values(actor,p_comment_id) on conflict do nothing;
    else delete from public.comment_likes where profile_id=actor and comment_id=p_comment_id; end if;
  elsif p_kind='hide' then
    if p_desired then insert into public.comment_hides(profile_id,comment_id) values(actor,p_comment_id) on conflict do nothing;
    else delete from public.comment_hides where profile_id=actor and comment_id=p_comment_id; end if;
  else
    if p_desired then insert into public.comment_saves(profile_id,comment_id) values(actor,p_comment_id) on conflict do nothing;
    else delete from public.comment_saves where profile_id=actor and comment_id=p_comment_id; end if;
  end if;
  return p_desired;
end $$;

-- Only the acting owner's current visible comments; no arbitrary owner argument,
-- private profile names, hidden/moderated bodies or public bookmark aggregates.
-- Return one look-ahead row for a stable 50-item cursor page, never a silent cap.
create function public.read_saved_comments(p_before_at timestamptz default null,p_before_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501'; end if;
  if (p_before_at is null)<>(p_before_id is null) then raise exception 'Complete cursor required' using errcode='22023'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(r) order by r.saved_at desc,r.id desc),'[]'::jsonb) from (
    select c.id,c.post_id,c.author_id,c.body,p.title as post_title,s.profile_id,s.created_at as saved_at,
      case when a.is_public or a.id=auth.uid() then a.display_name else null end as display_name
    from public.comment_saves s join public.comments c on c.id=s.comment_id
      join public.posts p on p.id=c.post_id join public.profiles a on a.id=c.author_id
    where s.profile_id=auth.uid() and public.comment_visible(c.id)
      and (p_before_at is null or (s.created_at,s.comment_id)<(p_before_at,p_before_id))
    order by s.created_at desc,s.comment_id desc limit 51
  ) r);
end $$;

create function public.submit_comment_reply(p_post_id uuid,p_comment_id uuid,p_reply_to_id uuid,p_body text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); clean text:=btrim(p_body); target public.comments; result public.comments; name text;
begin
  if actor is null or not exists(select 1 from public.profiles where id=actor and status='active') then raise exception 'Active account required' using errcode='42501'; end if;
  if p_post_id is null or p_comment_id is null or p_reply_to_id is null or clean is null or char_length(clean) not between 1 and 3000 then raise exception 'Invalid reply' using errcode='22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('reply:'||p_comment_id::text,0));
  select * into result from public.comments where id=p_comment_id;
  if found then
    if result.author_id<>actor or result.post_id<>p_post_id or result.reply_to_id is distinct from p_reply_to_id or result.body<>clean then raise exception 'Reply intent mismatch' using errcode='22023'; end if;
  else
    select * into target from public.comments where id=p_reply_to_id;
    if not found or target.post_id<>p_post_id or not public.comment_visible(target.id) then raise exception 'Visible same-post comment required' using errcode='42501'; end if;
    insert into public.comments(id,post_id,author_id,parent_id,reply_to_id,body,status)
      values(p_comment_id,p_post_id,actor,coalesce(target.parent_id,target.id),target.id,clean,'published') returning * into result;
  end if;
  select display_name into name from public.profiles where id=actor;
  return jsonb_build_object('id',result.id,'post_id',result.post_id,'author_id',result.author_id,
    'parent_id',result.parent_id,'reply_to_id',result.reply_to_id,'body',result.body,'status',result.status,'created_at',result.created_at,'display_name',name);
end $$;
create function public.read_comment_reply(p_comment_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result public.comments; name text;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501'; end if;
  select * into result from public.comments where id=p_comment_id and author_id=auth.uid() and reply_to_id is not null;
  if not found then return null; end if;
  select display_name into name from public.profiles where id=auth.uid();
  return jsonb_build_object('id',result.id,'post_id',result.post_id,'author_id',result.author_id,
    'parent_id',result.parent_id,'reply_to_id',result.reply_to_id,'body',result.body,'status',result.status,'created_at',result.created_at,'display_name',name);
end $$;
create function public.comment_reports_enabled() returns boolean
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501'; end if;
  return true;
end $$;
create function public.submit_comment_report(p_comment_id uuid,p_report_id uuid,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); clean text:=btrim(p_reason); receipt public.comment_reports; target public.comments;
begin
  if actor is null or not exists(select 1 from public.profiles where id=actor and status='active') then raise exception 'Active account required' using errcode='42501'; end if;
  if p_comment_id is null or p_report_id is null or clean is null or char_length(clean) not between 1 and 500 then raise exception 'Invalid report' using errcode='22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('comment-report:'||p_report_id::text,0));
  select * into receipt from public.comment_reports where id=p_report_id;
  if found then
    if receipt.reporter_id<>actor or receipt.comment_id<>p_comment_id or receipt.details<>clean then raise exception 'Report intent mismatch' using errcode='22023'; end if;
  else
    select * into target from public.comments where id=p_comment_id;
    if not found or not public.comment_visible(target.id) then raise exception 'Visible comment required' using errcode='42501'; end if;
    insert into public.comment_reports(id,reporter_id,comment_id,post_id,details) values(p_report_id,actor,p_comment_id,target.post_id,clean) returning * into receipt;
  end if;
  return to_jsonb(receipt);
end $$;
create function public.read_comment_report(p_report_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare receipt public.comment_reports;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501'; end if;
  select * into receipt from public.comment_reports where id=p_report_id and reporter_id=auth.uid();
  if not found then return null; end if;
  return to_jsonb(receipt);
end $$;

revoke all on function public.comment_visible(uuid),public.guard_comment_thread() from public,anon,authenticated;
grant execute on function public.comment_visible(uuid) to anon,authenticated;
revoke all on function public.read_post_comments(uuid),public.read_comment_engagement(uuid),public.set_comment_interaction(uuid,text,boolean),
  public.submit_comment_reply(uuid,uuid,uuid,text),public.read_comment_reply(uuid),public.comment_reports_enabled(),
  public.submit_comment_report(uuid,uuid,text),public.read_comment_report(uuid),public.read_saved_comments(timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.read_post_comments(uuid),public.read_comment_engagement(uuid) to anon,authenticated;
grant execute on function public.set_comment_interaction(uuid,text,boolean),public.submit_comment_reply(uuid,uuid,uuid,text),
  public.read_comment_reply(uuid),public.comment_reports_enabled(),public.submit_comment_report(uuid,uuid,text),public.read_comment_report(uuid),public.read_saved_comments(timestamptz,uuid) to authenticated;
