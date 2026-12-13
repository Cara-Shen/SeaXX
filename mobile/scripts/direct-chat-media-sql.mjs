// Emits a reviewed transactional activation artifact; never connects/executes.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export function buildDirectChatMediaSql() {
  const migration=readFileSync(new URL('../supabase/migrations/202610150001_direct_chat_media.sql',import.meta.url),'utf8');
  return `-- Approved SeaXX Dev hvzsbfvbepvcmofinexr only. No real upload/send.
begin isolation level repeatable read;
set local statement_timeout='30s'; set local lock_timeout='5s';
do $direct_media_activation$
declare rel text; fingerprint text; before_rows jsonb:='{}'; after_rows jsonb:='{}';
 old_functions jsonb; next_functions jsonb; old_acl jsonb; next_acl jsonb; old_policies jsonb; next_policies jsonb; old_triggers jsonb; next_triggers jsonb; old_buckets jsonb; next_buckets jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('seaxx-direct-media-20261015',0));
 if to_regprocedure('public.dm_media_enabled()') is not null or exists(select 1 from storage.buckets where id='direct-message-images') then raise exception 'Already activated; do not replay'; end if;
 select jsonb_agg(to_jsonb(p) order by p.oid) into old_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';
 select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into old_acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage') and c.relkind in('r','p');
 select jsonb_agg(to_jsonb(p) order by p.oid) into old_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 select jsonb_agg(to_jsonb(t) order by t.oid) into old_triggers from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public';
 select jsonb_agg(to_jsonb(b) order by b.id) into old_buckets from storage.buckets b;
 for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public' union all select unnest(array['auth.users','auth.identities','auth.sessions','storage.objects']) loop
  execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
  before_rows:=before_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 execute $migration$${migration}$migration$;
 select jsonb_agg(to_jsonb(p) order by p.oid) into next_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.oid not in('public.dm_media_enabled()'::regprocedure,'public.dm_relationship(uuid)'::regprocedure,'public.validate_direct_image_message()'::regprocedure);
 select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into next_acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage') and c.relkind in('r','p');
 select jsonb_agg(to_jsonb(p) order by p.oid) into next_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage') and not(c.oid='storage.objects'::regclass and p.polname in('active owners upload direct image candidates','direct image owners and conversation members read'));
 select jsonb_agg(to_jsonb(t) order by t.oid) into next_triggers from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and not(t.tgrelid='public.dm_messages'::regclass and t.tgname='validate_direct_image_message');
 select jsonb_agg(to_jsonb(b) order by b.id) into next_buckets from storage.buckets b where b.id<>'direct-message-images';
 if next_functions is distinct from old_functions or next_acl is distinct from old_acl or next_policies is distinct from old_policies or next_triggers is distinct from old_triggers or next_buckets is distinct from old_buckets then raise exception 'Unrelated schema, grants or storage changed'; end if;
 if exists(select 1 from pg_proc p, lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where p.oid in('public.dm_media_enabled()'::regprocedure,'public.dm_relationship(uuid)'::regprocedure,'public.validate_direct_image_message()'::regprocedure) and a.grantee=0 and a.privilege_type='EXECUTE') then raise exception 'Unexpected PUBLIC execution'; end if;
 if has_function_privilege('anon','public.dm_media_enabled()','EXECUTE') or has_function_privilege('anon','public.dm_relationship(uuid)','EXECUTE') or has_function_privilege('authenticated','public.validate_direct_image_message()','EXECUTE') then raise exception 'Unexpected function grant'; end if;
 if not exists(select 1 from storage.buckets where id='direct-message-images' and not public and file_size_limit=5242880 and allowed_mime_types=array['image/jpeg','image/png','image/webp']) then raise exception 'Private bucket bounds differ'; end if;
 for rel in select key from jsonb_each(before_rows) loop
  execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
  after_rows:=after_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 if before_rows is distinct from after_rows then raise exception 'Existing data changed; rolling back'; end if;
end $direct_media_activation$;
notify pgrst,'reload schema';
commit;
select jsonb_build_object('checked_at',now(),'project_ref','hvzsbfvbepvcmofinexr','migration','202610150001_direct_chat_media.sql','profiles',(select count(*) from public.profiles),'posts',(select count(*) from public.posts),'messages',(select count(*) from public.dm_messages),'new_bucket_files',(select count(*) from storage.objects where bucket_id='direct-message-images')) as receipt;
`;
}
if(typeof process!=='undefined'&&process.argv?.[1]===fileURLToPath(import.meta.url))process.stdout.write(buildDirectChatMediaSql());
