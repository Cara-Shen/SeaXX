// Builds the reviewed transaction; does not connect or read credentials.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
export function buildPostMentionsSql() {
  const sql = readFileSync(new URL('../supabase/migrations/202611160003_post_mentions.sql', import.meta.url), 'utf8');
  const hash = createHash('sha256').update(sql).digest('hex');
  return `-- SeaXX Dev hvzsbfvbepvcmofinexr only; exact approval required. SHA256 ${hash}
begin isolation level repeatable read;
set local statement_timeout='30s';
set local lock_timeout='5s';
do $mentions_activation$
declare rel text; digest text; before_rows jsonb:='{}'; after_rows jsonb:='{}'; old_functions jsonb; old_acl jsonb; old_policies jsonb; old_triggers jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('seaxx-post-mentions-v1',0));
  if to_regclass('public.post_mentions') is not null or to_regprocedure('public.post_mentions_version()') is not null then raise exception 'Post mentions already exists; do not replay'; end if;
  if to_regprocedure('public.edit_owned_post_cover_text(uuid,text,text,text,text,uuid[],text[])') is null or to_regprocedure('public.activity_inbox_rows()') is null or to_regclass('public.dm_blocks') is null then raise exception 'Required authoring/activity service missing'; end if;
  select jsonb_agg(to_jsonb(p) order by p.oid) into old_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';
  select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into old_acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p','S');
  select jsonb_agg(to_jsonb(p) order by p.oid) into old_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public';
  select jsonb_agg(to_jsonb(t) order by t.oid) into old_triggers from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public';
  for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public'
    union all select name from unnest(array['auth.users','auth.identities','auth.sessions','storage.objects']) name where to_regclass(name) is not null loop
    execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into digest;
    before_rows:=before_rows||jsonb_build_object(rel,digest);
  end loop;
  execute $migration$${sql}$migration$;
  if (select count(*) from public.post_mentions)<>0 or not(select relrowsecurity from pg_class where oid='public.post_mentions'::regclass) then raise exception 'Unexpected mention state';end if;
  if exists(select 1 from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a where c.oid='public.post_mentions'::regclass and a.grantee in(0,'anon'::regrole::oid,'authenticated'::regrole::oid)) then raise exception 'Raw mention privileges exposed';end if;
  if old_functions is distinct from (select jsonb_agg(to_jsonb(p) order by p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname not in('post_mentions_version','post_person_mentions','record_post_mentions','post_mention_candidates','publish_owned_post_mentions','edit_owned_post_mentions','post_mention_activity_rows','activity_inbox_v2','activity_inbox_summary_v2'))
    or old_acl is distinct from (select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p','S') and c.oid<>'public.post_mentions'::regclass)
    or old_policies is distinct from (select jsonb_agg(to_jsonb(p) order by p.oid) from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public')
    or old_triggers is distinct from (select jsonb_agg(to_jsonb(t) order by t.oid) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and t.oid in(select (value->>'oid')::oid from jsonb_array_elements(old_triggers))) then raise exception 'Existing security or functions changed'; end if;
  for rel in select key from jsonb_each(before_rows) loop
    execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into digest;
    after_rows:=after_rows||jsonb_build_object(rel,digest);
  end loop;
  if before_rows is distinct from after_rows then raise exception 'Existing data changed'; end if;
end $mentions_activation$;
notify pgrst,'reload schema';
commit;
select jsonb_build_object('migration','202611160003_post_mentions.sql','sha256','${hash}','checked_at',now(),'version',public.post_mentions_version());
`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(buildPostMentionsSql());
