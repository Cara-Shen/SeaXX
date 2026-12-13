// Pure reviewed artifact builder: no connection, execution, env or secrets.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
export function buildDiscoveryMetricsSql() {
  const migration = readFileSync(new URL('../supabase/migrations/202611100002_discovery_metrics.sql', import.meta.url), 'utf8');
  const sha256 = createHash('sha256').update(migration).digest('hex');
  return `-- SeaXX Dev hvzsbfvbepvcmofinexr only; exact separate approval required.
-- Source SHA256 ${sha256}. No test views, content changes or exclusions inserted.
begin isolation level repeatable read;
set local statement_timeout='30s';
set local lock_timeout='5s';
do $discovery_activation$
declare rel text; digest text; before_rows jsonb:='{}'; after_rows jsonb:='{}';
  old_functions jsonb; old_acl jsonb; old_policies jsonb; new_functions jsonb; new_acl jsonb; new_policies jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('seaxx-discovery-20261110',0));
  if to_regclass('public.post_view_windows') is not null or to_regclass('public.post_view_totals') is not null or to_regclass('public.discovery_exclusions') is not null or to_regprocedure('public.discovery_popular_topics()') is not null then
    raise exception 'Discovery already exists; do not replay';
  end if;
  select jsonb_agg(to_jsonb(p) order by p.oid) into old_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';
  select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into old_acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p','S');
  select jsonb_agg(to_jsonb(p) order by p.oid) into old_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public';
  for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public'
    union all select name from unnest(array['auth.users','auth.identities','auth.sessions','storage.objects']) name where to_regclass(name) is not null loop
    execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into digest;
    before_rows:=before_rows||jsonb_build_object(rel,digest);
  end loop;
  execute $migration$${migration}$migration$;
  select jsonb_agg(to_jsonb(p) order by p.oid) into new_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname not in('discovery_eligible_post','discovery_popular_topics','discovery_topic_metrics','discovery_post_views','discovery_begin_view','discovery_confirm_view');
  select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into new_acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p','S') and c.relname not in('post_view_windows','post_view_totals','discovery_exclusions','discovery_exclusions_id_seq');
  select jsonb_agg(to_jsonb(p) order by p.oid) into new_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public';
  if new_functions is distinct from old_functions or new_acl is distinct from old_acl or new_policies is distinct from old_policies then raise exception 'Existing functions, grants or RLS changed'; end if;
  for rel in select key from jsonb_each(before_rows) loop
    execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into digest;
    after_rows:=after_rows||jsonb_build_object(rel,digest);
  end loop;
  if after_rows is distinct from before_rows then raise exception 'Existing content/Auth/Storage changed'; end if;
  if exists(select 1 from public.post_view_windows) or exists(select 1 from public.post_view_totals) or exists(select 1 from public.discovery_exclusions) then raise exception 'New data unexpectedly populated'; end if;
  if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'discovery_%' and (not p.prosecdef or not coalesce(p.proconfig @> array['search_path=""'],false))) then raise exception 'Unrestricted discovery function'; end if;
end $discovery_activation$;
notify pgrst,'reload schema';
commit;
select jsonb_build_object('migration','202611100002_discovery_metrics.sql','sha256','${sha256}','checked_at',now(),'view_rows',(select count(*) from public.post_view_windows),'totals',(select count(*) from public.post_view_totals),'exclusions',(select count(*) from public.discovery_exclusions));
`;
}
if (typeof process !== 'undefined' && process.argv?.[1] === fileURLToPath(import.meta.url)) process.stdout.write(buildDiscoveryMetricsSql());
