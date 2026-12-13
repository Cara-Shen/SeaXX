\set ON_ERROR_STOP on
-- Only an empty isolated local database. The complete fixture rolls back.
begin;
do $$ begin
  if to_regclass('public.posts') is not null or exists(select 1 from pg_namespace where nspname = 'auth') then raise exception 'Refusing application database'; end if;
end $$;
create role anon;
create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table public.profiles(id uuid primary key, status text, is_public boolean);
create table public.posts(id uuid primary key, author_id uuid references public.profiles, status text);
create table public.reports(id uuid primary key, reporter_id uuid not null references public.profiles, post_id uuid references public.posts, reason_code text not null, details text, status text not null default 'submitted', created_at timestamptz not null default now());
alter table public.reports enable row level security;
create policy own_reports on public.reports for select to authenticated using(reporter_id = auth.uid());
create policy legacy_insert on public.reports for insert to authenticated with check(reporter_id = auth.uid());
grant usage on schema public, auth to anon, authenticated;
grant select, insert on public.reports to authenticated;
insert into public.profiles values
 ('11111111-1111-4111-8111-111111111111','active',true),
 ('22222222-2222-4222-8222-222222222222','active',true),
 ('33333333-3333-4333-8333-333333333333','active',false),
 ('44444444-4444-4444-8444-444444444444','suspended',true);
insert into public.posts values
 ('51111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','published'),
 ('52222222-2222-4222-8222-222222222222','22222222-2222-4222-8222-222222222222','draft'),
 ('53333333-3333-4333-8333-333333333333','33333333-3333-4333-8333-333333333333','published'),
 ('54444444-4444-4444-8444-444444444444','44444444-4444-4444-8444-444444444444','published');
\ir ../supabase/migrations/202610110001_post_reports.sql
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
select public.post_reports_enabled();
select public.submit_post_report('51111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111','具体问题');
select public.submit_post_report('51111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111',' 具体问题 ');
do $$ begin
 if (select count(*) from public.reports) <> 1 then raise exception 'Retry duplicated report'; end if;
 if public.read_post_report('61111111-1111-4111-8111-111111111111')->>'details' <> '具体问题' then raise exception 'Receipt wrong'; end if;
 if public.read_post_report('69999999-9999-4999-8999-999999999999') is not null then raise exception 'Missing receipt fabricated'; end if;
 begin perform public.submit_post_report('51111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111','改变原因'); raise exception 'Changed retry accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.submit_post_report('52222222-2222-4222-8222-222222222222','61111111-1111-4111-8111-111111111111','具体问题'); raise exception 'Changed target accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.submit_post_report('51111111-1111-4111-8111-111111111111','62222222-2222-4222-8222-222222222222',' '); raise exception 'Blank reason accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.submit_post_report('51111111-1111-4111-8111-111111111111','62222222-2222-4222-8222-222222222222',repeat('字',501)); raise exception 'Long reason accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.submit_post_report('52222222-2222-4222-8222-222222222222','62222222-2222-4222-8222-222222222222','问题'); raise exception 'Draft accepted'; exception when insufficient_privilege then null; end;
 begin perform public.submit_post_report('53333333-3333-4333-8333-333333333333','62222222-2222-4222-8222-222222222222','问题'); raise exception 'Private author accepted'; exception when insufficient_privilege then null; end;
 begin perform public.submit_post_report('54444444-4444-4444-8444-444444444444','62222222-2222-4222-8222-222222222222','问题'); raise exception 'Inactive author accepted'; exception when insufficient_privilege then null; end;
 begin insert into public.reports(id,reporter_id,post_id,reason_code) values('62222222-2222-4222-8222-222222222222',auth.uid(),'51111111-1111-4111-8111-111111111111','bypass'); raise exception 'Direct write accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
do $$ begin
 if exists(select 1 from public.reports) or public.read_post_report('61111111-1111-4111-8111-111111111111') is not null then raise exception 'Author sees reporter'; end if;
 begin perform public.submit_post_report('51111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111','具体问题'); raise exception 'Other actor reused receipt'; exception when invalid_parameter_value then null; end;
end $$;
select set_config('request.jwt.claim.sub','44444444-4444-4444-8444-444444444444',true);
do $$ begin
 begin perform public.submit_post_report('51111111-1111-4111-8111-111111111111','62222222-2222-4222-8222-222222222222','问题'); raise exception 'Inactive reporter accepted'; exception when insufficient_privilege then null; end;
 begin perform public.read_post_report('61111111-1111-4111-8111-111111111111'); raise exception 'Inactive read accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Operator changes are fixture-only; retries must not rewrite manual status or public posts.
update public.reports set status='reviewing';
update public.posts set status='draft' where id='51111111-1111-4111-8111-111111111111';
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
do $$ begin
 if public.submit_post_report('51111111-1111-4111-8111-111111111111','61111111-1111-4111-8111-111111111111','具体问题')->>'status' <> 'reviewing' then raise exception 'Retry lost operator status'; end if;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 begin perform public.post_reports_enabled(); raise exception 'Anonymous capability'; exception when insufficient_privilege then null; end;
 begin perform public.read_post_report('61111111-1111-4111-8111-111111111111'); raise exception 'Anonymous receipt'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if has_table_privilege('authenticated','public.reports','insert') or has_function_privilege('anon','public.submit_post_report(uuid,uuid,text)','execute') then raise exception 'Overbroad grants'; end if;
 if (select count(*) from public.reports) <> 1 then raise exception 'Unexpected mutation'; end if;
 if (select status from public.posts where id='52222222-2222-4222-8222-222222222222') <> 'draft' then raise exception 'Report changed post'; end if;
end $$;
rollback;
\echo 'Post reports: explicit/private/bounded/idempotent, owner-only receipts, invalid targets/actors, direct-write denial and status preservation passed; rolled back.'
