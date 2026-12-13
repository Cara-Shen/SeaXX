-- Activate only after the signed-image client is installed; old public URLs stop working.
do $$ begin
  if to_regprocedure('public.post_media_access_version()') is null or to_regprocedure('public.publish_owned_post_mentions(uuid)') is null
    or not exists(select 1 from storage.buckets where id='post-media') then raise exception 'Required media/mention service missing';end if;
end $$;

create table public.post_owner_controls (
  post_id uuid primary key references public.posts(id) on delete cascade,
  visibility text not null check(visibility in('public','only_me')),
  section text not null check(section in('active','archived','trashed')),
  revision bigint not null check(revision between 1 and 9007199254740991)
);
alter table public.post_owner_controls enable row level security;
revoke all on public.post_owner_controls from public,anon,authenticated;

create function public.owned_posts_version() returns text
language sql stable security invoker set search_path='' as $$ select 'owned-posts-v1'::text $$;

-- Nonpublic owner states reuse archived publication status, so every existing
-- published-only search/aggregate/comment/notification reader excludes them.
create function public.guard_post_owner_state() returns trigger
language plpgsql security definer set search_path='' as $$
declare p public.posts;c public.post_owner_controls;target uuid;
begin
  if tg_table_name='posts' then
    target:=new.id;
    if tg_op='UPDATE' and old.status in('hidden','removed') and new.status<>old.status and auth.uid()=old.author_id then
      raise exception 'Restricted posts cannot be restored by author' using errcode='42501';
    end if;
  else target:=new.post_id;end if;
  select * into c from public.post_owner_controls where post_id=target;
  if not found then return null;end if;
  select * into p from public.posts where id=target;
  if not found then return null;end if;
  if p.status in('hidden','removed') then return null;end if;
  if p.content_type='event' or p.event_id is not null or
    p.status::text<>(case when c.section='active' and c.visibility='public' then 'published' else 'archived' end) then
    raise exception 'Owner state/publication mismatch' using errcode='23514';
  end if;
  return null;
end $$;
create constraint trigger posts_owner_state_guard after insert or update on public.posts deferrable initially deferred for each row execute function public.guard_post_owner_state();
create constraint trigger controls_owner_state_guard after insert or update on public.post_owner_controls deferrable initially deferred for each row execute function public.guard_post_owner_state();

create function public.owned_post_state(p_post_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
  select jsonb_build_object('postId',p.id,'title',p.title,'visibility',coalesce(c.visibility,'public'),'section',coalesce(c.section,'active'),'revision',coalesce(c.revision,0),
    'manageable',p.content_type<>'event' and p.event_id is null and not exists(select 1 from public.post_events e where e.post_id=p.id)
      and(p.status='published' and p.published_at<=now() or p.status='archived' and c.post_id is not null)) into result
  from public.posts p left join public.post_owner_controls c on c.post_id=p.id where p.id=p_post_id and p.author_id=auth.uid();
  return result;
end $$;

create function public.owned_posts_page(p_section text,p_before_at timestamptz default null,p_before_id uuid default null) returns setof jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
  if p_section is null or p_section not in('active','archived','trashed') or(p_before_at is null)<>(p_before_id is null) then raise exception 'Invalid page' using errcode='22023';end if;
  return query select public.owned_post_state(p.id)||jsonb_build_object('title',p.title,'body',p.body,'createdAt',p.created_at)
  from public.posts p left join public.post_owner_controls c on c.post_id=p.id
  where p.author_id=auth.uid() and coalesce(c.section,'active')=p_section
    and(p.status='published' and p.published_at<=now() or p.status='archived' and c.post_id is not null)
    and(p_before_at is null or(p.created_at,p.id)<(p_before_at,p_before_id))
  order by p.created_at desc,p.id desc limit 30;
end $$;

create function public.owned_posts_counts() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
  select jsonb_build_object('active',count(*)filter(where coalesce(c.section,'active')='active'),'archived',count(*)filter(where c.section='archived'),'trashed',count(*)filter(where c.section='trashed')) into result
  from public.posts p left join public.post_owner_controls c on c.post_id=p.id where p.author_id=auth.uid()
    and(p.status='published' and p.published_at<=now() or p.status='archived' and c.post_id is not null);
  return result;
end $$;

create function public.change_owned_post(p_post_id uuid,p_action text,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p public.posts;current jsonb;next_visibility text;next_section text;
begin
  select * into p from public.posts where id=p_post_id and author_id=auth.uid() for update;
  if not found then raise exception 'Owned post unavailable' using errcode='42501';end if;
  current:=public.owned_post_state(p.id);
  if not(current->>'manageable')::boolean then raise exception 'Post cannot be managed' using errcode='42501';end if;
  if p_revision is null or p_revision<>(current->>'revision')::bigint then raise exception 'Post state changed' using errcode='40001';end if;
  next_visibility:=current->>'visibility';next_section:=current->>'section';
  if p_action in('public','only_me') and next_section='active' then next_visibility:=p_action;
  elsif p_action='archive' and next_section='active' then next_section:='archived';
  elsif p_action='trash' and next_section<>'trashed' then next_section:='trashed';
  elsif p_action='restore' and next_section<>'active' then next_section:='active';next_visibility:='only_me';
  else raise exception 'Invalid state change' using errcode='22023';end if;
  insert into public.post_owner_controls(post_id,visibility,section,revision) values(p.id,next_visibility,next_section,p_revision+1)
  on conflict(post_id) do update set visibility=excluded.visibility,section=excluded.section,revision=excluded.revision;
  update public.posts set status=case when next_section='active' and next_visibility='public' then 'published'::public.publication_status else 'archived'::public.publication_status end where id=p.id;
  -- A visibility/restore operation does not backfill historical @ alerts.
  return public.owned_post_state(p.id);
end $$;

create function public.publish_owned_post_managed(p_post_id uuid,p_visibility text) returns uuid
language plpgsql security definer set search_path='' as $$
declare p public.posts;current jsonb;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
  if p_visibility is null or p_visibility not in('public','only_me') then raise exception 'Invalid visibility' using errcode='22023';end if;
  select * into p from public.posts where id=p_post_id and author_id=auth.uid() and content_type<>'event' and event_id is null for update;
  if not found or exists(select 1 from public.post_events where post_id=p.id) then raise exception 'Owned ordinary post required' using errcode='42501';end if;
  if p.status<>'draft' then
    current:=public.owned_post_state(p.id);
    if(current->>'manageable')::boolean and current->>'section'='active' and current->>'visibility'=p_visibility then return p.id;end if;
    raise exception 'Post state changed' using errcode='40001';
  end if;
  if p_visibility='public' then perform public.publish_owned_post_mentions(p.id);
  else
    insert into public.post_owner_controls values(p.id,'only_me','active',1);
    update public.posts set status='archived',published_at=now() where id=p.id;
  end if;
  return p.id;
end $$;

create function public.edit_owned_post_managed(p_post_id uuid,p_title text,p_body text,p_topic_code text default null,p_tag_ids uuid[] default null,p_custom_labels text[] default null,p_set_cover_text boolean default false,p_cover_text text default null) returns void
language plpgsql security definer set search_path='' as $$
declare p public.posts;current jsonb;
begin
  select * into p from public.posts where id=p_post_id and author_id=auth.uid() for update;
  if not found then raise exception 'Owned post unavailable' using errcode='42501';end if;
  current:=public.owned_post_state(p.id);
  if not(current->>'manageable')::boolean or current->>'section'<>'active' then raise exception 'Restore before editing' using errcode='42501';end if;
  -- Existing text/tag/copy validation runs unchanged inside the same transaction.
  -- The deferred invariant prevents old/direct clients publishing private data.
  if p.status='archived' then update public.posts set status='draft' where id=p.id;end if;
  perform public.edit_owned_post_mentions(p.id,p_title,p_body,p_topic_code,p_tag_ids,p_custom_labels,p_set_cover_text,p_cover_text);
  if p.status='archived' then update public.posts set status='archived' where id=p.id;end if;
end $$;

revoke all on function public.guard_post_owner_state() from public,anon,authenticated;
revoke all on function public.owned_posts_version(),public.owned_post_state(uuid),public.owned_posts_page(text,timestamptz,uuid),public.owned_posts_counts(),public.change_owned_post(uuid,text,bigint),public.publish_owned_post_managed(uuid,text),public.edit_owned_post_managed(uuid,text,text,text,uuid[],text[],boolean,text) from public,anon,authenticated;
grant execute on function public.owned_posts_version(),public.owned_post_state(uuid),public.owned_posts_page(text,timestamptz,uuid),public.owned_posts_counts(),public.change_owned_post(uuid,text,bigint),public.publish_owned_post_managed(uuid,text),public.edit_owned_post_managed(uuid,text,text,text,uuid[],text[],boolean,text) to authenticated;

-- Metadata switch only: do not move/delete/rewrite any image objects.
update storage.buckets set public=false where id='post-media';
