-- Read-only independent metadata checks after exact approved activation.
select jsonb_build_object(
  'checked_at',now(),
  'functions',(select jsonb_agg(jsonb_build_object(
    'signature',p.oid::regprocedure::text,'source_md5',md5(p.prosrc),
    'exact_body',md5(p.prosrc)=case p.proname when 'post_cover_text_enabled' then '36788f88936cdaeac7d5e519c67d3b33' else '6da151cf8179732fe8be26d369db563d' end,
    'invoker',not p.prosecdef,'empty_search_path',p.proconfig=array['search_path=""'],
    'anon_execute',has_function_privilege('anon',p.oid,'execute'),
    'authenticated_execute',has_function_privilege('authenticated',p.oid,'execute'),
    'public_execute',exists(select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x where x.grantee=0 and x.privilege_type='EXECUTE')
  ) order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in('post_cover_text_enabled','edit_owned_post_cover_text')),
  'column_nullable',(select not attnotnull from pg_attribute where attrelid='public.posts'::regclass and attname='cover_text' and not attisdropped),
  'constraint',(select pg_get_constraintdef(oid) from pg_constraint where conrelid='public.posts'::regclass and conname='posts_cover_text_check'),
  'posts',(select count(*) from public.posts),
  'custom_copy_rows',(select count(*) from public.posts where cover_text is not null),
  'profiles',(select count(*) from public.profiles),
  'comments',(select count(*) from public.comments),
  'saves',(select count(*) from public.saved_items),
  'files',(select count(*) from storage.objects)
) as cover_text_verification;
