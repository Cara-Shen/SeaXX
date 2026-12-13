-- Independent read-only verification after approved activation; never replay DDL.
select jsonb_build_object(
  'checked_at',now(),
  'version',public.post_search_version(),
  'functions',(select jsonb_agg(jsonb_build_object(
    'signature',p.oid::regprocedure::text,
    'source_md5',md5(p.prosrc),
    'exact_body',md5(p.prosrc)=case p.proname
      when 'post_search_version' then '517c1cf9ba4180a9241e01b661fe0502'
      when 'search_public_posts_v1' then '15b52667e340440c21fa19b972191166' end,
    'invoker',not p.prosecdef,
    'volatility',p.provolatile,
    'empty_search_path',p.proconfig=array['search_path=""'],
    'anon_execute',has_function_privilege('anon',p.oid,'execute'),
    'authenticated_execute',has_function_privilege('authenticated',p.oid,'execute'),
    'public_execute',exists(select 1 from aclexplode(p.proacl) a where a.grantee=0 and a.privilege_type='EXECUTE')
  ) order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in('post_search_version','search_public_posts_v1')),
  'profiles',(select count(*) from public.profiles),
  'posts',(select count(*) from public.posts),
  'comments',(select count(*) from public.comments),
  'saves',(select count(*) from public.saved_items),
  'files',(select count(*) from storage.objects)
) as search_verification;
