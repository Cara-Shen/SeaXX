-- SeaXX Dev only: transaction-scoped QA check; no post changes are committed.
begin;
set local role authenticated;
set local "request.jwt.claim.sub" = '21965636-da08-4f82-b9e6-486fc050fcaf';
set local "request.jwt.claims" = '{"sub":"21965636-da08-4f82-b9e6-486fc050fcaf","role":"authenticated"}';
do $$
declare
  original public.posts%rowtype;
  next_topic text;
  next_tag public.tags%rowtype;
begin
  select * into strict original from public.posts
  where id = 'af502ce3-605e-4a7a-8885-70d9f2a79ba2' and author_id = auth.uid();
  select code into strict next_topic from public.topics
  where is_active and code <> original.primary_topic_code order by code limit 1;
  select * into strict next_tag from public.tags where is_active order by slug limit 1;
  perform public.edit_owned_post(original.id, '联合保存事务验证', original.body || E'\n联合保存事务验证', next_topic, array[next_tag.id]);
  if not exists (select 1 from public.posts where id = original.id
    and title = '联合保存事务验证' and body = original.body || E'\n联合保存事务验证' and primary_topic_code = next_topic)
    or not exists (select 1 from public.post_tags where post_id = original.id and tag_id = next_tag.id)
    or not exists (select 1 from public.search_documents where post_id = original.id
      and title = '联合保存事务验证' and topic_codes = array[next_topic]
      and facet_codes = array[next_tag.slug] and searchable_text like '%联合保存事务验证%') then
    raise exception 'Owned post / taxonomy / search synchronization check failed';
  end if;
end;
$$;
rollback;
select 'QA transaction passed; all post changes rolled back' as verification,
  not p.prosecdef as respects_caller_rls,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_allowed,
  not has_function_privilege('anon', p.oid, 'EXECUTE') as anonymous_denied
from pg_proc p where p.oid = 'public.edit_owned_post(uuid,text,text,text,uuid[])'::regprocedure;
