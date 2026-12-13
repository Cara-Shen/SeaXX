-- SeaXX Dev hvzsbfvbepvcmofinexr: approved read-only verification, no writes.
begin read only;
select set_config('seaxx.qa.permissions',jsonb_build_object(
 'project','hvzsbfvbepvcmofinexr',
 'new_tables_with_rls',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in('comment_likes','comment_hides','comment_saves','comment_reports') and c.relrowsecurity),
 'raw_write_grants',(select count(*) from (values('comment_likes'),('comment_hides'),('comment_saves'),('comment_reports'))t(name) where has_table_privilege('authenticated','public.'||name,'INSERT,UPDATE,DELETE') or has_table_privilege('anon','public.'||name,'SELECT,INSERT,UPDATE,DELETE')),
 'raw_save_anon_read',has_table_privilege('anon','public.saved_items','SELECT'),
 'private_rpc_anon_execute',(select count(*) from (values('set_comment_interaction(uuid,text,boolean)'),('submit_comment_reply(uuid,uuid,uuid,text)'),('read_comment_reply(uuid)'),('comment_reports_enabled()'),('submit_comment_report(uuid,uuid,text)'),('read_comment_report(uuid)'),('read_saved_comments(timestamptz,uuid)'))t(name) where has_function_privilege('anon','public.'||name,'EXECUTE')),
 'private_rpc_actor_execute',(select count(*) from (values('set_comment_interaction(uuid,text,boolean)'),('submit_comment_reply(uuid,uuid,uuid,text)'),('read_comment_reply(uuid)'),('comment_reports_enabled()'),('submit_comment_report(uuid,uuid,text)'),('read_comment_report(uuid)'),('read_saved_comments(timestamptz,uuid)'))t(name) where has_function_privilege('authenticated','public.'||name,'EXECUTE')),
 'new_comment_rows',(select count(*) from public.comment_likes)+(select count(*) from public.comment_hides)+(select count(*) from public.comment_saves)+(select count(*) from public.comment_reports),
 'profiles',(select count(*) from public.profiles),'posts',(select count(*) from public.posts),'comments',(select count(*) from public.comments),'saves',(select count(*) from public.saved_items)
)::text,true);
select set_config('seaxx.qa_author',(select author_id::text from public.posts where id='ec124000-0000-4000-8000-000000000024'),true),
 set_config('seaxx.qa_actor',(select s.profile_id::text from public.saved_items s join public.profiles p on p.id=s.profile_id where p.status='active' limit 1),true),
 set_config('seaxx.qa_private',coalesce((select id::text from public.profiles where status='active' and not is_public limit 1),''),true);
set local role anon;
select set_config('seaxx.qa.anonymous',jsonb_build_object('role','anon',
 'save_count',(select save_count from public.post_save_counts(array['ec124000-0000-4000-8000-000000000024'::uuid])),
 'author_social',public.profile_social_counts(current_setting('seaxx.qa_author')::uuid),
 'author_saves',public.profile_received_saves(current_setting('seaxx.qa_author')::uuid),
 'comments_visible',jsonb_array_length(public.read_post_comments('ec124000-0000-4000-8000-000000000024')),
 'no_private_comment_flags',not exists(select 1 from jsonb_array_elements(public.read_comment_engagement('ec124000-0000-4000-8000-000000000024'))r where (r->>'liked')::boolean or (r->>'hidden')::boolean or (r->>'saved')::boolean),
 'private_profile_hidden',case when current_setting('seaxx.qa_private')='' then null else public.profile_received_saves(current_setting('seaxx.qa_private')::uuid) is null and public.profile_social_counts(current_setting('seaxx.qa_private')::uuid) is null end
)::text,true);
reset role;
select set_config('request.jwt.claim.sub',current_setting('seaxx.qa_actor'),true);
set local role authenticated;
select jsonb_build_object('role','authenticated',
 'permissions',current_setting('seaxx.qa.permissions')::jsonb,
 'anonymous',current_setting('seaxx.qa.anonymous')::jsonb,
 'saved_comment_list',jsonb_array_length(public.read_saved_comments()),
 'report_capability',public.comment_reports_enabled(),
 'own_saved_posts',(select count(*) from public.saved_items),
 'own_social',public.profile_social_counts(auth.uid()),
 'own_received_saves',public.profile_received_saves(auth.uid()),
 'comment_rows_visible',(select count(*) from public.comment_likes)+(select count(*) from public.comment_hides)+(select count(*) from public.comment_saves)+(select count(*) from public.comment_reports)
) as authenticated_verification;
reset role;
rollback;
