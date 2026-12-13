-- Read-only. No nextval(), registration, session change or private profile list.
begin read only;
select jsonb_build_object('checked_at',now(),'project_ref','hvzsbfvbepvcmofinexr',
 'profiles',(select count(*) from public.profiles),
 'numbered',(select count(account_number) from public.profiles),
 'unique_numbers',(select count(distinct account_number) from public.profiles),
 'valid_numbers',(select count(*) from public.profiles where account_number ~ '^[0-9]{7}$' and account_number<>'0000000'),
 'seed_numbers_match',(select count(*) from public.profiles p join auth.users u on u.id=p.id
   where u.raw_app_meta_data->'seaxx_seed'->>'batch_id'='seaxx-cold-start-20261012-v1' and p.display_name='xx_'||p.account_number),
 'enabled_profile_triggers',(select count(*) from pg_trigger where tgrelid='public.profiles'::regclass
   and tgname in('profiles_set_updated_at','profiles_sync_search','profiles_assign_account_number') and tgenabled='O'),
 'client_cannot_edit',not has_column_privilege('authenticated','public.profiles','account_number','UPDATE'),
 'client_cannot_allocate',not has_sequence_privilege('authenticated','public.profile_account_number_seq','USAGE')
   and not has_sequence_privilege('anon','public.profile_account_number_seq','USAGE'),
 'helper_private',not has_function_privilege('anon','public.assign_profile_account_number()','EXECUTE')
   and not has_function_privilege('authenticated','public.assign_profile_account_number()','EXECUTE'),
 'capability_enabled',public.account_numbers_enabled(),
 'anonymous_can_preflight',has_function_privilege('anon','public.account_numbers_enabled()','EXECUTE'),
 'last_number',(select last_value from public.profile_account_number_seq),
 'noncycling_sequence',(select not cycle and max_value=9999999 from pg_sequences where schemaname='public' and sequencename='profile_account_number_seq')
) as verification;
rollback;
