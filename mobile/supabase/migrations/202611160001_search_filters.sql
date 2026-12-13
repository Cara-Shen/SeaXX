-- Prepared only. Read-only post search; existing search, data and RLS stay intact.
create function public.post_search_version() returns text
language sql immutable security invoker set search_path='' as $$ select 'post-search-v1'::text $$;

create function public.search_public_posts_v1(
  p_query text, p_sort text default 'relevance', p_days integer default 0,
  p_media text default 'all', p_limit integer default 30
) returns setof public.search_documents
language plpgsql stable security invoker set search_path='' as $$
begin
  if p_query is null or char_length(btrim(p_query))>80
    or p_sort is null or p_sort not in('relevance','latest')
    or p_days is null or p_days not in(0,1,7,30,180)
    or p_media is null or p_media not in('all','image','text') then
    raise exception 'Invalid post search options' using errcode='22023';
  end if;
  if btrim(p_query)='' then return; end if;
  return query
    select d.* from public.search_documents d
    join public.posts p on p.id=d.post_id
    join public.profiles a on a.id=p.author_id
    where d.kind='post' and d.is_public
      and p.status='published' and p.published_at is not null and p.published_at<=now()
      and a.is_public and a.status='active'
      and d.searchable_text operator(extensions.&@~) btrim(p_query)
      and (p_days=0 or p.published_at>=now()-p_days*interval '1 day')
      and (p_media='all'
        or p_media='image' and exists(select 1 from public.post_media m where m.post_id=p.id and m.media_kind='image')
        or p_media='text' and not exists(select 1 from public.post_media m where m.post_id=p.id))
    order by case when p_sort='relevance' then case
      when lower(d.title)=lower(btrim(p_query)) then 0
      when d.title ilike '%'||btrim(p_query)||'%' then 1 else 2 end else 0 end,
      p.published_at desc,p.id
    limit greatest(1,least(coalesce(p_limit,30),30));
end $$;

revoke all on function public.post_search_version() from public;
revoke all on function public.search_public_posts_v1(text,text,integer,text,integer) from public;
grant execute on function public.post_search_version() to anon,authenticated;
grant execute on function public.search_public_posts_v1(text,text,integer,text,integer) to anon,authenticated;
