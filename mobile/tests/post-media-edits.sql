-- Appended to the existing isolated owned-post fixture before its rollback.
reset role;
set constraints all deferred;
alter table public.post_media add column media_kind text default 'image',add column mime_type text default 'image/png',add column width integer,add column height integer,add column sort_order smallint default 0,add column alt_text text;
alter table public.post_media add unique(post_id,sort_order);
alter table storage.objects add column metadata jsonb default '{"mimetype":"image/png"}';
create function public.media_edit_fixture_touch() returns trigger language plpgsql as $$begin new.updated_at:=clock_timestamp();return new;end $$;
create trigger media_edit_fixture_touch before update on public.posts for each row execute function public.media_edit_fixture_touch();
insert into public.posts(id,author_id,status,title,body,primary_topic_code,published_at) values('98111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','published','本机图片编辑','原始正文','operations',now());
insert into storage.objects(id,bucket_id,name) values
('98222222-2222-4222-8222-222222222222','post-media','22222222-2222-4222-8222-222222222222/98111111-1111-4111-8111-111111111111/first.png'),
('98333333-3333-4333-8333-333333333333','post-media','22222222-2222-4222-8222-222222222222/98111111-1111-4111-8111-111111111111/second.png');
\ir ../supabase/migrations/202611170001_post_media_edits.sql
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
set local role authenticated;
do $$declare revision timestamptz;media jsonb;begin
 select updated_at into revision from public.posts where id='98111111-1111-4111-8111-111111111111';
 media:='[{"storage_path":"22222222-2222-4222-8222-222222222222/98111111-1111-4111-8111-111111111111/first.png","mime_type":"image/png","width":600,"height":800},{"storage_path":"22222222-2222-4222-8222-222222222222/98111111-1111-4111-8111-111111111111/second.png","mime_type":"image/png","width":1000,"height":600}]';
 perform public.edit_owned_post_media('98111111-1111-4111-8111-111111111111',revision,'本机修改标题','本机修改正文',media);
 if (select count(*) from public.post_media where post_id='98111111-1111-4111-8111-111111111111')<>2 or (select width from public.post_media where post_id='98111111-1111-4111-8111-111111111111' and sort_order=0)<>600 then raise exception 'Media order/count';end if;
 begin perform public.edit_owned_post_media('98111111-1111-4111-8111-111111111111',revision,'不能覆盖新稿','不能覆盖',media);raise exception 'Stale revision accepted';exception when serialization_failure then null;end;
 select updated_at into revision from public.posts where id='98111111-1111-4111-8111-111111111111';
 begin perform public.edit_owned_post_media('98111111-1111-4111-8111-111111111111',revision,'不应保存标题','不应保存',media||jsonb_build_array(media->0));raise exception 'Duplicate media accepted';exception when invalid_parameter_value then null;end;
 begin perform public.edit_owned_post_media('98111111-1111-4111-8111-111111111111',revision,'不应保存标题','不应保存',jsonb_set(media,'{0,storage_path}','"11111111-1111-4111-8111-111111111111/98111111-1111-4111-8111-111111111111/first.png"'));raise exception 'Foreign image accepted';exception when insufficient_privilege then null;end;
 begin perform public.edit_owned_post_media('98111111-1111-4111-8111-111111111111',revision,'不应保存标题','不应保存',jsonb_set(media,'{0,storage_path}','"22222222-2222-4222-8222-222222222222/98111111-1111-4111-8111-111111111111/missing.png"'));raise exception 'Missing image accepted';exception when insufficient_privilege then null;end;
 if(select title from public.posts where id='98111111-1111-4111-8111-111111111111')<>'本机修改标题' then raise exception 'Failed request partially edited text';end if;
 perform public.change_owned_post('98111111-1111-4111-8111-111111111111','only_me',0);
 select updated_at into revision from public.posts where id='98111111-1111-4111-8111-111111111111';
 perform public.edit_owned_post_media('98111111-1111-4111-8111-111111111111',revision,'私密图片编辑','仍然私密',jsonb_build_array(media->1,media->0));
 if(public.owned_post_state('98111111-1111-4111-8111-111111111111')->>'visibility')<>'only_me' then raise exception 'Image save published private post';end if;
end $$;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
do $$begin
 begin perform public.edit_owned_post_media('98111111-1111-4111-8111-111111111111',now(),'不能编辑他人','不能编辑','[]');raise exception 'Peer edited post';exception when insufficient_privilege then null;end;
 if exists(select 1 from public.posts where id='98111111-1111-4111-8111-111111111111') or exists(select 1 from storage.objects where name like '%98111111%') then raise exception 'Private media leaked';end if;
end $$;
reset role;
do $$begin
 if (select count(*) from storage.objects where name like '%98111111%')<>2 then raise exception 'File deleted';end if;
 if has_function_privilege('anon','public.edit_owned_post_media(uuid,timestamptz,text,text,jsonb,text,uuid[],text[],boolean,text)','execute') then raise exception 'Anonymous edit grant';end if;
end $$;
\echo 'Post media edits: atomic order/text, stale revision, duplicate/foreign/missing rejection, private-state preservation, peer isolation, retained files PASS'
