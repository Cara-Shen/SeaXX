// Emits a reviewed SQL artifact; never connects to a service or executes SQL.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const approvedBatch = 'seaxx-cold-start-20261012-v1';
export const approvedProject = 'hvzsbfvbepvcmofinexr';
export const approvedPackSha256 = '161495628f2d4014dc7b90fd56ce72eb1fc2f9137b3e3789d2153375aa516d87';
export const originalFingerprints = {
  profiles: '82e5e8aa4b330d3414966f232b21ff99',
  posts: '44f37f13e6c15c456c070d5d37fcac87',
  comments: 'f5feee75047c3eb8b7e1f04fac622ec9',
  events: '30ff608516e6b6e845f6bcfc3fc34bc0',
};

export function buildColdStartSql(pack) {
  const serialized = JSON.stringify(pack);
  const digest = createHash('sha256').update(serialized).digest('hex');
  if (pack.batch_id !== approvedBatch || digest !== approvedPackSha256 || pack.personas.length !== 8 || pack.demo_posts.length !== 24) {
    throw new Error('Content differs from the specifically approved batch; do not import.');
  }
  if (serialized.includes('$seaxx_payload$')) throw new Error('Unsafe SQL payload delimiter.');
  const profileIds = pack.personas.map(person => `'${person.id}'::uuid`).join(',');
  const postIds = pack.demo_posts.map(post => `'${post.id}'::uuid`).join(',');
  const preserved = `jsonb_build_object(
    'profiles',(select md5(coalesce(string_agg(to_jsonb(r)::text,'|' order by id),'')) from public.profiles r where id <> all(person_ids)),
    'posts',(select md5(coalesce(string_agg(to_jsonb(r)::text,'|' order by id),'')) from public.posts r where id <> all(post_ids)),
    'comments',(select md5(coalesce(string_agg(to_jsonb(r)::text,'|' order by id),'')) from public.comments r),
    'events',(select md5(coalesce(string_agg(to_jsonb(r)::text,'|' order by id),'')) from public.events r))`;
  const interactionCounts = `jsonb_build_object(
    'saves',(select count(*) from public.saved_items),'likes',(select count(*) from public.post_likes),
    'follows',(select count(*) from public.profile_follows),'hides',(select count(*) from public.post_hides),
    'dm_threads',(select count(*) from public.dm_threads),'dm_members',(select count(*) from public.dm_members),
    'dm_messages',(select count(*) from public.dm_messages),'dm_blocks',(select count(*) from public.dm_blocks),
    'dm_reports',(select count(*) from public.dm_reports),'groups',(select count(*) from public.event_groups),
    'group_members',(select count(*) from public.event_group_members),'group_messages',(select count(*) from public.event_group_messages),
    'group_reports',(select count(*) from public.event_group_reports),'reports',(select count(*) from public.reports),
    'company_rows',(select count(*) from public.profile_company_details),'storage',(select count(*) from storage.objects))`;
  return `-- Approved one-off DEV import ONLY: SeaXX Dev ${approvedProject}
-- Verify that exact project in the dashboard before Run. SQL cannot identify the host.
-- Source SHA256: ${digest}
-- Exactly 8 non-login demo principals and 24 visibly fictional posts; NO launch drafts.
-- No schema/grant changes, credentials, media, events or synthetic interactions.
-- Any collision or preservation failure rolls back; never overwrite or blindly replay.
begin isolation level repeatable read;
set local statement_timeout = '30s';
set local lock_timeout = '5s';
do $seaxx_import$
declare
  payload constant jsonb := $seaxx_payload$${serialized}$seaxx_payload$::jsonb;
  person_ids constant uuid[] := array[${profileIds}];
  post_ids constant uuid[] := array[${postIds}];
  before_data jsonb;
  before_interactions jsonb;
  before_auth_count bigint;
  person jsonb;
  post jsonb;
  ordinal bigint;
  demo_email text;
  affected integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('${approvedBatch}',0));
  if exists(select 1 from auth.users where id = any(person_ids))
     or exists(select 1 from public.profiles where id = any(person_ids))
     or exists(select 1 from public.posts where id = any(post_ids))
     or exists(select 1 from auth.users where email in(
       select 'seed-20261012-'||lpad(i::text,2,'0')||'@seaxx.invalid' from generate_series(1,8)i)) then
    raise exception 'Batch target collision or prior import: STOP and verify read-only; no overwrite';
  end if;
  select ${preserved} into before_data;
  if before_data <> '${JSON.stringify(originalFingerprints)}'::jsonb then
    raise exception 'Preflight baseline changed: STOP and recheck before importing';
  end if;
  select ${interactionCounts} into before_interactions;
  select count(*) into before_auth_count from auth.users;
  if exists(select 1 from jsonb_array_elements(payload->'demo_posts') item
    where not exists(select 1 from public.topics where code=item->>'primary_topic_code' and is_active)) then
    raise exception 'Missing or inactive topic';
  end if;
  for person, ordinal in select value, ordinality from jsonb_array_elements(payload->'personas') with ordinality loop
    demo_email := 'seed-20261012-'||lpad(ordinal::text,2,'0')||'@seaxx.invalid';
    insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,
      banned_until,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
    values('00000000-0000-0000-0000-000000000000',(person->>'id')::uuid,'authenticated','authenticated',
      demo_email,null,null,'2099-12-31 00:00:00+00',
      jsonb_build_object('provider','email','providers',jsonb_build_array('email'),
        'seaxx_seed',jsonb_build_object('batch_id','${approvedBatch}','source_sha256','${digest}',
          'seed_only',true,'imported_at',transaction_timestamp(),'post_ids',
          (select coalesce(jsonb_agg(item->>'id'),'[]'::jsonb) from jsonb_array_elements(payload->'demo_posts') item where item->>'author_id'=person->>'id'))),
      jsonb_build_object('display_name',person->>'display_name','demo',true),transaction_timestamp(),transaction_timestamp());
    -- The observed Auth trigger inserts the new profile. Update only that new row.
    update public.profiles set display_name=person->>'display_name',bio=person->>'bio',
      role_title=person->>'role_title',region=person->>'region',is_public=true,is_resource_listed=false
    where id=(person->>'id')::uuid;
    get diagnostics affected = row_count;
    if affected <> 1 then raise exception 'New profile trigger did not confirm one row'; end if;
  end loop;
  for post in select value from jsonb_array_elements(payload->'demo_posts') loop
    insert into public.posts(id,author_id,content_type,primary_topic_code,title,body,
      relationship_disclosure,source_url,cover_style,status,published_at)
    values((post->>'id')::uuid,(post->>'author_id')::uuid,(post->>'content_type')::public.content_type,
      post->>'primary_topic_code',post->>'title',post->>'body',post->>'relationship_disclosure',
      post->>'source_url',post->>'cover_style','published',transaction_timestamp());
    -- Transaction-local subject only: reuse the existing tag normalizer/owner guard.
    -- This issues no session, JWT, identity or password and changes no real account.
    perform set_config('request.jwt.claim.sub',post->>'author_id',true);
    perform public.set_owned_post_tags((post->>'id')::uuid,'{}'::uuid[],
      array(select jsonb_array_elements_text(post->'tags')));
  end loop;
  if (select count(*) from auth.users where id=any(person_ids)) <> 8
     or (select count(*) from public.profiles where id=any(person_ids)) <> 8
     or (select count(*) from public.posts where id=any(post_ids) and status='published') <> 24
     or (select count(*) from auth.users) <> before_auth_count + 8 then
    raise exception 'Batch count mismatch';
  end if;
  if exists(select 1 from auth.identities where user_id=any(person_ids))
     or exists(select 1 from auth.sessions where user_id=any(person_ids))
     or exists(select 1 from auth.users where id=any(person_ids) and
       (coalesce(encrypted_password,'')<>'' or email_confirmed_at is not null or banned_until <= now())) then
    raise exception 'Demo principal has unexpected login capability';
  end if;
  if (select ${preserved}) <> before_data or (select ${interactionCounts}) <> before_interactions then
    raise exception 'Existing content or interaction preservation failed';
  end if;
end;
$seaxx_import$;
commit;
-- A read receipt after COMMIT; if the response is lost, verify IDs before any retry.
select jsonb_build_object('batch_id','${approvedBatch}','source_sha256','${digest}',
  'profiles',(select count(*) from public.profiles where id in(${profileIds})),
  'published_posts',(select count(*) from public.posts where id in(${postIds}) and status='published'),
  'all_profiles',(select count(*) from public.profiles),'all_posts',(select count(*) from public.posts)) as import_receipt;
`;
}

if (typeof process !== 'undefined' && process.argv?.[1] === fileURLToPath(import.meta.url)) {
  const pack = JSON.parse(readFileSync(new URL('../content/cold-start-20261012.json', import.meta.url),'utf8'));
  process.stdout.write(buildColdStartSql(pack));
}
