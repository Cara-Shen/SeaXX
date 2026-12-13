-- Activate separately in SeaXX Dev. Existing profile rows/media are untouched.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-avatars', 'profile-avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "active owners upload avatar candidates" on storage.objects for insert to authenticated
with check (
  bucket_id = 'profile-avatars'
  and name ~ ('^' || auth.uid()::text || '/[a-z0-9-]{8,80}\.(jpg|png|webp)$')
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'active')
);
create policy "owners read avatar candidates" on storage.objects for select to authenticated
using (
  bucket_id = 'profile-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.status = 'active')
);
create policy "visible current profile avatars" on storage.objects for select to anon, authenticated
using (
  bucket_id = 'profile-avatars'
  and exists (select 1 from public.profiles p where p.avatar_path = name and p.is_public and p.status = 'active')
);
-- No client UPDATE/DELETE policy: never overwrite shared URLs or erase a file
-- after an uncertain profile commit. Orphan/old-file cleanup is separate work.

create function public.validate_profile_avatar() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.avatar_path is not distinct from old.avatar_path then return new; end if;
  if new.avatar_path is null then return new; end if;
  if new.avatar_path !~ ('^' || new.id::text || '/[a-z0-9-]{8,80}\.(jpg|png|webp)$')
    or not exists (select 1 from storage.objects o where o.bucket_id = 'profile-avatars' and o.name = new.avatar_path)
  then raise exception 'Invalid or unavailable owned avatar' using errcode = '22023'; end if;
  return new;
end $$;
revoke all on function public.validate_profile_avatar() from public, anon, authenticated;
create trigger validate_profile_avatar before insert or update of avatar_path on public.profiles
for each row execute function public.validate_profile_avatar();

create function public.profile_avatars_enabled() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from storage.buckets where id = 'profile-avatars' and not public
    and file_size_limit = 5242880
    and allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']);
$$;
revoke all on function public.profile_avatars_enabled() from public, anon;
grant execute on function public.profile_avatars_enabled() to authenticated;
