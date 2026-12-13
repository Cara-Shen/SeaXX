\set ON_ERROR_STOP on
-- BASE_FIXTURE
alter table public.posts add column content_type text default 'experience',add column created_at timestamptz default now(),add column updated_at timestamptz default now();
create table public.post_events(post_id uuid references public.posts,event_id uuid references public.events);
create table public.post_media(post_id uuid references public.posts,storage_path text primary key,poster_path text);
alter table public.post_media enable row level security;
create policy visible_media on public.post_media for select using(exists(select 1 from public.posts p where p.id=post_id));
grant select on public.post_media to anon,authenticated;
grant select on public.posts to anon;
alter table storage.objects add column bucket_id text,add column name text;
alter table storage.objects enable row level security;
alter table storage.buckets add column public boolean default false,add column updated_at timestamptz default now();
grant usage on schema storage to anon,authenticated;
grant select on storage.objects to anon,authenticated;
insert into storage.buckets(id,public) values('post-media',true),('other',false);
insert into public.post_media values('51111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222/51111111-1111-4111-8111-111111111111/cover.png',null);
insert into storage.objects(id,bucket_id,name) values
('81111111-1111-4111-8111-111111111111','post-media','22222222-2222-4222-8222-222222222222/51111111-1111-4111-8111-111111111111/cover.png'),
('82222222-2222-4222-8222-222222222222','post-media','22222222-2222-4222-8222-222222222222/unconfirmed.png'),
('83333333-3333-4333-8333-333333333333','other','hidden.png');
alter table public.topics add column label_zh text default '运营',add column label_en text default 'Operations';
create type public.search_document_kind as enum('post','organization','profile','tool','event');
create table public.search_documents(id uuid primary key default gen_random_uuid(),kind public.search_document_kind,post_id uuid references public.posts,title text,summary text,searchable_text text,topic_codes text[],facet_codes text[],is_public boolean,published_at timestamptz);
alter table public.search_documents enable row level security;
create policy visible_search on public.search_documents for select using(is_public);
grant select on public.search_documents to anon,authenticated;
-- SEARCH_FIXTURE
select public.refresh_post_search_document(id) from public.posts;
\ir ../supabase/migrations/202610120003_profile_social_counts.sql
\ir ../supabase/migrations/202610140001_post_save_counts.sql
insert into public.post_likes values('11111111-1111-4111-8111-111111111111','51111111-1111-4111-8111-111111111111',now());
insert into public.saved_items(id,profile_id,post_id) values(gen_random_uuid(),'11111111-1111-4111-8111-111111111111','51111111-1111-4111-8111-111111111111');
-- MEDIA_ACTIVATION
do $$ begin if not(select public from storage.buckets where id='post-media') then raise exception 'Compatibility phase changed bucket';end if;end $$;
-- CONTROLS_ACTIVATION
do $$ begin
 if (select public from storage.buckets where id='post-media') or(select count(*) from storage.objects)<>3 or exists(select 1 from public.post_owner_controls) then raise exception 'Activation preservation failed';end if;
 if has_table_privilege('authenticated','public.post_owner_controls','select') or has_table_privilege('authenticated','public.post_owner_controls','insert') or has_function_privilege('anon','public.owned_posts_version()','execute') then raise exception 'Owner access leaked';end if;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
set local role authenticated;
do $$ begin
 if(public.owned_posts_counts()->>'active')::int<>1 then raise exception 'Internal remote draft counted';end if;
 if not(public.owned_post_state('51111111-1111-4111-8111-111111111111')->>'manageable')::boolean then raise exception 'Own post unavailable';end if;
 if public.owned_post_state('53333333-3333-4333-8333-333333333333') is not null then raise exception 'Peer state leaked';end if;
 if(select count(*) from storage.objects)<>2 then raise exception 'Owner confirmed/orphan media access wrong';end if;
 perform public.change_owned_post('51111111-1111-4111-8111-111111111111','only_me',0);
 begin perform public.change_owned_post('51111111-1111-4111-8111-111111111111','archive',0);raise exception 'Stale operation accepted';exception when serialization_failure then null;end;
 begin update public.posts set status='published' where id='51111111-1111-4111-8111-111111111111';set constraints all immediate;raise exception 'Legacy direct publish bypassed privacy';exception when check_violation then null;end;
 begin perform public.publish_owned_post_mentions('51111111-1111-4111-8111-111111111111');raise exception 'Legacy RPC restored private post';exception when insufficient_privilege then null;end;
end $$;
set constraints all immediate;
set constraints all deferred;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$ begin
 if exists(select 1 from public.posts where id='51111111-1111-4111-8111-111111111111') or exists(select 1 from public.search_documents where post_id='51111111-1111-4111-8111-111111111111') or exists(select 1 from storage.objects) then raise exception 'Private text/search/image leaked';end if;
 if public.comment_visible('61111111-1111-4111-8111-111111111111') then raise exception 'Private post comment visible';end if;
 if(public.profile_social_counts('22222222-2222-4222-8222-222222222222')->>'received_likes')::int<>0 or(public.profile_received_saves('22222222-2222-4222-8222-222222222222')->>'received_saves')::int<>0 then raise exception 'Private aggregates visible';end if;
 begin perform public.change_owned_post('51111111-1111-4111-8111-111111111111','public',1);raise exception 'Peer changed state';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
select public.change_owned_post('51111111-1111-4111-8111-111111111111','archive',1);
select public.change_owned_post('51111111-1111-4111-8111-111111111111','trash',2);
do $$ begin if(select count(*) from public.owned_posts_page('trashed'))<>1 then raise exception 'Trash not retained';end if;end $$;
select public.change_owned_post('51111111-1111-4111-8111-111111111111','restore',3);
do $$ begin if public.owned_post_state('51111111-1111-4111-8111-111111111111')->>'visibility'<>'only_me' then raise exception 'Restore unexpectedly public';end if;end $$;
select public.edit_owned_post_managed('51111111-1111-4111-8111-111111111111','修改私有帖子标题','私有正文邀请[@同行](seaxx://person/77777777-7777-4777-8777-777777777777)',null,null,null,true,'私有封面');
set constraints all immediate;
set constraints all deferred;
reset role;
do $$ begin
 if exists(select 1 from public.post_mentions) or(select status from public.posts where id='51111111-1111-4111-8111-111111111111')<>'archived' or(select cover_text from public.posts where id='51111111-1111-4111-8111-111111111111')<>'私有封面' then raise exception 'Private edit exposed/notified/lost copy';end if;
 if(select count(*) from public.post_likes)<>1 or(select count(*) from public.saved_items)<>1 or(select count(*) from storage.objects)<>3 then raise exception 'Content/interaction physically deleted';end if;
end $$;
set local role authenticated;
select public.change_owned_post('51111111-1111-4111-8111-111111111111','public',4);
reset role;
do $$ begin if exists(select 1 from public.post_mentions) then raise exception 'Visibility backfilled old mentions';end if;end $$;
set local role authenticated;
select public.edit_owned_post_managed('51111111-1111-4111-8111-111111111111','修改公开帖子标题','邀请[@同行](seaxx://person/77777777-7777-4777-8777-777777777777) 新增[@甲](seaxx://person/11111111-1111-4111-8111-111111111111)');
reset role;
do $$ begin if(select count(*) from public.post_mentions)<>1 then raise exception 'New public mention missing';end if;end $$;
insert into public.posts(id,author_id,status,title,body) values('59111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','draft','初次私有发布测试','只给自己[@甲](seaxx://person/11111111-1111-4111-8111-111111111111)');
set local role authenticated;
select public.publish_owned_post_managed('59111111-1111-4111-8111-111111111111','only_me');
select public.publish_owned_post_managed('59111111-1111-4111-8111-111111111111','only_me');
reset role;
do $$ begin if(select count(*) from public.post_mentions)<>1 or(select status from public.posts where id='59111111-1111-4111-8111-111111111111')<>'archived' then raise exception 'Private publication not atomic/deduped';end if;end $$;
update public.posts set status='hidden' where id='51111111-1111-4111-8111-111111111111';
set local role authenticated;
do $$ begin
 begin perform public.change_owned_post('51111111-1111-4111-8111-111111111111','only_me',5);raise exception 'Moderation bypass';exception when insufficient_privilege then null;end;
 begin update public.posts set status='published' where id='51111111-1111-4111-8111-111111111111';set constraints all immediate;raise exception 'Direct moderation bypass';exception when insufficient_privilege then null;end;
end $$;
reset role;
insert into public.events values('99999999-9999-4999-8999-999999999999','22222222-2222-4222-8222-222222222222','published');
insert into public.posts(id,author_id,status,title,body,event_id,content_type) values('59999999-9999-4999-8999-999999999999','22222222-2222-4222-8222-222222222222','published','活动保持现有流程','活动介绍正文','99999999-9999-4999-8999-999999999999','event');
set local role authenticated;
do $$ begin begin perform public.change_owned_post('59999999-9999-4999-8999-999999999999','trash',0);raise exception 'Event changed';exception when insufficient_privilege then null;end;end $$;
reset role;
insert into public.posts(id,author_id,status,title,body) select md5('owner-page-'||n)::uuid,'22222222-2222-4222-8222-222222222222','published','本人列表分页测试','仅本机合成正文' from generate_series(1,35)n;
set local role authenticated;
do $$ declare first_ids text[];tail jsonb;begin
 select array_agg(r->>'postId') into first_ids from public.owned_posts_page('active')r;
 if cardinality(first_ids)<>30 then raise exception 'Page cap';end if;
 select r into tail from public.owned_posts_page('active')r offset 29 limit 1;
 if not exists(select 1 from public.owned_posts_page('active',(tail->>'createdAt')::timestamptz,(tail->>'postId')::uuid)) or exists(select 1 from public.owned_posts_page('active',(tail->>'createdAt')::timestamptz,(tail->>'postId')::uuid)r where r->>'postId'=any(first_ids)) then raise exception 'Tied paging duplicate/loss';end if;
end $$;
reset role;
set constraints all immediate;
-- REPLAY_CHECK
rollback;
\echo 'Owned posts local: preservation/replay, status invariant, private media/search/aggregates, atomic publish/edit, no backfill, restore/CAS, moderation/event boundaries and paging PASS (rolled back)'
