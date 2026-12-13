-- Compatibility preparation only: keep the existing bucket/public URLs intact.
create function public.post_media_access_version() returns text
language sql immutable security invoker set search_path='' as $$ select 'signed-post-media-v1'::text $$;

create function public.post_media_readable(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
  select (split_part(p_path,'/',1)=auth.uid()::text and exists(select 1 from public.profiles where id=auth.uid() and status='active'))
    or exists(select 1 from public.post_media m join public.posts p on p.id=m.post_id
    join public.profiles a on a.id=p.author_id
    where (m.storage_path=p_path or m.poster_path=p_path) and (
      (p.author_id=auth.uid() and a.status='active') or
      (p.status='published' and p.published_at<=now() and a.status='active' and a.is_public)))
$$;
create policy "read currently visible post images" on storage.objects for select to anon,authenticated
using(bucket_id='post-media' and public.post_media_readable(name));
revoke all on function public.post_media_access_version(),public.post_media_readable(text) from public,anon,authenticated;
grant execute on function public.post_media_access_version(),public.post_media_readable(text) to anon,authenticated;
