// Exact-scope Dev display-name correction. Generates SQL only; never connects.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { approvedBatch, approvedProject, approvedPackSha256, buildColdStartSql } from './cold-start-sql.mjs';

export function buildSeedNumberedNameSql() {
  const pack = JSON.parse(readFileSync(new URL('../content/cold-start-20261012.json', import.meta.url), 'utf8'));
  buildColdStartSql(pack); // Seal/ID validation only, not the historical import.
  const targets = pack.personas.map((p, i) => ({
    id: p.id,
    old_name: `xx·示例${String(i + 1).padStart(2, '0')}`,
    new_name: `xx_${String(i + 1).padStart(7, '0')}`,
  }));
  return `-- Approved SeaXX Dev ${approvedProject} only. D-050.
-- Change exactly eight display names and matching Auth display-name metadata.
-- No function, schema, permission, credential, session or post changes.
begin isolation level repeatable read;
set local statement_timeout='30s';
set local lock_timeout='5s';
do $numbered_names$
declare
  targets constant jsonb := $targets$${JSON.stringify(targets)}$targets$::jsonb;
  ids uuid[] := array(select (value->>'id')::uuid from jsonb_array_elements(targets));
  target jsonb;
  rel text;
  fingerprint text;
  before_rows jsonb := '{}'::jsonb;
  after_rows jsonb := '{}'::jsonb;
  before_functions jsonb;
  after_functions jsonb;
  affected integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('${approvedBatch}',0));
  if (select count(*) from public.profiles where id=any(ids))<>8 then raise exception 'Expected exactly 8 seed profiles'; end if;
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
    if not found then raise exception 'Seed identity/name changed or already numbered; stop and verify'; end if;
    if exists(select 1 from public.profiles where display_name=target->>'new_name') then
      raise exception 'Numbered display name already exists; stop and verify';
    end if;
  end loop;
  select jsonb_agg(to_jsonb(p) order by p.oid) into before_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';
  -- Derived search rows may refresh. Every other row/field must remain identical,
  -- excluding only these eight names and their trigger-maintained timestamps.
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
  for target in select value from jsonb_array_elements(targets) loop
    update public.profiles set display_name=target->>'new_name' where id=(target->>'id')::uuid;
    get diagnostics affected=row_count;
    if affected<>1 then raise exception 'Profile rename did not update one row'; end if;
    update auth.users set raw_user_meta_data=jsonb_set(raw_user_meta_data,'{display_name}',to_jsonb(target->>'new_name')),updated_at=transaction_timestamp()
      where id=(target->>'id')::uuid;
    get diagnostics affected=row_count;
    if affected<>1 then raise exception 'Seed metadata rename did not update one row'; end if;
    if not exists(select 1 from public.profiles p join auth.users u on u.id=p.id where p.id=(target->>'id')::uuid
      and p.display_name=target->>'new_name' and u.raw_user_meta_data->>'display_name'=target->>'new_name') then
      raise exception 'Display-name confirmation mismatch';
    end if;
  end loop;
  select jsonb_agg(to_jsonb(p) order by p.oid) into after_functions from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public';
  if after_functions is distinct from before_functions then raise exception 'Function content/security changed'; end if;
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
  if after_rows is distinct from before_rows then raise exception 'Unrelated data changed; rolling back'; end if;
end;
$numbered_names$;
commit;
select jsonb_build_object('checked_at',now(),'batch_id','${approvedBatch}',
  'renamed_profiles',(select jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name) order by p.id) from public.profiles p where p.id in(select (value->>'id')::uuid from jsonb_array_elements($ids$${JSON.stringify(targets)}$ids$::jsonb))),
  'profiles',(select count(*) from public.profiles),'posts',(select count(*) from public.posts)) as numbered_name_receipt;
`;
}

if (typeof process !== 'undefined' && process.argv?.[1] === fileURLToPath(import.meta.url)) process.stdout.write(buildSeedNumberedNameSql());
