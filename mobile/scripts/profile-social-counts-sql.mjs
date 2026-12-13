// Pure, reviewed SeaXX Dev activation artifact. Never connects or executes.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function buildProfileSocialCountsSql() {
  const migration = readFileSync(new URL('../supabase/migrations/202610120003_profile_social_counts.sql',import.meta.url),'utf8');
  const body=migration.match(/as \$\$([\s\S]*?)\$\$;/)?.[1];
  if(!body) throw Error('Missing reviewed profile-count function');
  const hash=createHash('md5').update(body.replace(/\s/g,'')).digest('hex');
  return `-- SeaXX Dev hvzsbfvbepvcmofinexr only. D-053 requires separate approval.
-- Only the social-count migration below; never run the account-number migration.
begin isolation level repeatable read;
set local statement_timeout='30s';
set local lock_timeout='5s';
do $social_counts_activation$
declare rel text; fingerprint text; before_rows jsonb:='{}'::jsonb; after_rows jsonb:='{}'::jsonb;
  old_functions jsonb; new_functions jsonb; old_acl jsonb; new_acl jsonb; old_policies jsonb; new_policies jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('seaxx-profile-social-counts-20261012',0));
  if to_regprocedure('public.profile_social_counts(uuid)') is not null then raise exception 'Profile statistics already activated; do not replay'; end if;
  select jsonb_agg(to_jsonb(p) order by p.oid) into old_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';
  select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into old_acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p');
  select jsonb_agg(to_jsonb(p) order by p.oid) into old_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public';
  for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public'
    union all select unnest(array['auth.users','auth.identities','auth.sessions','storage.objects']) loop
    execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
    before_rows:=before_rows||jsonb_build_object(rel,fingerprint);
  end loop;
  execute $migration$${migration}$migration$;
  select jsonb_agg(to_jsonb(p) order by p.oid) into new_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.oid<>'public.profile_social_counts(uuid)'::regprocedure;
  select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into new_acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p');
  select jsonb_agg(to_jsonb(p) order by p.oid) into new_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public';
  if new_functions is distinct from old_functions or new_acl is distinct from old_acl or new_policies is distinct from old_policies then raise exception 'Existing function/table/RLS permissions changed'; end if;
  if not exists(select 1 from pg_proc where oid='public.profile_social_counts(uuid)'::regprocedure and prosecdef
    and md5(regexp_replace(prosrc,'[[:space:]]','','g'))='${hash}'
    and proconfig @> array['search_path=""']) then raise exception 'Profile-count function differs from reviewed source'; end if;
  if not has_function_privilege('anon','public.profile_social_counts(uuid)','EXECUTE') or not has_function_privilege('authenticated','public.profile_social_counts(uuid)','EXECUTE') then raise exception 'Aggregate grant missing'; end if;
  if exists(select 1 from pg_proc p, lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where p.oid='public.profile_social_counts(uuid)'::regprocedure and a.grantee=0 and a.privilege_type='EXECUTE') then raise exception 'Unexpected PUBLIC execution'; end if;
  for rel in select key from jsonb_each(before_rows) loop
    execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
    after_rows:=after_rows||jsonb_build_object(rel,fingerprint);
  end loop;
  if after_rows is distinct from before_rows then raise exception 'Application/Auth/media data changed; rolling back'; end if;
end;
$social_counts_activation$;
notify pgrst,'reload schema';
commit;
select jsonb_build_object('checked_at',now(),'project_ref','hvzsbfvbepvcmofinexr','migration','202610120003_profile_social_counts.sql',
  'profiles',(select count(*) from public.profiles),'posts',(select count(*) from public.posts),
  'follows',(select count(*) from public.profile_follows),'likes',(select count(*) from public.post_likes)) as activation_receipt;
`;
}
if(typeof process!=='undefined'&&process.argv?.[1]===fileURLToPath(import.meta.url))process.stdout.write(buildProfileSocialCountsSql());
