// Reviewed, exact-scope Dev artifact generator; no connection or execution.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { approvedBatch, approvedProject, approvedPackSha256, buildColdStartSql } from './cold-start-sql.mjs';

export function buildDefaultNameSql() {
  const pack = JSON.parse(readFileSync(new URL('../content/cold-start-20261012.json', import.meta.url), 'utf8'));
  buildColdStartSql(pack); // Reuse the sealed exact-ID/content check, never run the import.
  const migration = readFileSync(new URL('../supabase/migrations/202610120001_default_display_name.sql', import.meta.url), 'utf8');
  const targets = pack.personas.map((p, i) => ({ id: p.id, old_name: p.display_name, new_name: `xx·示例${String(i + 1).padStart(2, '0')}` }));
  const functions = [
    ['202610020001_initial_schema.sql', 'handle_new_user', 'public.handle_new_user()'],
    ['202610070002_direct_messaging.sql', 'dm_thread', 'public.dm_thread(uuid,uuid)'],
    ['202610070002_direct_messaging.sql', 'dm_inbox', 'public.dm_inbox(bigint)'],
    ['202610090003_event_groups.sql', 'event_group_snapshot', 'public.event_group_snapshot(uuid,uuid,uuid)'],
    ['202610090003_event_groups.sql', 'event_group_member_page', 'public.event_group_member_page(uuid,uuid)'],
  ].map(([file, name, signature]) => {
    const original = readFileSync(new URL(`../supabase/migrations/${file}`, import.meta.url), 'utf8');
    const body = original.match(new RegExp(`create (?:or replace )?function public\\.${name}\\([\\s\\S]*?\\$\\$([\\s\\S]*?)\\$\\$;`, 'i'))?.[1];
    if (!body) throw new Error(`Missing original ${name}`);
    return { signature, body_md5: createHash('md5').update(body.replace(/\s/g, '')).digest('hex') };
  });
  return `-- Approved SeaXX Dev ${approvedProject} only. D-049.
-- Rename exactly 8 imported demo personas; preserve every other existing name.
-- Replace 5 existing nickname defaults only; no grants, passwords or sessions.
begin isolation level repeatable read;
set local statement_timeout='30s';
set local lock_timeout='5s';
do $name_update$
declare
  targets constant jsonb := $targets$${JSON.stringify(targets)}$targets$::jsonb;
  expected_functions constant jsonb := '${JSON.stringify(functions)}'::jsonb;
  ids uuid[] := array(select (value->>'id')::uuid from jsonb_array_elements(targets));
  target jsonb;
  fn jsonb;
  rel text;
  fingerprint text;
  before_rows jsonb := '{}'::jsonb;
  after_rows jsonb := '{}'::jsonb;
  before_security jsonb;
  after_security jsonb;
  affected integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('${approvedBatch}',0));
  if (select count(*) from public.profiles where id=any(ids)) <> 8 then raise exception 'Expected exactly 8 seed profiles'; end if;
  for target in select value from jsonb_array_elements(targets) loop
    perform 1 from public.profiles p join auth.users u on u.id=p.id
      where p.id=(target->>'id')::uuid and p.display_name=target->>'old_name'
        and u.raw_user_meta_data->>'display_name'=target->>'old_name'
        and u.raw_app_meta_data->'seaxx_seed'->>'batch_id'='${approvedBatch}'
        and u.raw_app_meta_data->'seaxx_seed'->>'source_sha256'='${approvedPackSha256}'
        and coalesce(u.encrypted_password,'')='' and u.email_confirmed_at is null and u.banned_until>now()
        and not exists(select 1 from auth.identities i where i.user_id=u.id)
        and not exists(select 1 from auth.sessions s where s.user_id=u.id)
      for update of p,u;
    if not found then raise exception 'Seed identity/name changed or already renamed; stop and verify'; end if;
  end loop;
  for fn in select value from jsonb_array_elements(expected_functions) loop
    if not exists(select 1 from pg_proc where oid=to_regprocedure(fn->>'signature')
      and md5(regexp_replace(prosrc,'[[:space:]]','','g'))=fn->>'body_md5') then
      raise exception 'Existing function differs from reviewed source: %',fn->>'signature';
    end if;
  end loop;
  select jsonb_agg(to_jsonb(p)-'prosrc' order by oid) into before_security from pg_proc p
    where oid in(select to_regprocedure(value->>'signature') from jsonb_array_elements(expected_functions));
  -- Full row hashes stay internal; only expected nickname/timestamp fields are excluded.
  for rel in select schemaname||'.'||tablename from pg_tables where schemaname='public' and tablename<>'search_documents'
    union all select unnest(array['auth.users','auth.identities','auth.sessions','storage.objects']) loop
    if rel='public.profiles' then
      select md5(coalesce(string_agg((case when id=any(ids) then to_jsonb(r)-'display_name'-'updated_at' else to_jsonb(r) end)::text,'|' order by id),'')) into fingerprint from public.profiles r;
    elsif rel='auth.users' then
      select md5(coalesce(string_agg((case when id=any(ids) then (to_jsonb(r)-'raw_user_meta_data'-'updated_at')||jsonb_build_object('raw_user_meta_data',raw_user_meta_data-'display_name') else to_jsonb(r) end)::text,'|' order by id),'')) into fingerprint from auth.users r;
    else
      execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
    end if;
    before_rows := before_rows||jsonb_build_object(rel,fingerprint);
  end loop;
  execute $nickname_ddl$${migration}$nickname_ddl$;
  for target in select value from jsonb_array_elements(targets) loop
    update public.profiles set display_name=target->>'new_name' where id=(target->>'id')::uuid;
    get diagnostics affected=row_count;
    if affected<>1 then raise exception 'Profile rename did not update one row'; end if;
    update auth.users set raw_user_meta_data=jsonb_set(raw_user_meta_data,'{display_name}',to_jsonb(target->>'new_name')),updated_at=transaction_timestamp()
      where id=(target->>'id')::uuid;
    get diagnostics affected=row_count;
    if affected<>1 then raise exception 'Seed metadata rename did not update one row'; end if;
  end loop;
  select jsonb_agg(to_jsonb(p)-'prosrc' order by oid) into after_security from pg_proc p
    where oid in(select to_regprocedure(value->>'signature') from jsonb_array_elements(expected_functions));
  if after_security<>before_security then raise exception 'Function signature/security changed'; end if;
  for rel in select key from jsonb_each(before_rows) loop
    if rel='public.profiles' then
      select md5(coalesce(string_agg((case when id=any(ids) then to_jsonb(r)-'display_name'-'updated_at' else to_jsonb(r) end)::text,'|' order by id),'')) into fingerprint from public.profiles r;
    elsif rel='auth.users' then
      select md5(coalesce(string_agg((case when id=any(ids) then (to_jsonb(r)-'raw_user_meta_data'-'updated_at')||jsonb_build_object('raw_user_meta_data',raw_user_meta_data-'display_name') else to_jsonb(r) end)::text,'|' order by id),'')) into fingerprint from auth.users r;
    else
      execute format('select md5(coalesce(string_agg(to_jsonb(r)::text,''|'' order by to_jsonb(r)::text),'''')) from %s r',rel::regclass) into fingerprint;
    end if;
    after_rows := after_rows||jsonb_build_object(rel,fingerprint);
  end loop;
  if after_rows<>before_rows then raise exception 'Unrelated data changed; rolling back'; end if;
end;
$name_update$;
commit;
select jsonb_build_object('checked_at',now(),'batch_id','${approvedBatch}','default_name','xx',
  'renamed_profiles',(select jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name) order by p.id) from public.profiles p where p.id in(select (value->>'id')::uuid from jsonb_array_elements($ids$${JSON.stringify(targets)}$ids$::jsonb))),
  'profiles',(select count(*) from public.profiles),'posts',(select count(*) from public.posts)) as rename_receipt;
`;
}

if (typeof process !== 'undefined' && process.argv?.[1] === fileURLToPath(import.meta.url)) process.stdout.write(buildDefaultNameSql());
