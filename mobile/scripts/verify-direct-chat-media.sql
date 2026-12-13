-- Read-only verification after separately approved activation. No real media/send.
begin read only;
select jsonb_build_object(
 'bucket',(select jsonb_build_object('private',not public,'limit',file_size_limit,'types',allowed_mime_types) from storage.buckets where id='direct-message-images'),
 'trigger',(select count(*) from pg_trigger where tgrelid='public.dm_messages'::regclass and tgname='validate_direct_image_message' and tgenabled='O'),
 'anon_media_rpc',has_function_privilege('anon','public.dm_media_enabled()','EXECUTE'),
 'anon_relation_rpc',has_function_privilege('anon','public.dm_relationship(uuid)','EXECUTE'),
 'client_trigger_rpc',has_function_privilege('authenticated','public.validate_direct_image_message()','EXECUTE'),
 'client_message_insert',has_table_privilege('authenticated','public.dm_messages','INSERT'),
 'new_bucket_files',(select count(*) from storage.objects where bucket_id='direct-message-images'),
 'functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'definer',p.prosecdef,'config',p.proconfig)) from pg_proc p where p.oid in('public.dm_media_enabled()'::regprocedure,'public.dm_relationship(uuid)'::regprocedure,'public.validate_direct_image_message()'::regprocedure)),
 'storage_policies',(select jsonb_agg(jsonb_build_object('name',policyname,'command',cmd,'roles',roles,'qual',qual,'check',with_check)) from pg_policies where schemaname='storage' and tablename='objects')
) as permissions;
select set_config('request.jwt.claim.sub','ec120000-0000-4000-8000-000000000001',true);
set local role authenticated;
select jsonb_build_object('media_enabled',public.dm_media_enabled(),'pair_only',public.dm_relationship('ec120000-0000-4000-8000-000000000002'),'visible_new_images',(select count(*) from storage.objects where bucket_id='direct-message-images')) as actor_read;
reset role;
rollback;
