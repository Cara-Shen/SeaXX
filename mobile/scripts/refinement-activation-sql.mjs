// Pure generator: local review artifacts only; no credentials or connections.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const read = file => readFileSync(new URL('../supabase/migrations/' + file, import.meta.url), 'utf8');
function body(file, name) {
  const source = read(file).match(new RegExp(`create (?:or replace )?function public\\.${name}\\([\\s\\S]*?as \\$\\$([\\s\\S]*?)\\$\\$`, 'i'))?.[1];
  if (!source) throw Error('Missing reviewed function ' + name); return source;
}
function directPreimages() { return [
    ['_dm_message_json(public.dm_messages)', body('202610070002_direct_messaging.sql','_dm_message_json')],
    ['_dm_page(uuid,bigint)', body('202610150003_chat_inbox_controls.sql','_dm_page')],
    ['dm_updates(uuid,uuid)', body('202610070002_direct_messaging.sql','dm_updates').replace('seq > anchor order by seq limit 50',"seq > greatest(anchor,public.chat_cleared_seq('direct',p_thread_id)) order by seq limit 50").replace('seq > (select coalesce(max(seq),anchor) from page)',"seq > greatest(public.chat_cleared_seq('direct',p_thread_id),(select coalesce(max(seq),anchor) from page))")],
    ['dm_inbox(bigint)', body('202610120001_default_display_name.sql','dm_inbox').replace('where thread_id = t.id order by seq desc limit 1',"where thread_id = t.id and seq > public.chat_cleared_seq('direct',t.id) order by seq desc limit 1").replace('seq > own.last_read_seq',"seq > greatest(own.last_read_seq,public.chat_cleared_seq('direct',t.id))")],
    ['chat_inbox_rows()', body('202610150003_chat_inbox_controls.sql','chat_inbox_rows')],
  ]; }
export function buildRefinementSql(part) {
  if (!['media', 'messages'].includes(part)) throw Error('Choose media or messages');
  const messages = part === 'messages', file = messages ? '202611170002_direct_message_actions.sql' : '202611170001_post_media_edits.sql';
  const sql = read(file), sha256 = createHash('sha256').update(sql).digest('hex');
  const changed = messages ? ['_dm_message_json','_dm_page','dm_updates','dm_inbox','chat_inbox_rows'] : [];
  const expected = messages ? directPreimages() : [];
  const fnMetadata = alias => `case when ${alias}.proname=any(changed) then (to_jsonb(${alias})-'prosrc'-'proargdefaults'${messages ? `-case when ${alias}.proname='_dm_message_json' then 'prosecdef' else '__unchanged' end` : ''})||jsonb_build_object('canonical_arguments',pg_get_function_arguments(${alias}.oid)) else to_jsonb(${alias}) end`;
  return `-- SeaXX Dev hvzsbfvbepvcmofinexr only. Separate exact approval required.
-- ${file} SHA256 ${sha256}
begin isolation level repeatable read;
set local statement_timeout='30s';set local lock_timeout='5s';
do $refinement_activation$
declare rel text;fingerprint text;before_rows jsonb:='{}';after_rows jsonb:='{}';old_functions jsonb;old_relations jsonb;old_policies jsonb;old_triggers jsonb;
changed text[]:=array[${changed.map(name=>`'${name}'`).join(',')}]::text[];
begin
 perform pg_advisory_xact_lock(hashtextextended('seaxx-refinement-${part}-v1',0));
 if to_regprocedure('public.${messages ? 'dm_actions_version' : 'post_media_edits_version'}()') is not null then raise exception 'Refinement already exists; do not replay';end if;
 ${expected.map(([signature, source], i)=>`if (select prosrc from pg_proc where oid=to_regprocedure('public.${signature}')) is distinct from $preimage_${i}$${source}$preimage_${i}$ then raise exception 'Unexpected function preimage ${signature}';end if;`).join('\n ')}
 ${messages ? "if not exists(select 1 from pg_policy where polrelid='public.dm_messages'::regclass and polname='dm_message_members') then raise exception 'Expected member policy';end if;" : "if to_regprocedure('public.owned_posts_version()') is null or not exists(select 1 from storage.buckets where id='post-media' and not public) then raise exception 'Private owner management activation required first';end if;"}
 select jsonb_agg(${fnMetadata('p')} order by p.oid) into old_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in('public','storage');
 select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity,'force_rls',c.relforcerowsecurity) order by c.oid) into old_relations from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 select jsonb_agg(${messages ? "case when p.polrelid='public.dm_messages'::regclass and p.polname='dm_message_members' then to_jsonb(p)-'polqual' else to_jsonb(p) end" : 'to_jsonb(p)'} order by p.oid) into old_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 select jsonb_agg(to_jsonb(t) order by t.oid) into old_triggers from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public' union all select name from unnest(array['auth.users','auth.identities','auth.sessions','storage.objects','storage.buckets']) name where to_regclass(name) is not null loop
  execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;before_rows:=before_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 execute $migration$${sql}$migration$;
 if old_functions is distinct from(select jsonb_agg(${fnMetadata('p')} order by p.oid) from pg_proc p where p.oid in(select(value->>'oid')::oid from jsonb_array_elements(old_functions)))
 or old_relations is distinct from(select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity,'force_rls',c.relforcerowsecurity) order by c.oid) from pg_class c where c.oid in(select(value->>'oid')::oid from jsonb_array_elements(old_relations)))
 or old_policies is distinct from(select jsonb_agg(${messages ? "case when p.polrelid='public.dm_messages'::regclass and p.polname='dm_message_members' then to_jsonb(p)-'polqual' else to_jsonb(p) end" : 'to_jsonb(p)'} order by p.oid) from pg_policy p where p.oid in(select(value->>'oid')::oid from jsonb_array_elements(old_policies)))
 or old_triggers is distinct from(select jsonb_agg(to_jsonb(t) order by t.oid) from pg_trigger t where t.oid in(select(value->>'oid')::oid from jsonb_array_elements(old_triggers))) then raise exception 'Unexpected existing security/function change';end if;
 ${messages ? "if (select pg_get_expr(polqual,polrelid) from pg_policy where polrelid='public.dm_messages'::regclass and polname='dm_message_members') is distinct from 'dm_original_visible(id)' then raise exception 'Unexpected message read policy';end if;" : ''}
 ${messages ? ['dm_message_hides','dm_message_recalls','dm_message_contexts'].map(name=>`if exists(select 1 from public.${name}) or not(select relrowsecurity from pg_class where oid='public.${name}'::regclass) or has_table_privilege('authenticated','public.${name}','SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('anon','public.${name}','SELECT,INSERT,UPDATE,DELETE') then raise exception 'Unexpected private table grants/data';end if;`).join('\n ') : ''}
 for rel in select key from jsonb_each(before_rows) loop
  execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;after_rows:=after_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 if before_rows is distinct from after_rows then raise exception 'Existing data changed';end if;
end $refinement_activation$;
notify pgrst,'reload schema';commit;
select jsonb_build_object('migration','${file}','sha256','${sha256}','checked_at',now(),'project_ref','hvzsbfvbepvcmofinexr');
`;
}
export function buildRefinementVerificationSql(part) {
  if (!['media', 'messages'].includes(part)) throw Error('Choose media or messages');
  const file = part === 'messages' ? '202611170002_direct_message_actions.sql' : '202611170001_post_media_edits.sql';
  const sql = read(file), rows = [];
  const signatures = [...sql.matchAll(/create (?:or replace )?function public\.(\w+)\([\s\S]*?returns [\s\S]*?language ([\s\S]*?)as \$\$([\s\S]*?)\$\$/g)];
  for (const [i, match] of signatures.entries()) {
    const [, name, header, source] = match, definer = /security definer/.test(header), allowed = !['_dm_message_json','validate_shared_direct_content'].includes(name);
    rows.push(`select jsonb_build_object('name','${name}','exact_body',p.prosrc=$verify_${i}$${source}$verify_${i}$,'expected_security',p.prosecdef=${definer},'empty_path',p.proconfig @> array['search_path=""'],'authenticated_execute',has_function_privilege('authenticated',p.oid,'execute')=${allowed},'anonymous_denied',not has_function_privilege('anon',p.oid,'execute'),'public_denied',not exists(select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE')) from pg_proc p where p.pronamespace='public'::regnamespace and p.proname='${name}'`);
  }
  if (part === 'messages') {
    for (const [i, [signature, source]] of directPreimages().filter(([signature])=>!signature.startsWith('_dm_message_json')).entries()) {
      const next = source.replaceAll('from public.dm_messages','from public.dm_display_messages').replaceAll('public._dm_message_json(p)','public._dm_message_json(p.original)').replace('select seq into anchor from public.dm_display_messages','select seq into anchor from public.dm_messages');
      rows.push(`select jsonb_build_object('name','${signature}','exact_body',p.prosrc=$reader_${i}$${next}$reader_${i}$,'expected_security',p.prosecdef) from pg_proc p where p.oid=to_regprocedure('public.${signature}')`);
    }
  }
  return `-- Independent read-only check; expected ${rows.length} exact reviewed functions.\nbegin read only;\nselect jsonb_build_object('checked_at',now(),'migration','${file}','functions',(select jsonb_agg(row) from (${rows.map(row=>row.replace(') from pg_proc p where',') as row from pg_proc p where')).join(' union all ')}) checked),'post_media_public',(select public from storage.buckets where id='post-media'),${part === 'messages' ? "'messages',(select count(*) from public.dm_messages)," : ''}'posts',(select count(*) from public.posts),'stored_files',(select count(*) from storage.objects));\ncommit;\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(process.argv[3] === 'verify' ? buildRefinementVerificationSql(process.argv[2]) : buildRefinementSql(process.argv[2]));
