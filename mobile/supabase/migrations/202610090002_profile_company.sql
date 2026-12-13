-- Local groundwork only; hosted activation requires separate approval.
-- Self-description is NOT an organization membership or verification record.
create table public.profile_company_details (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  name text not null default '' check (name = btrim(name) and char_length(name) <= 120),
  is_public boolean not null default false,
  check (name <> '' or not is_public)
);
alter table public.profile_company_details enable row level security;
revoke all on public.profile_company_details from public, anon, authenticated;
grant select on public.profile_company_details to authenticated;
create policy "owners read company details" on public.profile_company_details for select to authenticated
using (profile_id = auth.uid() and exists(select 1 from public.profiles p where p.id = auth.uid() and p.status = 'active'));

create function public.profile_company(p_profile_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('name', c.name, 'is_public', c.is_public)
    from public.profile_company_details c join public.profiles p on p.id = c.profile_id
    where c.profile_id = p_profile_id and p.status = 'active'
      and (p.id = auth.uid() or (p.is_public and c.is_public))),
    jsonb_build_object('name', '', 'is_public', false));
$$;
revoke all on function public.profile_company(uuid) from public;
grant execute on function public.profile_company(uuid) to anon, authenticated;

create function public.update_profile_with_company(p_profile jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); saved public.profiles; company text; visible boolean;
begin
  if actor is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = actor and status = 'active' for update;
  if not found then raise exception 'Active profile required' using errcode = '42501'; end if;
  company := btrim(coalesce(p_profile->>'companyName', ''));
  visible := company <> '' and coalesce((p_profile->>'companyPublic')::boolean, false);
  if jsonb_typeof(p_profile) <> 'object' or nullif(btrim(p_profile->>'displayName'), '') is null
    or char_length(btrim(p_profile->>'displayName')) > 80 or char_length(company) > 120
    or char_length(coalesce(p_profile->>'bio', '')) > 1200
    or char_length(coalesce(p_profile->>'expertiseSummary', '')) > 1200
  then raise exception 'Invalid profile' using errcode = '22023'; end if;
  -- Whitelist fields; caller-supplied identity/status/visibility/organization rights are ignored.
  update public.profiles set display_name = btrim(p_profile->>'displayName'),
    role_title = nullif(btrim(p_profile->>'roleTitle'), ''), region = nullif(btrim(p_profile->>'region'), ''),
    industry = nullif(btrim(p_profile->>'industry'), ''), bio = nullif(btrim(p_profile->>'bio'), ''),
    expertise_summary = nullif(btrim(p_profile->>'expertiseSummary'), ''),
    avatar_path = nullif(btrim(p_profile->>'avatarPath'), '')
  where id = actor returning * into saved;
  insert into public.profile_company_details(profile_id, name, is_public) values(actor, company, visible)
  on conflict(profile_id) do update set name = excluded.name, is_public = excluded.is_public;
  return jsonb_build_object('id', saved.id, 'display_name', saved.display_name, 'role_title', saved.role_title,
    'region', saved.region, 'industry', saved.industry, 'bio', saved.bio, 'expertise_summary', saved.expertise_summary,
    'avatar_path', saved.avatar_path, 'company_name', company, 'company_public', visible);
end $$;
revoke all on function public.update_profile_with_company(jsonb) from public, anon;
grant execute on function public.update_profile_with_company(jsonb) to authenticated;
