create extension if not exists pgcrypto with schema extensions;
create extension if not exists pgroonga with schema extensions;

create type public.content_type as enum ('experience', 'question', 'pitfall', 'industry_update', 'resource_recommendation', 'event');
create type public.publication_status as enum ('draft', 'published', 'hidden', 'removed', 'archived');
create type public.lifecycle_status as enum ('active', 'inactive', 'archived');
create type public.search_document_kind as enum ('post', 'organization', 'profile', 'tool', 'event');
create type public.contact_method_kind as enum ('email', 'website', 'linkedin', 'wechat', 'phone', 'other');
create type public.event_format as enum ('online', 'in_person', 'hybrid');
create type public.record_source_kind as enum ('self_managed', 'admin_entered', 'public_source');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  avatar_path text,
  bio text check (bio is null or char_length(bio) <= 1200),
  role_title text,
  region text,
  industry text,
  expertise_summary text,
  is_public boolean not null default true,
  is_resource_listed boolean not null default false,
  status public.lifecycle_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profile_contacts (
  id uuid primary key default extensions.gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind public.contact_method_kind not null,
  label text,
  value text not null,
  is_public boolean not null default false,
  consented_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  summary text check (summary is null or char_length(summary) <= 500),
  description text,
  website_url text,
  location text,
  logo_path text,
  source_kind public.record_source_kind not null default 'self_managed',
  source_url text,
  last_reviewed_at timestamptz,
  is_public boolean not null default true,
  status public.lifecycle_status not null default 'active',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_role_types (
  code text primary key check (code ~ '^[a-z0-9_]+$'),
  label_zh text not null,
  label_en text not null,
  is_active boolean not null default true
);

create table public.organization_roles (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role_code text not null references public.organization_role_types(code),
  primary key (organization_id, role_code)
);

create table public.organization_memberships (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role_label text,
  can_manage boolean not null default false,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (organization_id, profile_id)
);

create table public.organization_contacts (
  id uuid primary key default extensions.gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind public.contact_method_kind not null,
  label text,
  value text not null,
  is_public boolean not null default true,
  consented_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.resource_categories (
  code text primary key check (code ~ '^[a-z0-9_]+$'),
  label_zh text not null,
  label_en text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true
);

create table public.provider_profiles (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  service_summary text not null,
  intended_customer text not null,
  source_kind public.record_source_kind not null default 'self_managed',
  source_url text,
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.provider_service_offerings (
  id uuid primary key default extensions.gen_random_uuid(),
  organization_id uuid not null references public.provider_profiles(organization_id) on delete cascade,
  category_code text not null references public.resource_categories(code),
  name text not null,
  summary text,
  created_at timestamptz not null default now()
);

create table public.provider_service_regions (
  organization_id uuid not null references public.provider_profiles(organization_id) on delete cascade,
  region_code text not null,
  label text not null,
  primary key (organization_id, region_code)
);

create table public.provider_platforms (
  organization_id uuid not null references public.provider_profiles(organization_id) on delete cascade,
  platform_code text not null,
  label text not null,
  primary key (organization_id, platform_code)
);

create table public.provider_industries (
  organization_id uuid not null references public.provider_profiles(organization_id) on delete cascade,
  industry_code text not null,
  label text not null,
  primary key (organization_id, industry_code)
);

create table public.provider_customer_stages (
  organization_id uuid not null references public.provider_profiles(organization_id) on delete cascade,
  stage_code text not null,
  label text not null,
  primary key (organization_id, stage_code)
);

create table public.provider_languages (
  organization_id uuid not null references public.provider_profiles(organization_id) on delete cascade,
  language_code text not null,
  label text not null,
  primary key (organization_id, language_code)
);

create table public.topics (
  code text primary key check (code ~ '^[a-z0-9_]+$'),
  label_zh text not null,
  label_en text not null,
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true
);

create table public.tags (
  id uuid primary key default extensions.gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  label text not null,
  dimension text not null check (dimension in ('platform', 'region', 'industry', 'channel', 'function', 'stage')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default extensions.gen_random_uuid(),
  title text not null,
  summary text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  timezone text not null default 'America/Los_Angeles',
  format public.event_format not null,
  location_name text,
  address text,
  region text,
  online_url text,
  registration_url text,
  organizer_organization_id uuid references public.organizations(id) on delete set null,
  source_kind public.record_source_kind not null default 'public_source',
  source_url text,
  last_reviewed_at timestamptz,
  created_by uuid not null references public.profiles(id),
  status public.publication_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);

create table public.tools (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  summary text,
  website_url text,
  owning_organization_id uuid references public.organizations(id) on delete set null,
  use_cases text[] not null default '{}',
  supported_platforms text[] not null default '{}',
  pricing_note text,
  source_kind public.record_source_kind not null default 'public_source',
  source_url text,
  last_reviewed_at timestamptz,
  created_by uuid not null references public.profiles(id),
  status public.publication_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default extensions.gen_random_uuid(),
  author_id uuid not null references public.profiles(id),
  content_type public.content_type not null,
  primary_topic_code text not null references public.topics(code),
  event_id uuid references public.events(id) on delete set null,
  title text not null check (char_length(title) between 4 and 160),
  body text not null check (char_length(body) between 1 and 30000),
  outcome_summary text,
  source_url text,
  source_published_on date,
  relationship_disclosure text,
  status public.publication_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((content_type = 'event' and event_id is not null) or content_type <> 'event'),
  check ((content_type = 'industry_update' and source_url is not null and source_published_on is not null) or content_type <> 'industry_update'),
  check ((content_type = 'resource_recommendation' and relationship_disclosure is not null) or content_type <> 'resource_recommendation')
);

create table public.post_tags (
  post_id uuid not null references public.posts(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (post_id, tag_id)
);

create table public.post_organizations (
  post_id uuid not null references public.posts(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  relationship_label text,
  primary key (post_id, organization_id)
);

create table public.post_profiles (
  post_id uuid not null references public.posts(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  relationship_label text,
  primary key (post_id, profile_id)
);

create table public.post_tools (
  post_id uuid not null references public.posts(id) on delete cascade,
  tool_id uuid not null references public.tools(id) on delete cascade,
  relationship_label text,
  primary key (post_id, tool_id)
);

create table public.post_events (
  post_id uuid not null references public.posts(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  relationship_label text,
  primary key (post_id, event_id)
);

create table public.comments (
  id uuid primary key default extensions.gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 3000),
  status public.publication_status not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.saved_items (
  id uuid primary key default extensions.gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete cascade,
  saved_profile_id uuid references public.profiles(id) on delete cascade,
  tool_id uuid references public.tools(id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, organization_id, saved_profile_id, tool_id, event_id) = 1)
);

create unique index saved_posts_unique on public.saved_items(profile_id, post_id) where post_id is not null;
create unique index saved_organizations_unique on public.saved_items(profile_id, organization_id) where organization_id is not null;
create unique index saved_profiles_unique on public.saved_items(profile_id, saved_profile_id) where saved_profile_id is not null;
create unique index saved_tools_unique on public.saved_items(profile_id, tool_id) where tool_id is not null;
create unique index saved_events_unique on public.saved_items(profile_id, event_id) where event_id is not null;

create table public.reports (
  id uuid primary key default extensions.gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id),
  post_id uuid references public.posts(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete set null,
  reported_profile_id uuid references public.profiles(id) on delete set null,
  tool_id uuid references public.tools(id) on delete set null,
  event_id uuid references public.events(id) on delete set null,
  reason_code text not null,
  details text check (details is null or char_length(details) <= 2000),
  status text not null default 'submitted' check (status in ('submitted', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check (num_nonnulls(post_id, organization_id, reported_profile_id, tool_id, event_id) = 1)
);

create table public.search_documents (
  id uuid primary key default extensions.gen_random_uuid(),
  kind public.search_document_kind not null,
  post_id uuid references public.posts(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade,
  tool_id uuid references public.tools(id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  title text not null,
  summary text,
  searchable_text text not null,
  topic_codes text[] not null default '{}',
  facet_codes text[] not null default '{}',
  is_public boolean not null default true,
  published_at timestamptz,
  refreshed_at timestamptz not null default now(),
  check (num_nonnulls(post_id, organization_id, profile_id, tool_id, event_id) = 1),
  check (
    (kind = 'post' and post_id is not null) or
    (kind = 'organization' and organization_id is not null) or
    (kind = 'profile' and profile_id is not null) or
    (kind = 'tool' and tool_id is not null) or
    (kind = 'event' and event_id is not null)
  )
);

create unique index search_documents_post_unique on public.search_documents(post_id) where post_id is not null;
create unique index search_documents_organization_unique on public.search_documents(organization_id) where organization_id is not null;
create unique index search_documents_profile_unique on public.search_documents(profile_id) where profile_id is not null;
create unique index search_documents_tool_unique on public.search_documents(tool_id) where tool_id is not null;
create unique index search_documents_event_unique on public.search_documents(event_id) where event_id is not null;
create index search_documents_full_text_idx on public.search_documents using pgroonga(searchable_text);
create index posts_feed_idx on public.posts(status, published_at desc);
create index posts_topic_idx on public.posts(primary_topic_code, published_at desc);
create index comments_post_idx on public.comments(post_id, created_at);
create index organization_memberships_profile_idx on public.organization_memberships(profile_id);

create view public.resource_directory with (security_invoker = true) as
select
  'organization'::public.search_document_kind as kind,
  o.id as source_id,
  o.name as title,
  coalesce(pp.service_summary, o.summary) as summary,
  o.location,
  coalesce((select array_agg(distinct so.category_code order by so.category_code) from public.provider_service_offerings so where so.organization_id = o.id), '{}') as category_codes,
  coalesce((select array_agg(distinct r.region_code order by r.region_code) from public.provider_service_regions r where r.organization_id = o.id), '{}') as region_codes,
  o.updated_at
from public.organizations o
join public.provider_profiles pp on pp.organization_id = o.id
where o.is_public and o.status = 'active'
union all
select 'profile'::public.search_document_kind, p.id, p.display_name, coalesce(p.expertise_summary, p.bio), p.region,
  array['expert']::text[], array_remove(array[p.region], null), p.updated_at
from public.profiles p
where p.is_public and p.is_resource_listed and p.status = 'active'
union all
select 'tool'::public.search_document_kind, t.id, t.name, t.summary, 'online',
  array['software_tools']::text[], '{}'::text[], t.updated_at
from public.tools t where t.status = 'published'
union all
select 'event'::public.search_document_kind, e.id, e.title, e.summary, coalesce(e.location_name, e.region, 'online'),
  array['events_communities']::text[], array_remove(array[e.region], null), e.updated_at
from public.events e where e.status = 'published';

create or replace function public.set_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger profiles_set_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger organizations_set_updated_at before update on public.organizations for each row execute function public.set_updated_at();
create trigger provider_profiles_set_updated_at before update on public.provider_profiles for each row execute function public.set_updated_at();
create trigger events_set_updated_at before update on public.events for each row execute function public.set_updated_at();
create trigger tools_set_updated_at before update on public.tools for each row execute function public.set_updated_at();
create trigger posts_set_updated_at before update on public.posts for each row execute function public.set_updated_at();
create trigger comments_set_updated_at before update on public.comments for each row execute function public.set_updated_at();

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), '新用户'));
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.is_organization_manager(target_organization_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_memberships m
    where m.organization_id = target_organization_id and m.profile_id = auth.uid() and m.can_manage
  );
$$;

create or replace function public.search_public_documents(
  search_query text,
  requested_kinds public.search_document_kind[] default null,
  result_limit integer default 30
) returns setof public.search_documents
language sql stable security invoker set search_path = '' as $$
  select d.*
  from public.search_documents d
  where d.is_public
    and (requested_kinds is null or d.kind = any(requested_kinds))
    and (
      btrim(search_query) = ''
      or d.searchable_text operator(extensions.&@~) btrim(search_query)
    )
  order by
    case
      when lower(d.title) = lower(btrim(search_query)) then 0
      when d.title ilike '%' || btrim(search_query) || '%' then 1
      else 2
    end,
    d.published_at desc nulls last,
    d.refreshed_at desc
  limit least(greatest(result_limit, 1), 50);
$$;

alter table public.profiles enable row level security;
alter table public.profile_contacts enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_role_types enable row level security;
alter table public.organization_roles enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.organization_contacts enable row level security;
alter table public.resource_categories enable row level security;
alter table public.provider_profiles enable row level security;
alter table public.provider_service_offerings enable row level security;
alter table public.provider_service_regions enable row level security;
alter table public.provider_platforms enable row level security;
alter table public.provider_industries enable row level security;
alter table public.provider_customer_stages enable row level security;
alter table public.provider_languages enable row level security;
alter table public.topics enable row level security;
alter table public.tags enable row level security;
alter table public.events enable row level security;
alter table public.tools enable row level security;
alter table public.posts enable row level security;
alter table public.post_tags enable row level security;
alter table public.post_organizations enable row level security;
alter table public.post_profiles enable row level security;
alter table public.post_tools enable row level security;
alter table public.post_events enable row level security;
alter table public.comments enable row level security;
alter table public.saved_items enable row level security;
alter table public.reports enable row level security;
alter table public.search_documents enable row level security;

create policy "visible profiles" on public.profiles for select using (is_public or auth.uid() = id);
create policy "users update own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "visible profile contacts" on public.profile_contacts for select using (is_public or auth.uid() = profile_id);
create policy "users manage own contacts" on public.profile_contacts for all to authenticated using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

create policy "visible organizations" on public.organizations for select
using (is_public or auth.uid() = created_by or public.is_organization_manager(id));
create policy "users create organizations" on public.organizations for insert to authenticated with check (auth.uid() = created_by);
create policy "managers update organizations" on public.organizations for update to authenticated
using (public.is_organization_manager(id)) with check (public.is_organization_manager(id));

create policy "active organization role types" on public.organization_role_types for select using (is_active);
create policy "visible organization roles" on public.organization_roles for select
using (exists (select 1 from public.organizations o where o.id = organization_id));
create policy "managers maintain organization roles" on public.organization_roles for all to authenticated
using (public.is_organization_manager(organization_id)) with check (public.is_organization_manager(organization_id));

create policy "visible memberships" on public.organization_memberships for select
using (auth.uid() = profile_id or public.is_organization_manager(organization_id) or (is_public and exists (select 1 from public.organizations o where o.id = organization_id and o.is_public)));
create policy "creators add first manager" on public.organization_memberships for insert to authenticated
with check (auth.uid() = profile_id and can_manage and exists (select 1 from public.organizations o where o.id = organization_id and o.created_by = auth.uid()));
create policy "managers maintain memberships" on public.organization_memberships for all to authenticated
using (public.is_organization_manager(organization_id)) with check (public.is_organization_manager(organization_id));

create policy "visible organization contacts" on public.organization_contacts for select
using ((is_public and exists (select 1 from public.organizations o where o.id = organization_id)) or public.is_organization_manager(organization_id));
create policy "managers maintain organization contacts" on public.organization_contacts for all to authenticated
using (public.is_organization_manager(organization_id)) with check (public.is_organization_manager(organization_id));

create policy "active resource categories" on public.resource_categories for select using (is_active);
create policy "visible provider profiles" on public.provider_profiles for select using (exists (select 1 from public.organizations o where o.id = organization_id));
create policy "managers maintain provider profiles" on public.provider_profiles for all to authenticated
using (public.is_organization_manager(organization_id)) with check (public.is_organization_manager(organization_id));

create policy "visible service offerings" on public.provider_service_offerings for select using (exists (select 1 from public.organizations o where o.id = organization_id));
create policy "managers maintain service offerings" on public.provider_service_offerings for all to authenticated using (public.is_organization_manager(organization_id)) with check (public.is_organization_manager(organization_id));
create policy "visible service regions" on public.provider_service_regions for select using (exists (select 1 from public.organizations o where o.id = organization_id));
create policy "managers maintain service regions" on public.provider_service_regions for all to authenticated using (public.is_organization_manager(organization_id)) with check (public.is_organization_manager(organization_id));
create policy "visible provider platforms" on public.provider_platforms for select using (exists (select 1 from public.organizations o where o.id = organization_id));
create policy "managers maintain provider platforms" on public.provider_platforms for all to authenticated using (public.is_organization_manager(organization_id)) with check (public.is_organization_manager(organization_id));
create policy "visible provider industries" on public.provider_industries for select using (exists (select 1 from public.organizations o where o.id = organization_id));
create policy "managers maintain provider industries" on public.provider_industries for all to authenticated using (public.is_organization_manager(organization_id)) with check (public.is_organization_manager(organization_id));
create policy "visible provider customer stages" on public.provider_customer_stages for select using (exists (select 1 from public.organizations o where o.id = organization_id));
create policy "managers maintain provider customer stages" on public.provider_customer_stages for all to authenticated using (public.is_organization_manager(organization_id)) with check (public.is_organization_manager(organization_id));
create policy "visible provider languages" on public.provider_languages for select using (exists (select 1 from public.organizations o where o.id = organization_id));
create policy "managers maintain provider languages" on public.provider_languages for all to authenticated using (public.is_organization_manager(organization_id)) with check (public.is_organization_manager(organization_id));

create policy "active topics" on public.topics for select using (is_active);
create policy "active tags" on public.tags for select using (is_active);
create policy "visible events" on public.events for select using (status = 'published' or auth.uid() = created_by);
create policy "users create events" on public.events for insert to authenticated with check (auth.uid() = created_by);
create policy "creators update events" on public.events for update to authenticated using (auth.uid() = created_by) with check (auth.uid() = created_by);
create policy "visible tools" on public.tools for select using (status = 'published' or auth.uid() = created_by);
create policy "users create tools" on public.tools for insert to authenticated with check (auth.uid() = created_by);
create policy "creators update tools" on public.tools for update to authenticated using (auth.uid() = created_by) with check (auth.uid() = created_by);

create policy "visible posts" on public.posts for select using (status = 'published' or auth.uid() = author_id);
create policy "users create posts" on public.posts for insert to authenticated with check (auth.uid() = author_id);
create policy "authors update posts" on public.posts for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);
create policy "authors delete drafts" on public.posts for delete to authenticated using (auth.uid() = author_id and status = 'draft');

create policy "visible post tags" on public.post_tags for select using (exists (select 1 from public.posts p where p.id = post_id));
create policy "authors maintain post tags" on public.post_tags for all to authenticated using (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())) with check (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));
create policy "visible post organizations" on public.post_organizations for select using (exists (select 1 from public.posts p where p.id = post_id));
create policy "authors maintain post organizations" on public.post_organizations for all to authenticated using (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())) with check (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));
create policy "visible post profiles" on public.post_profiles for select using (exists (select 1 from public.posts p where p.id = post_id));
create policy "authors maintain post profiles" on public.post_profiles for all to authenticated using (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())) with check (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));
create policy "visible post tools" on public.post_tools for select using (exists (select 1 from public.posts p where p.id = post_id));
create policy "authors maintain post tools" on public.post_tools for all to authenticated using (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())) with check (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));
create policy "visible post events" on public.post_events for select using (exists (select 1 from public.posts p where p.id = post_id));
create policy "authors maintain post events" on public.post_events for all to authenticated using (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())) with check (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));

create policy "visible comments" on public.comments for select using (status = 'published' and exists (select 1 from public.posts p where p.id = post_id and p.status = 'published'));
create policy "users create comments" on public.comments for insert to authenticated with check (auth.uid() = author_id and exists (select 1 from public.posts p where p.id = post_id and p.status = 'published'));
create policy "authors update comments" on public.comments for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);
create policy "users read own saves" on public.saved_items for select to authenticated using (auth.uid() = profile_id);
create policy "users create own saves" on public.saved_items for insert to authenticated with check (auth.uid() = profile_id);
create policy "users remove own saves" on public.saved_items for delete to authenticated using (auth.uid() = profile_id);
create policy "users submit reports" on public.reports for insert to authenticated with check (auth.uid() = reporter_id);
create policy "users read own reports" on public.reports for select to authenticated using (auth.uid() = reporter_id);
create policy "public search documents" on public.search_documents for select using (is_public);

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
grant execute on function public.is_organization_manager(uuid) to authenticated;
grant execute on function public.search_public_documents(text, public.search_document_kind[], integer) to anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on public.organization_role_types, public.resource_categories, public.topics, public.tags to anon, authenticated;
grant select on public.profiles, public.profile_contacts, public.organizations, public.organization_roles, public.organization_memberships, public.organization_contacts to anon, authenticated;
grant select on public.provider_profiles, public.provider_service_offerings, public.provider_service_regions, public.provider_platforms, public.provider_industries, public.provider_customer_stages, public.provider_languages to anon, authenticated;
grant select on public.events, public.tools, public.posts, public.post_tags, public.post_organizations, public.post_profiles, public.post_tools, public.post_events, public.comments to anon, authenticated;
grant select on public.search_documents, public.resource_directory to anon, authenticated;
grant update (display_name, avatar_path, bio, role_title, region, industry, expertise_summary, is_public, is_resource_listed) on public.profiles to authenticated;
grant select, insert, update, delete on public.profile_contacts to authenticated;
grant insert on public.organizations to authenticated;
grant update (name, slug, summary, description, website_url, location, logo_path, source_kind, source_url, last_reviewed_at, is_public, status) on public.organizations to authenticated;
grant select, insert, update, delete on public.organization_roles, public.organization_memberships, public.organization_contacts to authenticated;
grant select, insert, update, delete on public.provider_profiles, public.provider_service_offerings, public.provider_service_regions, public.provider_platforms, public.provider_industries, public.provider_customer_stages, public.provider_languages to authenticated;
grant select, insert, update on public.events, public.tools to authenticated;
grant select, insert, update, delete on public.posts, public.post_tags, public.post_organizations, public.post_profiles, public.post_tools, public.post_events to authenticated;
grant select, insert, update on public.comments to authenticated;
grant select, insert, delete on public.saved_items to authenticated;
grant select, insert on public.reports to authenticated;
