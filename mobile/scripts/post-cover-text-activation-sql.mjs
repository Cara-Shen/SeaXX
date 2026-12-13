// Builds the reviewed transaction; does not connect or read credentials.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
export function buildPostCoverTextSql() {
  const sql = readFileSync(new URL('../supabase/migrations/202611160002_post_cover_text.sql', import.meta.url), 'utf8');
  const hash = createHash('sha256').update(sql).digest('hex');
  return `-- SeaXX Dev hvzsbfvbepvcmofinexr only; exact approval required. SHA256 ${hash}
begin isolation level repeatable read;
set local statement_timeout='30s';
set local lock_timeout='5s';
do $cover_activation$
declare rel text; digest text; before_rows jsonb:='{}'; after_rows jsonb:='{}'; old_functions jsonb; old_acl jsonb; old_policies jsonb; old_triggers jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('seaxx-post-cover-text-v1',0));
  if exists(select 1 from pg_attribute where attrelid=to_regclass('public.posts') and attname='cover_text' and not attisdropped) or to_regprocedure('public.post_cover_text_enabled()') is not null or to_regprocedure('public.edit_owned_post_cover_text(uuid,text,text,text,text,uuid[],text[])') is not null then raise exception 'Post cover text already exists; do not replay'; end if;
  if to_regprocedure('public.edit_owned_post(uuid,text,text,text,uuid[])') is null or to_regprocedure('public.edit_owned_post_with_tags(uuid,text,text,text,uuid[],text[])') is null then raise exception 'Required owned editing service missing'; end if;
  select jsonb_agg(to_jsonb(p) order by p.oid) into old_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';
  select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into old_acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p','S');
  select jsonb_agg(to_jsonb(p) order by p.oid) into old_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public';
  select jsonb_agg(to_jsonb(t) order by t.oid) into old_triggers from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public';
  for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public'
    union all select name from unnest(array['auth.users','auth.identities','auth.sessions','storage.objects']) name where to_regclass(name) is not null loop
    execute format('select md5(coalesce(string_agg((to_jsonb(r)-case when ''%s''=''public.posts'' then ''cover_text'' else ''__no_seaxx_column__'' end)::text,''|'' order by (to_jsonb(r)-case when ''%s''=''public.posts'' then ''cover_text'' else ''__no_seaxx_column__'' end)::text),'''')) from %s r',rel,rel,rel::regclass) into digest;
    before_rows:=before_rows||jsonb_build_object(rel,digest);
  end loop;
  execute $migration$${sql}$migration$;
  if exists(select 1 from public.posts where cover_text is not null) then raise exception 'Old cover copy changed'; end if;
  if old_functions is distinct from (select jsonb_agg(to_jsonb(p) order by p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname not in('post_cover_text_enabled','edit_owned_post_cover_text'))
    or old_acl is distinct from (select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p','S'))
    or old_policies is distinct from (select jsonb_agg(to_jsonb(p) order by p.oid) from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public')
    or old_triggers is distinct from (select jsonb_agg(to_jsonb(t) order by t.oid) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public') then raise exception 'Existing security or functions changed'; end if;
  for rel in select key from jsonb_each(before_rows) loop
    execute format('select md5(coalesce(string_agg((to_jsonb(r)-case when ''%s''=''public.posts'' then ''cover_text'' else ''__no_seaxx_column__'' end)::text,''|'' order by (to_jsonb(r)-case when ''%s''=''public.posts'' then ''cover_text'' else ''__no_seaxx_column__'' end)::text),'''')) from %s r',rel,rel,rel::regclass) into digest;
    after_rows:=after_rows||jsonb_build_object(rel,digest);
  end loop;
  if before_rows is distinct from after_rows then raise exception 'Existing data changed'; end if;
end $cover_activation$;
notify pgrst,'reload schema';
commit;
select jsonb_build_object('migration','202611160002_post_cover_text.sql','sha256','${hash}','checked_at',now(),'enabled',public.post_cover_text_enabled());
`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(buildPostCoverTextSql());
