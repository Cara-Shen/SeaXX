// Pure generator; never connects to a database or reads credentials.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export function buildChatInboxActivationSql() {
  const migration = readFileSync(new URL('../supabase/migrations/202610150003_chat_inbox_controls.sql', import.meta.url), 'utf8');
  const original = readFileSync(new URL('../supabase/migrations/202610070002_direct_messaging.sql', import.meta.url), 'utf8');
  const pageBody = original.match(/create function public\._dm_page\([\s\S]*?as \$\$([\s\S]*?)\$\$/)?.[1];
  if (!pageBody) throw new Error('Missing reviewed direct-page preimage');
  return `-- SeaXX Dev hvzsbfvbepvcmofinexr; explicit approval required.
begin isolation level repeatable read;
set local statement_timeout='30s'; set local lock_timeout='5s';
do $chat_activation$
declare rel text; fingerprint text; before_rows jsonb:='{}'; after_rows jsonb:='{}';
 old_functions jsonb; next_functions jsonb; old_relations jsonb; next_relations jsonb; old_policies jsonb; next_policies jsonb; old_triggers jsonb; next_triggers jsonb;
 function_oids oid[]; relation_oids oid[]; policy_oids oid[]; trigger_oids oid[];
 changed text[]:=array['_dm_page','dm_thread','dm_updates','dm_inbox','event_group_snapshot','event_group_inbox'];
begin
 perform pg_advisory_xact_lock(hashtextextended('seaxx-chat-inbox-20261015',0));
 if to_regclass('public.chat_preferences') is not null or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in('chat_cleared_seq','chat_preference','chat_manage','chat_inbox_rows','chat_inbox')) then raise exception 'Already configured; do not replay'; end if;
 if (select prosrc from pg_proc where oid='public._dm_page(uuid,bigint)'::regprocedure) is distinct from $page_source$${pageBody}$page_source$ then raise exception 'Unexpected direct-page preimage'; end if;
 select array_agg(p.oid),jsonb_agg(case when p.proname=any(changed) then (to_jsonb(p)-'prosrc'-'proargdefaults')||jsonb_build_object('canonical_arguments',pg_get_function_arguments(p.oid)) else to_jsonb(p) end order by p.oid) into function_oids,old_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';
 select array_agg(c.oid),jsonb_agg(to_jsonb(c) order by c.oid) into relation_oids,old_relations from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 select array_agg(p.oid),jsonb_agg(case when (c.relname='dm_messages' and p.polname='dm_message_members') or (c.relname='event_group_messages' and p.polname='members read history') then to_jsonb(p)-'polqual' else to_jsonb(p) end order by p.oid) into policy_oids,old_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 select array_agg(t.oid),jsonb_agg(to_jsonb(t) order by t.oid) into trigger_oids,old_triggers from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in('public','storage');
 for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public' union all select unnest(array['auth.users','auth.identities','auth.sessions','storage.objects','storage.buckets']) loop
  execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
  before_rows:=before_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 execute $migration$${migration}$migration$;
 select jsonb_agg(case when p.proname=any(changed) then (to_jsonb(p)-'prosrc'-'proargdefaults')||jsonb_build_object('canonical_arguments',pg_get_function_arguments(p.oid)) else to_jsonb(p) end order by p.oid) into next_functions from pg_proc p where p.oid=any(function_oids);
 select jsonb_agg(to_jsonb(c) order by c.oid) into next_relations from pg_class c where c.oid=any(relation_oids);
 select jsonb_agg(case when (c.relname='dm_messages' and p.polname='dm_message_members') or (c.relname='event_group_messages' and p.polname='members read history') then to_jsonb(p)-'polqual' else to_jsonb(p) end order by p.oid) into next_policies from pg_policy p join pg_class c on c.oid=p.polrelid where p.oid=any(policy_oids);
 select jsonb_agg(to_jsonb(t) order by t.oid) into next_triggers from pg_trigger t where t.oid=any(trigger_oids);
 if old_functions is distinct from next_functions then raise exception 'Unexpected existing metadata/grant change: functions'; end if;
 if old_relations is distinct from next_relations then raise exception 'Unexpected existing metadata/grant change: relations'; end if;
 if old_policies is distinct from next_policies then raise exception 'Unexpected existing metadata/grant change: policies'; end if;
 if old_triggers is distinct from next_triggers then raise exception 'Unexpected existing metadata/grant change: triggers'; end if;
 if exists(select 1 from public.chat_preferences) or not(select relrowsecurity from pg_class where oid='public.chat_preferences'::regclass)
 or has_table_privilege('anon','public.chat_preferences','SELECT') or has_table_privilege('authenticated','public.chat_preferences','INSERT,UPDATE,DELETE')
 or has_function_privilege('authenticated','public.chat_inbox_rows()','EXECUTE') then raise exception 'Invalid new privacy boundary'; end if;
 if exists(select 1 from pg_proc p,lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where p.proname in('chat_cleared_seq','chat_preference','chat_manage','chat_inbox_rows','chat_inbox') and p.pronamespace='public'::regnamespace and a.grantee in(0,'anon'::regrole::oid) and a.privilege_type='EXECUTE') then raise exception 'Unexpected anonymous execution'; end if;
 for rel in select key from jsonb_each(before_rows) loop
  execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
  after_rows:=after_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 if before_rows is distinct from after_rows then raise exception 'Existing data changed'; end if;
end $chat_activation$;
notify pgrst,'reload schema';
commit;
select jsonb_build_object('checked_at',now(),'project_ref','hvzsbfvbepvcmofinexr','migration','202610150003_chat_inbox_controls.sql','preferences',(select count(*) from public.chat_preferences),'direct_messages',(select count(*) from public.dm_messages),'group_messages',(select count(*) from public.event_group_messages)) as receipt;
`;
}
if (process.argv?.[1] === fileURLToPath(import.meta.url)) process.stdout.write(buildChatInboxActivationSql());
