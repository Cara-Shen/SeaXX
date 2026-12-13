// Pure local artifact generation: no connection, execution or credential reads.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export function buildActivityInboxSql() {
  const migration = readFileSync(new URL('../supabase/migrations/202610150002_activity_inbox.sql', import.meta.url), 'utf8');
  return `-- SeaXX Dev hvzsbfvbepvcmofinexr; separate approval required before execution.
begin isolation level repeatable read;
set local statement_timeout='30s'; set local lock_timeout='5s';
do $activity_activation$
declare rel text; fingerprint text; before_rows jsonb:='{}'; after_rows jsonb:='{}';
 old_functions jsonb; next_functions jsonb; old_relations jsonb; next_relations jsonb; old_policies jsonb; next_policies jsonb; old_triggers jsonb; next_triggers jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('seaxx-activity-inbox-20261015',0));
 if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in('activity_inbox_rows','activity_inbox','activity_inbox_summary')) then raise exception 'Existing activity functions; do not replay'; end if;
 select jsonb_agg(to_jsonb(p) order by p.oid) into old_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';
 select jsonb_agg(to_jsonb(c) order by c.oid) into old_relations from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 select jsonb_agg(to_jsonb(p) order by p.oid) into old_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 select jsonb_agg(to_jsonb(t) order by t.oid) into old_triggers from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public' union all select unnest(array['auth.users','auth.identities','auth.sessions','storage.objects','storage.buckets']) loop
  execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
  before_rows:=before_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 execute $migration$${migration}$migration$;
 select jsonb_agg(to_jsonb(p) order by p.oid) into next_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.oid not in('public.activity_inbox_rows()'::regprocedure,'public.activity_inbox(text,timestamptz,text)'::regprocedure,'public.activity_inbox_summary()'::regprocedure);
 select jsonb_agg(to_jsonb(c) order by c.oid) into next_relations from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 select jsonb_agg(to_jsonb(p) order by p.oid) into next_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 select jsonb_agg(to_jsonb(t) order by t.oid) into next_triggers from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 if next_functions is distinct from old_functions or next_relations is distinct from old_relations or next_policies is distinct from old_policies or next_triggers is distinct from old_triggers then raise exception 'Existing schema or grants changed'; end if;
 if has_function_privilege('authenticated','public.activity_inbox_rows()','EXECUTE') or has_function_privilege('anon','public.activity_inbox_summary()','EXECUTE') or has_function_privilege('anon','public.activity_inbox(text,timestamptz,text)','EXECUTE') then raise exception 'Unexpected execution grant'; end if;
 if exists(select 1 from pg_proc p, lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where p.oid in('public.activity_inbox_rows()'::regprocedure,'public.activity_inbox(text,timestamptz,text)'::regprocedure,'public.activity_inbox_summary()'::regprocedure) and a.grantee=0 and a.privilege_type='EXECUTE') then raise exception 'PUBLIC execution'; end if;
 for rel in select key from jsonb_each(before_rows) loop
  execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
  after_rows:=after_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 if before_rows is distinct from after_rows then raise exception 'Existing data changed'; end if;
end $activity_activation$;
notify pgrst,'reload schema';
commit;
select jsonb_build_object('checked_at',now(),'project_ref','hvzsbfvbepvcmofinexr','migration','202610150002_activity_inbox.sql','profiles',(select count(*) from public.profiles),'posts',(select count(*) from public.posts),'messages',(select count(*) from public.dm_messages)) as receipt;
`;
}
if (typeof process !== 'undefined' && process.argv?.[1] === fileURLToPath(import.meta.url)) process.stdout.write(buildActivityInboxSql());
