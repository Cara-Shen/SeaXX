-- Custom labels reuse the existing tag associations and search projections.
-- No client INSERT/UPDATE grant on the global tag catalog is introduced.
alter table public.tags drop constraint tags_dimension_check;
alter table public.tags add constraint tags_dimension_check
  check (dimension in ('platform', 'region', 'industry', 'channel', 'function', 'stage', 'custom'));

create or replace function public.set_owned_post_tags(
  p_post_id uuid, p_tag_ids uuid[], p_custom_labels text[]
) returns uuid[]
language plpgsql security definer set search_path = ''
as $$
declare
  requested uuid[];
  raw_label text;
  clean_label text;
  resolved_id uuid;
  custom_slug text;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  perform 1 from public.posts where id = p_post_id and author_id = auth.uid()
    and status in ('draft', 'published') for update;
  if not found then raise exception 'Owned post not found' using errcode = '42501'; end if;
  if p_tag_ids is null or p_custom_labels is null
    or array_position(p_tag_ids, null) is not null or array_position(p_custom_labels, null) is not null
    or cardinality(p_tag_ids) > 5 or cardinality(p_custom_labels) > 5 then
    raise exception 'Invalid tags' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct id), '{}'::uuid[]) into requested from unnest(p_tag_ids) id;
  if exists (select 1 from unnest(requested) requested_id where
    not exists (select 1 from public.tags where id = requested_id and is_active)
    and not exists (select 1 from public.post_tags where post_id = p_post_id and tag_id = requested_id)) then
    raise exception 'Invalid tags' using errcode = '22023';
  end if;
  foreach raw_label in array p_custom_labels loop
    clean_label := regexp_replace(btrim(regexp_replace(btrim(normalize(raw_label, NFKC)), '^#+', '')), ' +', ' ', 'g');
    if char_length(clean_label) not between 1 and 30 or clean_label !~ '^[[:alnum:]_-]+( [[:alnum:]_-]+)*$' then
      raise exception 'Invalid custom label' using errcode = '22023';
    end if;
    -- Never reactivate an inactive label or permit bypassing a retired term by case/hash.
    if exists (select 1 from public.tags where lower(normalize(label, NFKC)) = lower(clean_label) and not is_active) then
      raise exception 'Unavailable custom label' using errcode = '22023';
    end if;
    select id into resolved_id from public.tags where is_active
      and lower(normalize(label, NFKC)) = lower(clean_label) order by created_at, id limit 1;
    if resolved_id is null then
      custom_slug := 'custom-' || md5(lower(clean_label));
      insert into public.tags(slug, label, dimension) values (custom_slug, clean_label, 'custom')
        on conflict(slug) do nothing;
      select id into resolved_id from public.tags where slug = custom_slug and is_active
        and lower(normalize(label, NFKC)) = lower(clean_label);
      if resolved_id is null then raise exception 'Unavailable custom label' using errcode = '22023'; end if;
    end if;
    if not (resolved_id = any(requested)) then requested := array_append(requested, resolved_id); end if;
  end loop;
  if cardinality(requested) > 5 then raise exception 'Too many tags' using errcode = '22023'; end if;
  delete from public.post_tags where post_id = p_post_id and not (tag_id = any(requested));
  insert into public.post_tags(post_id, tag_id) select p_post_id, id from unnest(requested) id
    on conflict(post_id, tag_id) do nothing;
  return requested;
end;
$$;

-- One transaction for text/topic/custom-tag editing; retain the existing RLS path.
create or replace function public.edit_owned_post_with_tags(
  p_post_id uuid, p_title text, p_body text, p_topic_code text, p_tag_ids uuid[], p_custom_labels text[]
) returns void
language plpgsql security invoker set search_path = ''
as $$
declare resolved uuid[];
begin
  resolved := public.set_owned_post_tags(p_post_id, p_tag_ids, p_custom_labels);
  perform public.edit_owned_post(p_post_id, p_title, p_body, p_topic_code, resolved);
end;
$$;

revoke all on function public.set_owned_post_tags(uuid, uuid[], text[]) from public, anon;
revoke all on function public.edit_owned_post_with_tags(uuid, text, text, text, uuid[], text[]) from public, anon;
grant execute on function public.set_owned_post_tags(uuid, uuid[], text[]) to authenticated;
grant execute on function public.edit_owned_post_with_tags(uuid, text, text, text, uuid[], text[]) to authenticated;

-- A read-only capability check stops unsupported custom-tag publication before drafts/uploads.
create or replace function public.custom_post_tags_enabled() returns boolean
language sql stable security invoker set search_path = '' as $$ select true $$;
revoke all on function public.custom_post_tags_enabled() from public, anon;
grant execute on function public.custom_post_tags_enabled() to authenticated;
