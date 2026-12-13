-- Prepared only. Independent generated-cover copy, retaining existing RLS.
alter table public.posts add column cover_text text;
alter table public.posts add constraint posts_cover_text_check check (
  cover_text is null or (cover_text=btrim(cover_text) and char_length(cover_text) between 1 and 80)
);

create function public.post_cover_text_enabled() returns boolean
language sql stable security invoker set search_path='' as $$ select true $$;

create function public.edit_owned_post_cover_text(
  p_post_id uuid, p_title text, p_body text, p_cover_text text,
  p_topic_code text default null, p_tag_ids uuid[] default null, p_custom_labels text[] default null
) returns void language plpgsql security invoker set search_path='' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and status='active') then
    raise exception 'Active account required' using errcode='42501';
  end if;
  perform 1 from public.posts where id=p_post_id and author_id=auth.uid() and status in ('draft','published') for update;
  if not found then raise exception 'Owned post not found' using errcode='42501'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 4 and 160
    or p_body is null or char_length(btrim(p_body)) not between 1 and 30000
    or (p_cover_text is not null and char_length(btrim(p_cover_text))>80) then
    raise exception 'Invalid post copy' using errcode='22023';
  end if;
  if p_topic_code is not null then
    if p_custom_labels is null then
      perform public.edit_owned_post(p_post_id,p_title,p_body,p_topic_code,p_tag_ids);
    else
      perform public.edit_owned_post_with_tags(p_post_id,p_title,p_body,p_topic_code,p_tag_ids,p_custom_labels);
    end if;
  elsif p_tag_ids is not null or p_custom_labels is not null then
    raise exception 'Invalid taxonomy' using errcode='22023';
  end if;
  update public.posts set title=btrim(p_title),body=btrim(p_body),cover_text=nullif(btrim(p_cover_text),'')
  where id=p_post_id and author_id=auth.uid();
end $$;

revoke all on function public.post_cover_text_enabled() from public,anon;
revoke all on function public.edit_owned_post_cover_text(uuid,text,text,text,text,uuid[],text[]) from public,anon;
grant execute on function public.post_cover_text_enabled() to authenticated;
grant execute on function public.edit_owned_post_cover_text(uuid,text,text,text,text,uuid[],text[]) to authenticated;
