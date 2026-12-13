// Generate only: no credentials, connection or execution. Dev activation is
// separately approved; local QA runs this exact preservation guard too.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function buildAccountNumberActivationSql(expectedProfiles=17) {
  if(!Number.isSafeInteger(expectedProfiles) || expectedProfiles<1) throw Error('Expected profile count must be explicit and positive');
  const migration=readFileSync(new URL('../supabase/migrations/202610120002_account_numbers.sql',import.meta.url),'utf8');
  const previous=readFileSync(new URL('../supabase/migrations/202610120001_default_display_name.sql',import.meta.url),'utf8');
  const body=previous.match(/function public\.handle_new_user\(\)[\s\S]*?as \$\$([\s\S]*?)\$\$;/i)?.[1];
  if(!body) throw Error('Previous signup trigger source missing');
  const hash=createHash('md5').update(body.replace(/\s/g,'')).digest('hex');
  return `-- SeaXX Dev hvzsbfvbepvcmofinexr only; exact owner approval before execution.
begin isolation level repeatable read;
set local statement_timeout='30s'; set local lock_timeout='5s';
do $account_numbers_activation$
declare rel text; fingerprint text; before_rows jsonb:='{}'; after_rows jsonb:='{}'; expected_numbers jsonb;
 old_functions jsonb; next_functions jsonb; old_acl jsonb; next_acl jsonb; old_columns jsonb; next_columns jsonb;
 old_policies jsonb; next_policies jsonb; old_triggers jsonb; next_triggers jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('seaxx-account-numbers-20261015',0));
 lock table public.profiles in share row exclusive mode;
 if (select count(*) from public.profiles)<>${expectedProfiles} then raise exception 'Approved profile count changed; stop and review'; end if;
 if exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='account_number')
   or to_regclass('public.profile_account_number_seq') is not null
   or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in('assign_profile_account_number','account_numbers_enabled')) then
   raise exception 'Account numbers already present; do not replay';
 end if;
 if not exists(select 1 from pg_proc where oid='public.handle_new_user()'::regprocedure and prosecdef and proconfig @> array['search_path=""']
   and md5(regexp_replace(prosrc,'[[:space:]]','','g'))='${hash}') then raise exception 'Unexpected signup trigger; stop and review'; end if;
 select jsonb_object_agg(id::text,lpad(ordinal::text,7,'0')) into expected_numbers from (
   select p.id,row_number() over(order by
    case when u.raw_app_meta_data->'seaxx_seed'->>'batch_id'='seaxx-cold-start-20261012-v1' then 0 else 1 end,
    case when u.raw_app_meta_data->'seaxx_seed'->>'batch_id'='seaxx-cold-start-20261012-v1' then p.display_name end,p.created_at,p.id) ordinal
   from public.profiles p left join auth.users u on u.id=p.id) numbered;
 select jsonb_agg(case when p.oid='public.handle_new_user()'::regprocedure then to_jsonb(p)-'prosrc' else to_jsonb(p) end order by p.oid)
   into old_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';
 select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into old_acl
   from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage') and c.relkind in('r','p','S');
 select jsonb_agg(jsonb_build_object('rel',a.attrelid,'num',a.attnum,'acl',a.attacl) order by a.attrelid,a.attnum) into old_columns
   from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p') and a.attnum>0 and not a.attisdropped;
 select jsonb_agg(to_jsonb(p) order by p.oid) into old_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 select jsonb_agg(to_jsonb(t) order by t.oid) into old_triggers from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','auth','storage');
 for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public'
   union all select unnest(array['auth.users','auth.identities','auth.sessions','storage.objects','storage.buckets']) loop
   execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
   before_rows:=before_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 execute $migration$${migration}$migration$;
 select jsonb_agg(case when p.oid='public.handle_new_user()'::regprocedure then to_jsonb(p)-'prosrc' else to_jsonb(p) end order by p.oid)
   into next_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
   and p.oid not in('public.assign_profile_account_number()'::regprocedure,'public.account_numbers_enabled()'::regprocedure);
 select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into next_acl
   from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage') and c.relkind in('r','p','S') and c.oid<>'public.profile_account_number_seq'::regclass;
 select jsonb_agg(jsonb_build_object('rel',a.attrelid,'num',a.attnum,'acl',a.attacl) order by a.attrelid,a.attnum) into next_columns
   from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p') and a.attnum>0 and not a.attisdropped and not(c.oid='public.profiles'::regclass and a.attname='account_number');
 select jsonb_agg(to_jsonb(p) order by p.oid) into next_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 select jsonb_agg(to_jsonb(t) order by t.oid) into next_triggers from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','auth','storage') and not(t.tgrelid='public.profiles'::regclass and t.tgname='profiles_assign_account_number');
 if next_functions is distinct from old_functions or next_acl is distinct from old_acl or next_columns is distinct from old_columns or next_policies is distinct from old_policies or next_triggers is distinct from old_triggers then raise exception 'Unrelated schema, function security, triggers or grants changed'; end if;
 for rel in select key from jsonb_each(before_rows) loop
   if rel='public.profiles' then
     select md5(coalesce(string_agg((to_jsonb(r)-'account_number')::text,'|' order by (to_jsonb(r)-'account_number')::text),'')) into fingerprint from public.profiles r;
   else
     execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
   end if;
   after_rows:=after_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 if after_rows is distinct from before_rows then raise exception 'Existing application/Auth/Storage data changed beyond numbers'; end if;
 if (select jsonb_object_agg(id::text,account_number) from public.profiles) is distinct from expected_numbers then raise exception 'Allocated map differs from reviewed order'; end if;
 if has_column_privilege('authenticated','public.profiles','account_number','UPDATE') or has_column_privilege('anon','public.profiles','account_number','UPDATE')
   or has_function_privilege('authenticated','public.assign_profile_account_number()','EXECUTE') or has_function_privilege('anon','public.assign_profile_account_number()','EXECUTE')
   or has_sequence_privilege('authenticated','public.profile_account_number_seq','USAGE') or has_sequence_privilege('anon','public.profile_account_number_seq','USAGE') then raise exception 'Unexpected number write privilege'; end if;
 if not has_function_privilege('anon','public.account_numbers_enabled()','EXECUTE') or not has_function_privilege('authenticated','public.account_numbers_enabled()','EXECUTE') then raise exception 'Signup capability missing'; end if;
end $account_numbers_activation$;
notify pgrst,'reload schema';
commit;
select jsonb_build_object('checked_at',now(),'project_ref','hvzsbfvbepvcmofinexr','migration','202610120002_account_numbers.sql',
 'profiles',(select count(*) from public.profiles),'numbered',(select count(account_number) from public.profiles),
 'unique_numbers',(select count(distinct account_number) from public.profiles),'posts',(select count(*) from public.posts)) as receipt;
`;
}
if(typeof process!=='undefined' && process.argv?.[1]===fileURLToPath(import.meta.url))process.stdout.write(buildAccountNumberActivationSql());
