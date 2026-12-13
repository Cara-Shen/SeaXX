-- Public account number != editable display name != immutable internal UUID.
-- Run in a reviewed transaction. Existing names, Auth metadata and IDs stay intact.
lock table public.profiles in share row exclusive mode;
-- The backfill is metadata allocation, not a user editing their profile. Keep
-- original updated_at and derived search rows exactly unchanged. Only these two
-- non-security triggers are paused under the write lock and restored before
-- committing; existing ownership/RLS/avatar checks remain enabled throughout.
do $$ begin
  if (select count(*) from pg_trigger where tgrelid='public.profiles'::regclass
    and tgname in('profiles_set_updated_at','profiles_sync_search') and tgenabled='O' and not tgisinternal)<>2 then
    raise exception 'Expected enabled profile timestamp/search triggers; stop and review';
  end if;
end $$;
alter table public.profiles disable trigger profiles_set_updated_at;
alter table public.profiles disable trigger profiles_sync_search;
alter table public.profiles add column account_number text;
create sequence public.profile_account_number_seq as bigint minvalue 1 maxvalue 9999999 start 1 no cycle;
revoke all on sequence public.profile_account_number_seq from public, anon, authenticated;

-- Reserve 0000001..0000008 for the exact, previously approved numbered Dev batch.
-- Other environments have none; partial/changed copies fail rather than guessing.
do $$
declare seed_count integer; seed_ok integer; row record; ordinal bigint;
begin
  select count(*), count(*) filter(where
    p.id::text='ec120000-0000-4000-8000-'||lpad(substring(p.display_name from 4),12,'0')
    and p.display_name ~ '^xx_000000[1-8]$'
    and u.raw_app_meta_data->'seaxx_seed'->>'source_sha256'='161495628f2d4014dc7b90fd56ce72eb1fc2f9137b3e3789d2153375aa516d87')
    into seed_count, seed_ok
    from public.profiles p join auth.users u on u.id=p.id
    where u.raw_app_meta_data->'seaxx_seed'->>'batch_id'='seaxx-cold-start-20261012-v1';
  if seed_count>0 and (seed_count<>8 or seed_ok<>8) then raise exception 'Numbered seed batch differs; stop and review'; end if;
  for row in select p.id from public.profiles p left join auth.users u on u.id=p.id
    order by case when u.raw_app_meta_data->'seaxx_seed'->>'batch_id'='seaxx-cold-start-20261012-v1' then 0 else 1 end,
      case when u.raw_app_meta_data->'seaxx_seed'->>'batch_id'='seaxx-cold-start-20261012-v1' then p.display_name end,
      p.created_at, p.id
  loop
    ordinal := nextval('public.profile_account_number_seq'::regclass);
    update public.profiles set account_number=lpad(ordinal::text,7,'0') where id=row.id;
  end loop;
end $$;

alter table public.profiles enable trigger profiles_set_updated_at;
alter table public.profiles enable trigger profiles_sync_search;

alter table public.profiles alter column account_number set not null;
alter table public.profiles add constraint profiles_account_number_format check(account_number ~ '^[0-9]{7}$' and account_number<>'0000000');
alter table public.profiles add constraint profiles_account_number_unique unique(account_number);
comment on column public.profiles.account_number is 'Public seven-digit account number; not a credential or FK. Server-assigned and read-only in this MVP. Internal profiles.id remains stable.';

create function public.assign_profile_account_number() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' then
    if new.account_number is distinct from old.account_number then
      raise exception 'Account number is server managed' using errcode='42501';
    end if;
    return new;
  end if;
  -- Never accept a caller-supplied number; nextval is atomic across registrations.
  new.account_number := lpad(nextval('public.profile_account_number_seq'::regclass)::text,7,'0');
  if new.display_name is null or btrim(new.display_name)='' then
    new.display_name := 'xx_'||new.account_number;
  end if;
  return new;
end $$;
revoke all on function public.assign_profile_account_number() from public, anon, authenticated;
create trigger profiles_assign_account_number before insert or update of account_number on public.profiles
for each row execute function public.assign_profile_account_number();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.profiles(id, display_name)
  values(new.id, nullif(btrim(new.raw_user_meta_data->>'display_name'),''));
  return new;
end $$;
-- CREATE OR REPLACE retains the existing restricted handle_new_user ACL.
create function public.account_numbers_enabled() returns boolean
language sql stable set search_path='' as $$ select true $$;
revoke all on function public.account_numbers_enabled() from public;
grant execute on function public.account_numbers_enabled() to anon, authenticated;
-- Existing profile SELECT/RLS also governs this non-secret column.
-- No account_number UPDATE/sequence privilege is granted to client roles.
