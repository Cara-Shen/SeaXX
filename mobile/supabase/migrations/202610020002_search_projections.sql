create or replace function public.refresh_post_search_document(target_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.search_documents where post_id = target_id;

  insert into public.search_documents (
    kind, post_id, title, summary, searchable_text, topic_codes, facet_codes, is_public, published_at
  )
  select
    'post'::public.search_document_kind,
    p.id,
    p.title,
    left(p.body, 500),
    concat_ws(' ', p.title, p.body, t.label_zh, t.label_en, author.display_name,
      coalesce((select string_agg(tag.label, ' ') from public.post_tags pt join public.tags tag on tag.id = pt.tag_id where pt.post_id = p.id), '')),
    array[p.primary_topic_code],
    coalesce((select array_agg(tag.slug order by tag.slug) from public.post_tags pt join public.tags tag on tag.id = pt.tag_id where pt.post_id = p.id), '{}'),
    true,
    p.published_at
  from public.posts p
  join public.topics t on t.code = p.primary_topic_code
  join public.profiles author on author.id = p.author_id
  where p.id = target_id and p.status = 'published';
end;
$$;

create or replace function public.refresh_organization_search_document(target_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.search_documents where organization_id = target_id;

  insert into public.search_documents (
    kind, organization_id, title, summary, searchable_text, facet_codes, is_public, published_at
  )
  select
    'organization'::public.search_document_kind,
    o.id,
    o.name,
    coalesce(pp.service_summary, o.summary),
    concat_ws(' ', o.name, o.summary, o.description, o.location, pp.service_summary, pp.intended_customer,
      coalesce((select string_agg(so.name || ' ' || coalesce(so.summary, ''), ' ') from public.provider_service_offerings so where so.organization_id = o.id), ''),
      coalesce((select string_agg(r.label, ' ') from public.provider_service_regions r where r.organization_id = o.id), ''),
      coalesce((select string_agg(p.label, ' ') from public.provider_platforms p where p.organization_id = o.id), ''),
      coalesce((select string_agg(i.label, ' ') from public.provider_industries i where i.organization_id = o.id), ''),
      coalesce((select string_agg(l.label, ' ') from public.provider_languages l where l.organization_id = o.id), '')),
    coalesce((
      select array_agg(distinct value order by value)
      from (
        select so.category_code as value from public.provider_service_offerings so where so.organization_id = o.id
        union all select r.region_code from public.provider_service_regions r where r.organization_id = o.id
        union all select p.platform_code from public.provider_platforms p where p.organization_id = o.id
        union all select i.industry_code from public.provider_industries i where i.organization_id = o.id
        union all select s.stage_code from public.provider_customer_stages s where s.organization_id = o.id
        union all select l.language_code from public.provider_languages l where l.organization_id = o.id
      ) facets
    ), '{}'),
    o.is_public,
    o.updated_at
  from public.organizations o
  left join public.provider_profiles pp on pp.organization_id = o.id
  where o.id = target_id and o.status = 'active';
end;
$$;

create or replace function public.refresh_profile_search_document(target_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.search_documents where profile_id = target_id;

  insert into public.search_documents (
    kind, profile_id, title, summary, searchable_text, facet_codes, is_public, published_at
  )
  select
    'profile'::public.search_document_kind,
    p.id,
    p.display_name,
    coalesce(p.expertise_summary, p.bio),
    concat_ws(' ', p.display_name, p.role_title, p.region, p.industry, p.expertise_summary, p.bio),
    array_remove(array[p.region, p.industry], null),
    p.is_public,
    p.updated_at
  from public.profiles p
  where p.id = target_id and p.status = 'active';
end;
$$;

create or replace function public.refresh_tool_search_document(target_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.search_documents where tool_id = target_id;

  insert into public.search_documents (
    kind, tool_id, title, summary, searchable_text, facet_codes, is_public, published_at
  )
  select
    'tool'::public.search_document_kind,
    t.id,
    t.name,
    t.summary,
    concat_ws(' ', t.name, t.summary, array_to_string(t.use_cases, ' '), array_to_string(t.supported_platforms, ' '), t.pricing_note),
    array_cat(array['software_tools'], array_cat(t.use_cases, t.supported_platforms)),
    true,
    t.updated_at
  from public.tools t
  where t.id = target_id and t.status = 'published';
end;
$$;

create or replace function public.refresh_event_search_document(target_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.search_documents where event_id = target_id;

  insert into public.search_documents (
    kind, event_id, title, summary, searchable_text, facet_codes, is_public, published_at
  )
  select
    'event'::public.search_document_kind,
    e.id,
    e.title,
    e.summary,
    concat_ws(' ', e.title, e.summary, e.location_name, e.address, e.region, o.name),
    array_remove(array['events_communities', e.region, e.format::text], null),
    true,
    e.updated_at
  from public.events e
  left join public.organizations o on o.id = e.organizer_organization_id
  where e.id = target_id and e.status = 'published';
end;
$$;

create or replace function public.sync_post_search_document() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_post_search_document(coalesce(new.id, old.id));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function public.sync_post_tag_search_document() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_post_search_document(coalesce(new.post_id, old.post_id));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function public.sync_organization_search_document() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_organization_search_document(coalesce(new.id, old.id));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function public.sync_provider_search_document() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_organization_search_document(coalesce(new.organization_id, old.organization_id));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function public.sync_profile_search_document() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_profile_search_document(coalesce(new.id, old.id));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function public.sync_tool_search_document() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_tool_search_document(coalesce(new.id, old.id));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function public.sync_event_search_document() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.refresh_event_search_document(coalesce(new.id, old.id));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger posts_sync_search after insert or update or delete on public.posts for each row execute function public.sync_post_search_document();
create trigger post_tags_sync_search after insert or update or delete on public.post_tags for each row execute function public.sync_post_tag_search_document();
create trigger organizations_sync_search after insert or update or delete on public.organizations for each row execute function public.sync_organization_search_document();
create trigger provider_profiles_sync_search after insert or update or delete on public.provider_profiles for each row execute function public.sync_provider_search_document();
create trigger provider_offerings_sync_search after insert or update or delete on public.provider_service_offerings for each row execute function public.sync_provider_search_document();
create trigger provider_regions_sync_search after insert or update or delete on public.provider_service_regions for each row execute function public.sync_provider_search_document();
create trigger provider_platforms_sync_search after insert or update or delete on public.provider_platforms for each row execute function public.sync_provider_search_document();
create trigger provider_industries_sync_search after insert or update or delete on public.provider_industries for each row execute function public.sync_provider_search_document();
create trigger provider_stages_sync_search after insert or update or delete on public.provider_customer_stages for each row execute function public.sync_provider_search_document();
create trigger provider_languages_sync_search after insert or update or delete on public.provider_languages for each row execute function public.sync_provider_search_document();
create trigger profiles_sync_search after insert or update or delete on public.profiles for each row execute function public.sync_profile_search_document();
create trigger tools_sync_search after insert or update or delete on public.tools for each row execute function public.sync_tool_search_document();
create trigger events_sync_search after insert or update or delete on public.events for each row execute function public.sync_event_search_document();

revoke all on function public.refresh_post_search_document(uuid) from public, anon, authenticated;
revoke all on function public.refresh_organization_search_document(uuid) from public, anon, authenticated;
revoke all on function public.refresh_profile_search_document(uuid) from public, anon, authenticated;
revoke all on function public.refresh_tool_search_document(uuid) from public, anon, authenticated;
revoke all on function public.refresh_event_search_document(uuid) from public, anon, authenticated;
revoke all on function public.sync_post_search_document() from public, anon, authenticated;
revoke all on function public.sync_post_tag_search_document() from public, anon, authenticated;
revoke all on function public.sync_organization_search_document() from public, anon, authenticated;
revoke all on function public.sync_provider_search_document() from public, anon, authenticated;
revoke all on function public.sync_profile_search_document() from public, anon, authenticated;
revoke all on function public.sync_tool_search_document() from public, anon, authenticated;
revoke all on function public.sync_event_search_document() from public, anon, authenticated;
