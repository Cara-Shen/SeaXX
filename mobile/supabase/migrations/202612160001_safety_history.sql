-- Keep the original two-column block RPC for installed clients. Never open profile reads.
create function public.read_my_block_details()
returns table(profile_id uuid, display_name text, account_number text, avatar_path text)
language sql stable security definer set search_path='' as $$
  -- Keep the same rows and names as read_my_blocks. Only the extra details are conditional.
  select b.target_id,p.display_name,details.account_number,details.avatar_path
  from public.dm_blocks b
  join public.profiles p on p.id=b.target_id
  join public.profiles me on me.id=b.blocker_id and me.deleted_at is null
  left join lateral (
    select p.account_number,p.avatar_path
    where me.status='active' and p.is_public and p.status='active' and p.deleted_at is null
      and not exists(select from public.dm_blocks other where other.blocker_id=b.target_id and other.target_id=b.blocker_id)
  ) details on true
  where b.blocker_id=auth.uid()
  order by b.created_at desc,b.target_id
$$;
revoke all on function public.read_my_block_details() from public,anon;
grant execute on function public.read_my_block_details() to authenticated;

-- Sign only a current public profile photo, never an old upload or another bucket.
create policy "current public avatars in my block list" on storage.objects for select to authenticated
using (bucket_id='profile-avatars' and name in (
  select b.avatar_path from public.read_my_block_details() b
  where b.avatar_path like b.profile_id::text || '/%'
));

-- Resolve labels at read time. Return no comment/message bodies, snapshots or contact details.
create or replace function public.read_my_report_details() returns table(kind text, report_id uuid, status text, created_at timestamptz, reason text, subject text)
language sql stable security definer set search_path='' as $$
  select * from (
    select case when r.post_id is null then 'profile' else 'post' end,r.id,r.status,r.created_at,r.details,
      coalesce(case when r.post_id is not null and p.id is not null then nullif(btrim(post.title),'')
                    when r.post_id is null then p.display_name || ' · ' || p.account_number end,
               left(coalesce(r.post_id,r.reported_profile_id)::text,8))
      from public.reports r
      left join public.posts post on post.id=r.post_id and post.status='published' and post.published_at<=now()
      left join public.profiles p on p.id=case when r.post_id is null then r.reported_profile_id else post.author_id end
        and p.status='active' and p.is_public and not public.viewer_blocks(p.id)
      where r.reporter_id=auth.uid() and (r.post_id is not null or r.reported_profile_id is not null)
    union all select 'comment',r.id,r.status,r.created_at,r.details,
      coalesce('《'||nullif(btrim(p.title),'')||'》下的评论',left(r.comment_id::text,8))
      from public.comment_reports r
      left join public.posts p on p.id=r.post_id and p.status='published' and p.published_at<=now()
        and public.viewer_can_read_post(p.id)
      where r.reporter_id=auth.uid()
    union all select case when r.message_id is null then 'conversation' else 'direct' end,
      r.id,r.status,r.created_at,r.reason,
      coalesce(p.display_name || ' · ' || p.account_number,left(coalesce(r.message_id,r.thread_id)::text,8))
      from public.dm_reports r
      join public.dm_threads t on t.id=r.thread_id and auth.uid() in (t.person_a,t.person_b)
      left join public.profiles p on p.id=case when t.person_a=auth.uid() then t.person_b else t.person_a end
        and p.status='active' and p.is_public and p.deleted_at is null and not public.viewer_blocks(p.id)
        and not exists(select from public.dm_blocks b where b.blocker_id=p.id and b.target_id=auth.uid())
      where r.reporter_id=auth.uid()
    union all select case when r.message_id is null then 'group' else 'group_message' end,
      r.id,r.status,r.created_at,r.reason,
      coalesce(nullif(btrim(e.title),''),left(coalesce(r.message_id,r.event_id)::text,8))
      from public.event_group_reports r
      left join public.events e on e.id=r.event_id and e.status='published' and not public.viewer_blocks(e.created_by)
        and exists(select from public.event_group_members m join public.profiles me on me.id=m.profile_id
          where m.event_id=e.id and m.profile_id=auth.uid() and m.status='active' and me.status='active')
      where r.reporter_id=auth.uid()
  ) receipts order by created_at desc,id desc
$$;
revoke all on function public.read_my_report_details() from public,anon;
grant execute on function public.read_my_report_details() to authenticated;
