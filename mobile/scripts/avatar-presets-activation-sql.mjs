// Emits a fresh-only reviewed transaction, never connects or executes.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const bodyHash = body => createHash('md5').update(body.replace(/\s/g,'')).digest('hex');
export function buildAvatarPresetsSql() {
 const original=readFileSync(new URL('../supabase/migrations/202610090001_profile_avatars.sql',import.meta.url),'utf8');
 const migration=readFileSync(new URL('../supabase/migrations/202611100001_avatar_presets.sql',import.meta.url),'utf8');
 const body = text => text.match(/function public\.validate_profile_avatar\(\)[\s\S]*?as \$\$([\s\S]*?)\$\$;/i)?.[1];
 if(!body(original)||!body(migration))throw Error('Expected original/reviewed avatar validation bodies');
 return `-- SeaXX Dev hvzsbfvbepvcmofinexr. Separate exact approval required.
begin isolation level repeatable read;
set local statement_timeout='30s'; set local lock_timeout='5s';
do $avatar_presets_activation$
declare rel text; fingerprint text; before_rows jsonb:='{}'; after_rows jsonb:='{}';
 old_functions jsonb; new_functions jsonb; old_acl jsonb; new_acl jsonb;
 old_policies jsonb; new_policies jsonb; old_triggers jsonb; new_triggers jsonb;
 validation_attributes jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('seaxx-avatar-presets-20261110',0));
 lock table public.profiles in share row exclusive mode;
 if to_regprocedure('public.profile_avatar_presets_enabled()') is not null or to_regprocedure('public.assign_profile_avatar_preset()') is not null then raise exception 'Presets already activated; do not replay'; end if;
 if not exists(select 1 from pg_proc where oid='public.validate_profile_avatar()'::regprocedure and not prosecdef and proconfig @> array['search_path=""'] and md5(regexp_replace(prosrc,'[[:space:]]','','g'))='${bodyHash(body(original))}') then raise exception 'Original avatar validator differs; stop and review'; end if;
 select to_jsonb(p)-'prosrc' into validation_attributes from pg_proc p where oid='public.validate_profile_avatar()'::regprocedure;
 select jsonb_agg(to_jsonb(p) order by p.oid) into old_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.oid<>'public.validate_profile_avatar()'::regprocedure;
 select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity,'force',c.relforcerowsecurity) order by c.oid) into old_acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','auth','storage') and c.relkind in('r','p','S');
 select jsonb_agg(to_jsonb(p) order by p.oid) into old_policies from pg_policy p;
 select jsonb_agg(to_jsonb(t) order by t.oid) into old_triggers from pg_trigger t where not t.tgisinternal;
 for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public'
 union all select unnest(array['auth.users','auth.identities','auth.sessions','storage.objects','storage.buckets']) loop
  execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
  before_rows:=before_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 execute $migration$${migration}$migration$;
 select jsonb_agg(to_jsonb(p) order by p.oid) into new_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.oid not in('public.validate_profile_avatar()'::regprocedure,'public.assign_profile_avatar_preset()'::regprocedure,'public.profile_avatar_presets_enabled()'::regprocedure);
 select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity,'force',c.relforcerowsecurity) order by c.oid) into new_acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','auth','storage') and c.relkind in('r','p','S');
 select jsonb_agg(to_jsonb(p) order by p.oid) into new_policies from pg_policy p;
 select jsonb_agg(to_jsonb(t) order by t.oid) into new_triggers from pg_trigger t where not t.tgisinternal and not(t.tgrelid='public.profiles'::regclass and t.tgname='profiles_assign_avatar_preset');
 if new_functions is distinct from old_functions or new_acl is distinct from old_acl or new_policies is distinct from old_policies or new_triggers is distinct from old_triggers then raise exception 'Existing function/grant/RLS/trigger changed'; end if;
 if not exists(select 1 from pg_proc p where p.oid='public.validate_profile_avatar()'::regprocedure and to_jsonb(p)-'prosrc'=validation_attributes and md5(regexp_replace(p.prosrc,'[[:space:]]','','g'))='${bodyHash(body(migration))}') then raise exception 'Validator differs beyond reviewed body'; end if;
 if has_function_privilege('anon','public.assign_profile_avatar_preset()','EXECUTE') or has_function_privilege('authenticated','public.assign_profile_avatar_preset()','EXECUTE') or has_function_privilege('anon','public.validate_profile_avatar()','EXECUTE') or has_function_privilege('authenticated','public.validate_profile_avatar()','EXECUTE') then raise exception 'Private trigger helper exposed'; end if;
 if not has_function_privilege('anon','public.profile_avatar_presets_enabled()','EXECUTE') or not has_function_privilege('authenticated','public.profile_avatar_presets_enabled()','EXECUTE') then raise exception 'Capability grant missing'; end if;
 if exists(select 1 from pg_proc p, lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where p.oid in('public.assign_profile_avatar_preset()'::regprocedure,'public.profile_avatar_presets_enabled()'::regprocedure) and a.grantee=0 and a.privilege_type='EXECUTE') then raise exception 'Unexpected PUBLIC execution'; end if;
 for rel in select key from jsonb_each(before_rows) loop
  execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
  after_rows:=after_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 if after_rows is distinct from before_rows then raise exception 'Existing application/Auth/Storage data changed'; end if;
end;
$avatar_presets_activation$;
notify pgrst,'reload schema';
commit;
select jsonb_build_object('checked_at',now(),'project_ref','hvzsbfvbepvcmofinexr','migration','202611100001_avatar_presets.sql','profiles',(select count(*) from public.profiles),'capability',public.profile_avatar_presets_enabled()) as activation_receipt;
`;
}
if(typeof process!=='undefined'&&process.argv?.[1]===fileURLToPath(import.meta.url))process.stdout.write(buildAvatarPresetsSql());
