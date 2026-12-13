-- Read-only; no interaction, login/session or data mutation.
select current_database() database_name,now() checked_at,
 to_regclass('public.chat_preferences') preferences,
 to_regprocedure('public.chat_inbox(text,jsonb)') inbox,
 (select count(*) from public.profiles) profiles,
 (select count(*) from public.dm_threads) direct_threads,
 (select count(*) from public.dm_messages) direct_messages,
 (select count(*) from public.event_group_messages) group_messages;
