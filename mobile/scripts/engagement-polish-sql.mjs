// Generates the explicitly approved three-file Dev activation; never connects.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
export function buildEngagementPolishSql() {
  const names = ['202610120003_profile_social_counts.sql', '202610130001_comment_discussion.sql', '202610140001_post_save_counts.sql'];
  const source = names.map(name => readFileSync(new URL('../supabase/migrations/' + name, import.meta.url), 'utf8')).join('\n');
  const functions = [...source.matchAll(/create(?: or replace)? function public\.(\w+)\([^]*?as \$\$([^]*?)\$\$;/g)].map(match => ({ name: match[1], hash: createHash('md5').update(match[2].replace(/\s/g, '')).digest('hex') }));
  if (functions.length !== 14) throw Error('Reviewed function inventory changed');
  const checks = functions.map(fn => `if not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='${fn.name}' and md5(regexp_replace(p.prosrc,'[[:space:]]','','g'))='${fn.hash}' and p.proconfig @> array['search_path=""']) then raise exception 'Reviewed function mismatch: ${fn.name}'; end if;`).join('\n');
  return `-- SeaXX Dev hvzsbfvbepvcmofinexr ONLY. Owner approved all three exact files on 2026-10-14.
-- Does NOT include account numbering or submit any interaction/report.
begin isolation level repeatable read;
set local statement_timeout='30s';
set local lock_timeout='5s';
do $engagement_activation$
declare rel text; fingerprint text; before_rows jsonb:='{}'; after_rows jsonb:='{}'; old_tables oid[]; old_functions jsonb; new_functions jsonb; old_acl jsonb; new_acl jsonb; old_policies jsonb; new_policies jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('seaxx-engagement-polish-20261014',0));
  if to_regprocedure('public.profile_social_counts(uuid)') is not null or to_regclass('public.comment_likes') is not null or to_regprocedure('public.post_save_counts(uuid[])') is not null then raise exception 'Already activated/partial activation; do not replay'; end if;
  select array_agg(c.oid) into old_tables from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in('r','p');
  select jsonb_agg(to_jsonb(p) order by p.oid) into old_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname<>'read_post_comments';
  select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into old_acl from pg_class c where c.oid=any(old_tables);
  select jsonb_agg(to_jsonb(p) order by p.oid) into old_policies from pg_policy p where p.polrelid=any(old_tables) and not(p.polrelid='public.comments'::regclass and p.polname='visible comments');
  for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public'
    union all select unnest(array['auth.users','auth.identities','auth.sessions','storage.objects']) loop
    execute format('select md5(coalesce(string_agg((to_jsonb(r)-%L)::text,''|'' order by (to_jsonb(r)-%L)::text),'''')) from %s r',case when rel='public.comments' then 'reply_to_id' else '__seaxx_no_field__' end,case when rel='public.comments' then 'reply_to_id' else '__seaxx_no_field__' end,rel::regclass) into fingerprint;
    before_rows:=before_rows||jsonb_build_object(rel,fingerprint);
  end loop;
  execute $reviewed_migrations$${source}$reviewed_migrations$;
  select jsonb_agg(to_jsonb(p) order by p.oid) into new_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname not in (${functions.map(fn => `'${fn.name}'`).join(',')});
  select jsonb_agg(jsonb_build_object('oid',c.oid,'acl',c.relacl,'rls',c.relrowsecurity) order by c.oid) into new_acl from pg_class c where c.oid=any(old_tables);
  select jsonb_agg(to_jsonb(p) order by p.oid) into new_policies from pg_policy p where p.polrelid=any(old_tables) and not(p.polrelid='public.comments'::regclass and p.polname='visible comments');
  if new_functions is distinct from old_functions or new_acl is distinct from old_acl or new_policies is distinct from old_policies then raise exception 'Unrelated function/table/RLS permissions changed'; end if;
  ${checks}
  if exists(select 1 from public.comments where reply_to_id is not null) then raise exception 'Existing comment target unexpectedly changed'; end if;
  if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where n.nspname='public' and p.proname in (${functions.map(fn => `'${fn.name}'`).join(',')}) and a.grantee=0 and a.privilege_type='EXECUTE') then raise exception 'Unexpected PUBLIC function execution'; end if;
  for rel in select key from jsonb_each(before_rows) loop
    execute format('select md5(coalesce(string_agg((to_jsonb(r)-%L)::text,''|'' order by (to_jsonb(r)-%L)::text),'''')) from %s r',case when rel='public.comments' then 'reply_to_id' else '__seaxx_no_field__' end,case when rel='public.comments' then 'reply_to_id' else '__seaxx_no_field__' end,rel::regclass) into fingerprint;
    after_rows:=after_rows||jsonb_build_object(rel,fingerprint);
  end loop;
  if before_rows is distinct from after_rows then raise exception 'Existing application/Auth/media data changed; rollback'; end if;
  if (select count(*) from public.comment_likes)+(select count(*) from public.comment_hides)+(select count(*) from public.comment_saves)+(select count(*) from public.comment_reports)<>0 then raise exception 'Unexpected new interaction records'; end if;
end;
$engagement_activation$;
notify pgrst,'reload schema';
commit;
select jsonb_build_object('project','hvzsbfvbepvcmofinexr','migrations',array[${names.map(name => `'${name}'`).join(',')}], 'checked_at',now(),'profiles',(select count(*) from public.profiles),'posts',(select count(*) from public.posts),'comments',(select count(*) from public.comments),'saves',(select count(*) from public.saved_items),'new_comment_rows',(select count(*) from public.comment_likes)+(select count(*) from public.comment_hides)+(select count(*) from public.comment_saves)+(select count(*) from public.comment_reports)) as activation_receipt;
`;
}
if (process.argv?.[1] === fileURLToPath(import.meta.url)) process.stdout.write(buildEngagementPolishSql());
