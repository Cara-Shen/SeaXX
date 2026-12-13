-- LOCAL PREPARATION ONLY. Separate owner approval is required before activation.
-- Existing dm_send keeps pair locking, blocks, rate limits and exact-token retries.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('direct-message-images', 'direct-message-images', false, 5242880, array['image/jpeg','image/png','image/webp']);

create policy "active owners upload direct image candidates" on storage.objects for insert to authenticated
with check (bucket_id = 'direct-message-images'
  and name ~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$')
  and exists(select 1 from public.profiles where id = auth.uid() and status = 'active'));
create policy "direct image owners and conversation members read" on storage.objects for select to authenticated
using (bucket_id = 'direct-message-images'
  and exists(select 1 from public.profiles where id = auth.uid() and status = 'active')
  and ((storage.foldername(name))[1] = auth.uid()::text
    or exists(select 1 from public.dm_messages m where m.body = 'seaxx://dm-image/' || name and public.dm_can_read_thread(m.thread_id))));
-- No anonymous reads, public URL, client overwrite/delete or candidate cleanup.

create function public.validate_direct_image_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.body like 'seaxx://dm-image/%' then
    if new.body !~ ('^seaxx://dm-image/' || new.sender_id::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$')
      or not exists(select 1 from storage.objects o where o.bucket_id = 'direct-message-images' and 'seaxx://dm-image/' || o.name = new.body)
    then raise exception 'Invalid owned chat image' using errcode = '22023'; end if;
  end if;
  return new;
end $$;
revoke all on function public.validate_direct_image_message() from public, anon, authenticated;
create trigger validate_direct_image_message before insert on public.dm_messages for each row execute function public.validate_direct_image_message();

create function public.dm_media_enabled() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and exists(select 1 from public.profiles where id = auth.uid() and status = 'active')
    and exists(select 1 from storage.buckets where id = 'direct-message-images' and not public and file_size_limit = 5242880
      and allowed_mime_types = array['image/jpeg','image/png','image/webp']);
$$;
revoke all on function public.dm_media_enabled() from public, anon;
grant execute on function public.dm_media_enabled() to authenticated;

-- Boolean relationship context for exactly the caller/visible peer, no roster.
create function public.dm_relationship(p_peer_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_peer_id = auth.uid()
    or not exists(select 1 from public.profiles where id = auth.uid() and status = 'active')
    or not exists(select 1 from public.profiles where id = p_peer_id and status = 'active' and is_public)
  then raise exception 'Relationship unavailable' using errcode = '42501'; end if;
  return jsonb_build_object(
    'following', exists(select 1 from public.profile_follows where follower_id = auth.uid() and following_id = p_peer_id),
    'followed_by', exists(select 1 from public.profile_follows where follower_id = p_peer_id and following_id = auth.uid()));
end $$;
revoke all on function public.dm_relationship(uuid) from public, anon;
grant execute on function public.dm_relationship(uuid) to authenticated;
