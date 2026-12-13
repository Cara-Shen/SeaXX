-- Read-only after approved activation; no impersonation or activity writes.
begin read only;
select jsonb_build_object(
 'checked_at',now(),
 'functions',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname in('activity_inbox_rows','activity_inbox','activity_inbox_summary')
   and p.prosecdef and p.provolatile='s' and array_to_string(p.proconfig,',') like '%search_path%'),
 'authenticated_feed',has_function_privilege('authenticated','public.activity_inbox(text,timestamptz,text)','EXECUTE'),
 'authenticated_summary',has_function_privilege('authenticated','public.activity_inbox_summary()','EXECUTE'),
 'helper_private',not has_function_privilege('authenticated','public.activity_inbox_rows()','EXECUTE'),
 'anon_denied',not has_function_privilege('anon','public.activity_inbox(text,timestamptz,text)','EXECUTE')
   and not has_function_privilege('anon','public.activity_inbox_summary()','EXECUTE'),
 'public_denied',not exists(select 1 from pg_proc p, lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
   where p.oid in('public.activity_inbox_rows()'::regprocedure,'public.activity_inbox(text,timestamptz,text)'::regprocedure,'public.activity_inbox_summary()'::regprocedure)
   and a.grantee=0 and a.privilege_type='EXECUTE'),
 'profiles',(select count(*) from public.profiles), 'posts',(select count(*) from public.posts), 'messages',(select count(*) from public.dm_messages)
) as verification;
rollback;
