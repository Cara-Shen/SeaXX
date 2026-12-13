-- Public aggregates only; saved_items rows and each user's saved collection
-- remain private. No existing data, RLS policies or direct grants are changed.
create index saved_items_by_post on public.saved_items(post_id) where post_id is not null;

create function public.post_save_counts(p_post_ids uuid[])
returns table(post_id uuid, save_count bigint)
language sql stable security definer set search_path='' as $$
  select n.id, count(s.id) from public.posts n
  join public.profiles a on a.id=n.author_id and a.status='active' and a.is_public
  left join public.saved_items s on s.post_id=n.id
  where n.status='published' and n.id=any(p_post_ids[1:100])
  group by n.id;
$$;

create function public.profile_received_saves(p_profile_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('received_saves', (
    select count(*) from public.saved_items s join public.posts n on n.id=s.post_id
    where n.author_id=p.id and n.status='published'
  )) from public.profiles p
  where p.id=p_profile_id and p.status='active' and (p.is_public or p.id=auth.uid());
$$;
revoke all on function public.post_save_counts(uuid[]), public.profile_received_saves(uuid) from public, anon, authenticated;
grant execute on function public.post_save_counts(uuid[]), public.profile_received_saves(uuid) to anon, authenticated;
comment on function public.post_save_counts(uuid[]) is 'Current unique saves per visible published post, no saver identities. Missing/non-visible posts omitted.';
comment on function public.profile_received_saves(uuid) is 'Saves received by published authored posts, not own saved collection or comment saves. Private target owner-only.';
