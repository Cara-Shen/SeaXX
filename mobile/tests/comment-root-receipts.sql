-- Appended inside the existing rollback fixture after comment activation.
alter table public.profiles enable row level security;
create policy public_or_self on public.profiles for select using(is_public or id=auth.uid());
grant select on public.profiles,public.posts to anon,authenticated;
create temp table rows_before as select id,public.comment_visible(id) as visible from public.comments;
create temp table grants_before as select relname,relacl,relrowsecurity from pg_class where oid in('public.comments'::regclass,'public.comment_likes'::regclass,'public.comment_hides'::regclass,'public.comment_saves'::regclass,'public.comment_reports'::regclass);
-- APPLY_ROOT_RECEIPT_REPAIR
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
-- Actual legacy client pattern, including its nested profile projection.
insert into public.comments(id,post_id,author_id,body,status)
 values('94444444-4444-4444-8444-444444444444','51111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111','new root receipt','published')
 returning id,author_id,body,created_at,(select display_name from public.profiles where id=author_id) as display_name;
do $$ begin
 if not exists(select 1 from public.comments where id='94444444-4444-4444-8444-444444444444' and body='new root receipt') then raise exception 'Confirmed root missing'; end if;
 begin
  insert into public.comments(id,post_id,author_id,body,status) values('95555555-5555-4555-8555-555555555555','52222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','draft target','published') returning id;
  raise exception 'Unpublished post accepted';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.comments(id,post_id,author_id,body,status) values('96666666-6666-4666-8666-666666666666','51111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','wrong actor','published') returning id;
  raise exception 'Wrong actor accepted';
 exception when insufficient_privilege then null; end;
end $$;
-- The private actor's root still returns its own display name, but not to peers.
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
insert into public.comments(id,post_id,author_id,body,status)
 values('97777777-7777-4777-8777-777777777777','51111111-1111-4111-8111-111111111111','33333333-3333-4333-8333-333333333333','private-profile root','published') returning id;
reset role;
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$ begin
 if (select count(*) from public.comments where id in('94444444-4444-4444-8444-444444444444','97777777-7777-4777-8777-777777777777'))<>2 then raise exception 'Public comments lost'; end if;
 if exists(select 1 from jsonb_array_elements(public.read_post_comments('51111111-1111-4111-8111-111111111111'))r where r->>'display_name'='私密名字') then raise exception 'Private name leaked'; end if;
end $$;
reset role;
-- Existing published-root/reply moderation restrictions are unchanged.
insert into public.comments(id,post_id,author_id,parent_id,body,status) values('98888888-8888-4888-8888-888888888888','51111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111111','94444444-4444-4444-8444-444444444444','child','published');
update public.comments set status='archived' where id='94444444-4444-4444-8444-444444444444';
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
set local role authenticated;
do $$ begin
 if exists(select 1 from public.comments where id in('94444444-4444-4444-8444-444444444444','98888888-8888-4888-8888-888888888888')) then raise exception 'Owner leaked archived root/descendant'; end if;
end $$;
reset role;
do $$ begin
 if exists(select 1 from rows_before b where b.visible is distinct from public.comment_visible(b.id)) then raise exception 'Old visibility changed'; end if;
 if exists(select 1 from grants_before b join pg_class c using(relname) where b.relacl is distinct from c.relacl or b.relrowsecurity is distinct from c.relrowsecurity) then raise exception 'Existing grants/RLS widened'; end if;
end $$;
rollback;
\echo 'Root INSERT RETURNING / privacy / moderation / unchanged grants PASS (rolled back)'
