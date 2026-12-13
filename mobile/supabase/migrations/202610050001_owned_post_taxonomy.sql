-- Atomic owner-scoped editing. Keep all existing RLS and search-sync triggers.
create or replace function public.edit_owned_post(
  p_post_id uuid, p_title text, p_body text, p_topic_code text, p_tag_ids uuid[]
) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  current_topic text;
  requested_tags uuid[];
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select primary_topic_code into current_topic from public.posts
  where id = p_post_id and author_id = auth.uid() and status in ('draft', 'published') for update;
  if not found then raise exception 'Owned post not found' using errcode = '42501'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 4 and 160
    or p_body is null or char_length(btrim(p_body)) not between 1 and 30000 then
    raise exception 'Invalid title or body' using errcode = '22023';
  end if;
  if p_topic_code is null or (p_topic_code <> current_topic and not exists (
    select 1 from public.topics where code = p_topic_code and is_active
  )) then raise exception 'Invalid topic' using errcode = '22023'; end if;
  if p_tag_ids is null or array_position(p_tag_ids, null) is not null or cardinality(p_tag_ids) > 5 then
    raise exception 'Invalid tags' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct tag_id), '{}'::uuid[]) into requested_tags from unnest(p_tag_ids) tag_id;
  if exists (
    select 1 from unnest(requested_tags) requested(tag_id)
    where not exists (select 1 from public.tags t where t.id = requested.tag_id and t.is_active)
      and not exists (select 1 from public.post_tags pt where pt.post_id = p_post_id and pt.tag_id = requested.tag_id)
  ) then raise exception 'Invalid tags' using errcode = '22023'; end if;

  update public.posts set title = btrim(p_title), body = btrim(p_body), primary_topic_code = p_topic_code
  where id = p_post_id and author_id = auth.uid();
  delete from public.post_tags where post_id = p_post_id and not (tag_id = any(requested_tags));
  insert into public.post_tags (post_id, tag_id)
  select p_post_id, tag_id from unnest(requested_tags) tag_id
  on conflict (post_id, tag_id) do nothing;
end;
$$;

revoke all on function public.edit_owned_post(uuid, text, text, text, uuid[]) from public, anon;
grant execute on function public.edit_owned_post(uuid, text, text, text, uuid[]) to authenticated;
