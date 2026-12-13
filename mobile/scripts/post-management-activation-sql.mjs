import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export function buildPostManagementSql(part) {
  if (!['media', 'controls'].includes(part)) throw Error('Choose media or controls');
  const controls = part === 'controls', file = controls ? '202611160005_owned_posts.sql' : '202611160004_post_media_access.sql';
  const sql = readFileSync(new URL('../supabase/migrations/' + file, import.meta.url), 'utf8'), hash = createHash('sha256').update(sql).digest('hex');
  const names = [...sql.matchAll(/create function public\.(\w+)\(/g)].map(match => match[1]);
  return `-- SeaXX Dev only; exact separate approval required. ${file} SHA256 ${hash}
begin isolation level repeatable read;
set local statement_timeout='30s';set local lock_timeout='5s';
do $post_management_activation$
declare rel text;digest text;before_rows jsonb:='{}';after_rows jsonb:='{}';old_functions jsonb;old_acl jsonb;old_policies jsonb;old_triggers jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('seaxx-${part}-posts-v1',0));
  if to_regprocedure('public.${controls ? 'owned_posts_version' : 'post_media_access_version'}()') is not null ${controls ? "or to_regclass('public.post_owner_controls') is not null" : ''} then raise exception 'Post ${part} already exists; do not replay';end if;
  if not exists(select 1 from storage.buckets where id='post-media' and public) then raise exception 'Expected unchanged public media bucket';end if;
  select jsonb_agg(to_jsonb(p) order by p.oid) into old_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','storage');
  select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into old_acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage') and c.relkind in('r','p','S');
  select jsonb_agg(to_jsonb(p) order by p.oid) into old_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
  select jsonb_agg(to_jsonb(t) order by t.oid) into old_triggers from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
  for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public' union all select name from unnest(array['auth.users','auth.identities','auth.sessions','storage.objects','storage.buckets']) name where to_regclass(name) is not null loop
    ${controls ? "if rel='storage.buckets' then select md5(coalesce(string_agg((case when id='post-media' then to_jsonb(b)-'public'-'updated_at' else to_jsonb(b) end)::text,'|' order by id),'')) into digest from storage.buckets b;else" : ''}
    execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into digest;
    ${controls ? 'end if;' : ''}before_rows:=before_rows||jsonb_build_object(rel,digest);
  end loop;
  execute $migration$${sql}$migration$;
  if old_functions is distinct from(select jsonb_agg(to_jsonb(p) order by p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','storage') and p.oid in(select(value->>'oid')::oid from jsonb_array_elements(old_functions)))
    or old_acl is distinct from(select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) from pg_class c where c.oid in(select(value->>'oid')::oid from jsonb_array_elements(old_acl)))
    or old_policies is distinct from(select jsonb_agg(to_jsonb(p) order by p.oid) from pg_policy p where p.oid in(select(value->>'oid')::oid from jsonb_array_elements(old_policies)))
    or old_triggers is distinct from(select jsonb_agg(to_jsonb(t) order by t.oid) from pg_trigger t where t.oid in(select(value->>'oid')::oid from jsonb_array_elements(old_triggers))) then raise exception 'Existing security/functions changed';end if;
  for rel in select key from jsonb_each(before_rows) loop
    ${controls ? "if rel='storage.buckets' then select md5(coalesce(string_agg((case when id='post-media' then to_jsonb(b)-'public'-'updated_at' else to_jsonb(b) end)::text,'|' order by id),'')) into digest from storage.buckets b;else" : ''}
    execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into digest;
    ${controls ? 'end if;' : ''}after_rows:=after_rows||jsonb_build_object(rel,digest);
  end loop;
  if before_rows is distinct from after_rows then raise exception 'Existing content/data changed';end if;
  if not exists(select 1 from storage.buckets where id='post-media' and public=${controls ? 'false' : 'true'}) then raise exception 'Unexpected media access';end if;
  ${controls ? "if exists(select 1 from public.post_owner_controls) or has_table_privilege('authenticated','public.post_owner_controls','select') or has_table_privilege('authenticated','public.post_owner_controls','insert') then raise exception 'Unexpected owner data/grants';end if;" : ''}
end $post_management_activation$;
notify pgrst,'reload schema';commit;
select jsonb_build_object('migration','${file}','sha256','${hash}','checked_at',now(),'new_functions',array[${names.map(name => `'${name}'`).join(',')}]);
`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(buildPostManagementSql(process.argv[2]));
