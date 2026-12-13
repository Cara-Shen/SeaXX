-- Separate explicit Dev activation required. No existing profile/Auth/Storage
-- row, timestamp, grant, RLS policy or owned-photo rule is rewritten.
create or replace function public.validate_profile_avatar() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.avatar_path is not distinct from old.avatar_path then return new; end if;
  if new.avatar_path is null then return new; end if;
  if new.avatar_path = any(array['preset/whale-v1','preset/ray-v1','preset/jelly-v1','preset/shell-v1','preset/turtle-v1','preset/nautilus-v1']) then return new; end if;
  if new.avatar_path !~ ('^' || new.id::text || '/[a-z0-9-]{8,80}\.(jpg|png|webp)$')
    or not exists (select 1 from storage.objects o where o.bucket_id = 'profile-avatars' and o.name = new.avatar_path)
  then raise exception 'Invalid or unavailable owned avatar' using errcode = '22023'; end if;
  return new;
end $$;
-- CREATE OR REPLACE preserves the existing non-client function ACL.

create function public.assign_profile_avatar_preset() returns trigger
language plpgsql security definer set search_path = '' as $$
declare choice text; metadata jsonb; choices text[] := array['whale-v1','ray-v1','jelly-v1','shell-v1','turtle-v1','nautilus-v1'];
begin
  if new.avatar_path is not null then return new; end if;
  select u.raw_user_meta_data into metadata from auth.users u where u.id = new.id;
  choice := metadata->>'avatar_preset';
  if choice is null or not (choice = any(choices)) then
    -- Older installed clients do not understand preset markers. Preserve their
    -- original null-avatar signup behavior instead of silently breaking edits.
    if metadata->'avatar_setup_requested' is distinct from 'true'::jsonb then return new; end if;
    choice := choices[1 + floor(random() * cardinality(choices))::integer];
  end if;
  new.avatar_path := 'preset/' || choice;
  return new;
end $$;
revoke all on function public.assign_profile_avatar_preset() from public, anon, authenticated;
create trigger profiles_assign_avatar_preset before insert on public.profiles
for each row execute function public.assign_profile_avatar_preset();

create function public.profile_avatar_presets_enabled() returns boolean
language sql stable security invoker set search_path = '' as $$ select true $$;
revoke all on function public.profile_avatar_presets_enabled() from public;
grant execute on function public.profile_avatar_presets_enabled() to anon, authenticated;
