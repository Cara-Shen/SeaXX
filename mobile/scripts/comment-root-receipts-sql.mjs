// Approved single-policy repair artifact. Generates SQL only; never connects.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export function buildRootReceiptRepairSql() {
  const migration = readFileSync(new URL('../supabase/migrations/202610140002_comment_root_receipts.sql', import.meta.url), 'utf8');
  return `-- SeaXX Dev hvzsbfvbepvcmofinexr ONLY; owner-approved policy repair.
begin isolation level repeatable read;
set local statement_timeout='30s'; set local lock_timeout='5s';
do $root_receipt_repair$
declare rel text; fingerprint text; before_rows jsonb:='{}'; after_rows jsonb:='{}'; old_functions jsonb; old_acl jsonb; old_policies jsonb; current_meta jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('seaxx-root-receipt-20261014',0));
 if not exists(select 1 from pg_policy where polrelid='public.comments'::regclass and polname='visible comments' and regexp_replace(pg_get_expr(polqual,polrelid),'[[:space:]]','','g') in('comment_visible(id)','public.comment_visible(id)')) then raise exception 'Unexpected/already repaired comment policy; do not replay'; end if;
 select jsonb_agg(to_jsonb(p) order by p.oid) into old_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';
 select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into old_acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p');
 select jsonb_agg(to_jsonb(p) order by p.oid) into old_policies from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and not(c.relname='comments' and p.polname='visible comments');
 for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public' union all select unnest(array['auth.users','auth.identities','auth.sessions','storage.objects']) loop
  execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint; before_rows:=before_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 execute $approved_policy$${migration}$approved_policy$;
 select jsonb_agg(to_jsonb(p) order by p.oid) into current_meta from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';
 if current_meta is distinct from old_functions then raise exception 'Functions changed; rollback'; end if;
 select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into current_meta from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p');
 if current_meta is distinct from old_acl then raise exception 'Table grants/RLS changed; rollback'; end if;
 select jsonb_agg(to_jsonb(p) order by p.oid) into current_meta from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and not(c.relname='comments' and p.polname='visible comments');
 if current_meta is distinct from old_policies then raise exception 'Other policies changed; rollback'; end if;
 for rel in select key from jsonb_each(before_rows) loop
  execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint; after_rows:=after_rows||jsonb_build_object(rel,fingerprint);
 end loop;
 if before_rows is distinct from after_rows then raise exception 'Existing application/Auth/media data changed; rollback'; end if;
end;
$root_receipt_repair$;
notify pgrst,'reload schema'; commit;
select jsonb_build_object('project','hvzsbfvbepvcmofinexr','migration','202610140002_comment_root_receipts.sql','checked_at',now(),'profiles',(select count(*) from public.profiles),'posts',(select count(*) from public.posts),'comments',(select count(*) from public.comments),'saves',(select count(*) from public.saved_items)) as repair_receipt;
`;
}
if (process.argv?.[1] === fileURLToPath(import.meta.url)) process.stdout.write(buildRootReceiptRepairSql());
