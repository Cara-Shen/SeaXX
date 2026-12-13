-- Read-only metadata verification. Does not list message bodies or recipients.
select jsonb_build_object('checked_at',now(),'project_ref','hvzsbfvbepvcmofinexr',
 'preference_rows',(select count(*) from public.chat_preferences),
 'rls',(select relrowsecurity from pg_class where oid='public.chat_preferences'::regclass),
 'anon_cannot_read',not has_table_privilege('anon','public.chat_preferences','SELECT'),
 'client_cannot_write',not has_table_privilege('authenticated','public.chat_preferences','INSERT,UPDATE,DELETE'),
 'helper_private',not has_function_privilege('authenticated','public.chat_inbox_rows()','EXECUTE'),
 'actor_can_manage',has_function_privilege('authenticated','public.chat_manage(text,uuid,text,bigint)','EXECUTE'),
 'anon_cannot_manage',not has_function_privilege('anon','public.chat_manage(text,uuid,text,bigint)','EXECUTE'),
 'dm_clear_filter',position('chat_cleared_seq' in pg_get_functiondef('public._dm_page(uuid,bigint)'::regprocedure))>0,
 'group_clear_filter',position('chat_cleared_seq' in pg_get_functiondef('public.event_group_snapshot(uuid,uuid,uuid)'::regprocedure))>0,
 'realtime',(select count(*)=1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='chat_preferences'),
 'direct_messages',(select count(*) from public.dm_messages),'group_messages',(select count(*) from public.event_group_messages)) verification;
