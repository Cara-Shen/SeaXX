-- Independent read-only metadata/count check after separately approved activation.
begin read only;
select jsonb_build_object(
  'checked_at',now(),'version',public.post_mentions_version(),
  'functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'signature',pg_get_function_identity_arguments(p.oid),'source_md5',md5(p.prosrc),'exact_body',md5(p.prosrc)=case p.proname
    when 'post_mentions_version' then 'fae8102ecc2272b53b34d9606ae40ba0'
    when 'post_person_mentions' then '2d05fae5845021c055a0f420f8478bdd'
    when 'record_post_mentions' then 'ea984bcfdad1faa3755ecc8de94c2562'
    when 'post_mention_candidates' then 'ed9dc10d6c9f16ede5bc19fa882ebfd6'
    when 'publish_owned_post_mentions' then 'b101a4d951a892be191c083fc68aaf27'
    when 'edit_owned_post_mentions' then '455c5fdeae069b0ea0b3e6c6a4bef89b'
    when 'post_mention_activity_rows' then 'cfed6ffaaf994a4ab98972d8143774a7'
    when 'activity_inbox_v2' then '38f5b7d11b96c379302232f55b09f2d0'
    when 'activity_inbox_summary_v2' then '12562a33c2d51aa5862e79ce52eae1f8' end,'definer',p.prosecdef,'empty_path',p.proconfig@>array['search_path=""'],
    'anon',has_function_privilege('anon',p.oid,'execute'),'authenticated',has_function_privilege('authenticated',p.oid,'execute'),
    'public',exists(select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE')) order by p.proname)
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in('post_mentions_version','post_person_mentions','record_post_mentions','post_mention_candidates','publish_owned_post_mentions','edit_owned_post_mentions','post_mention_activity_rows','activity_inbox_v2','activity_inbox_summary_v2')),
  'mentions_rls',(select relrowsecurity from pg_class where oid='public.post_mentions'::regclass),
  'raw_client_acl',(select count(*) from pg_class c cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a where c.oid='public.post_mentions'::regclass and a.grantee in(0,'anon'::regrole::oid,'authenticated'::regrole::oid)),
  'counts',jsonb_build_object('profiles',(select count(*) from public.profiles),'posts',(select count(*) from public.posts),'comments',(select count(*) from public.comments),'saves',(select count(*) from public.saved_items),'storage_files',(select count(*) from storage.objects),'mentions',(select count(*) from public.post_mentions))
);
rollback;
