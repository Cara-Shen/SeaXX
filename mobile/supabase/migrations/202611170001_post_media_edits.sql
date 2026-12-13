-- Requires the separately approved signed/private-media owner-management rollout.
do $$ begin
  if to_regprocedure('public.edit_owned_post_managed(uuid,text,text,text,uuid[],text[],boolean,text)') is null then raise exception 'Owner management required'; end if;
end $$;

create function public.post_media_edits_version() returns text
language sql stable security invoker set search_path='' as $$ select 'post-media-edits-v1'::text $$;

-- No file deletion or overwrite. A single transaction replaces associations,
-- text/tags and @ delivery; a stale editor cannot overwrite a newer saved post.
create function public.edit_owned_post_media(p_post_id uuid,p_revision timestamptz,p_title text,p_body text,p_media jsonb,
  p_topic_code text default null,p_tag_ids uuid[] default null,p_custom_labels text[] default null,
  p_set_cover_text boolean default false,p_cover_text text default null) returns void
language plpgsql security definer set search_path='' as $$
declare p public.posts; item jsonb; path text; media_order integer:=0;
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and status='active') then raise exception 'Active account required' using errcode='42501';end if;
  select * into p from public.posts where id=p_post_id and author_id=auth.uid() for update;
  if not found or p.status not in('published','archived') or p.published_at is null or p.published_at>now() then raise exception 'Owned post unavailable' using errcode='42501';end if;
  if p_revision is null or p.updated_at<>p_revision then raise exception 'Post changed; reload before saving' using errcode='40001';end if;
  if p_media is null or jsonb_typeof(p_media)<>'array' or jsonb_array_length(p_media)>9 then raise exception 'Invalid media selection' using errcode='22023';end if;
  if (select count(distinct value->>'storage_path') from jsonb_array_elements(p_media))<>jsonb_array_length(p_media) then raise exception 'Duplicate media' using errcode='22023';end if;
  for item in select value from jsonb_array_elements(p_media) loop
    path:=item->>'storage_path';
    if jsonb_typeof(item)<>'object' or path is null or length(path)>1024
      or split_part(path,'/',1)<>auth.uid()::text or split_part(path,'/',2)<>p.id::text
      or path~'(^|/)\.\.(/|$)' or path~'[[:cntrl:]]'
      or item->>'mime_type' is null or item->>'mime_type' not in('image/jpeg','image/png','image/webp','image/heic','image/heif')
      or jsonb_typeof(item->'width') is distinct from 'number' or jsonb_typeof(item->'height') is distinct from 'number'
      or (item->>'width')::numeric not between 1 and 2147483647 or (item->>'height')::numeric not between 1 and 2147483647
      or trunc((item->>'width')::numeric)<>(item->>'width')::numeric or trunc((item->>'height')::numeric)<>(item->>'height')::numeric
      or not exists(select 1 from storage.objects o where o.bucket_id='post-media' and o.name=path and o.metadata->>'mimetype'=item->>'mime_type')
      then raise exception 'Media must belong to this post and account' using errcode='42501';end if;
  end loop;
  if p.content_type='event' or p.event_id is not null then
    if p.status<>'published' then raise exception 'Event unavailable' using errcode='42501';end if;
    perform public.edit_owned_post_mentions(p.id,p_title,p_body,p_topic_code,p_tag_ids,p_custom_labels,p_set_cover_text,p_cover_text);
  else
    perform public.edit_owned_post_managed(p.id,p_title,p_body,p_topic_code,p_tag_ids,p_custom_labels,p_set_cover_text,p_cover_text);
  end if;
  delete from public.post_media where post_id=p.id;
  for item in select value from jsonb_array_elements(p_media) loop
    insert into public.post_media(post_id,storage_path,media_kind,mime_type,width,height,sort_order,alt_text)
    values(p.id,item->>'storage_path','image',item->>'mime_type',(item->>'width')::integer,(item->>'height')::integer,media_order,left(p_title,300));
    media_order:=media_order+1;
  end loop;
end $$;
revoke all on function public.post_media_edits_version(),public.edit_owned_post_media(uuid,timestamptz,text,text,jsonb,text,uuid[],text[],boolean,text) from public,anon,authenticated;
grant execute on function public.post_media_edits_version(),public.edit_owned_post_media(uuid,timestamptz,text,text,jsonb,text,uuid[],text[],boolean,text) to authenticated;
