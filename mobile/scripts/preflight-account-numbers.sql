-- Read-only metadata/counts; no actual registration, credential or private row content.
begin read only;
select jsonb_build_object('project_ref','hvzsbfvbepvcmofinexr','checked_at',now(),
 'profiles',(select count(*) from public.profiles),'posts',(select count(*) from public.posts),
 'number_column_exists',exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='account_number'),
 'number_sequence_exists',to_regclass('public.profile_account_number_seq') is not null,
 'number_capability_exists',to_regprocedure('public.account_numbers_enabled()') is not null,
 'enabled_metadata_triggers',(select count(*) from pg_trigger where tgrelid='public.profiles'::regclass
   and tgname in('profiles_set_updated_at','profiles_sync_search') and tgenabled='O' and not tgisinternal),
 'signup_body_hash',(select md5(regexp_replace(prosrc,'[[:space:]]','','g')) from pg_proc where oid='public.handle_new_user()'::regprocedure),
 'seed_profiles',(select count(*) from public.profiles p join auth.users u on u.id=p.id
   where u.raw_app_meta_data->'seaxx_seed'->>'batch_id'='seaxx-cold-start-20261012-v1')
) as preflight;
rollback;
