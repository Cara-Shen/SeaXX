-- Aggregate social statistics only. Never expose follower/liker identities,
-- private saves, drafts or contact information through this endpoint.
create index profile_follows_by_following on public.profile_follows(following_id);

create function public.profile_social_counts(p_profile_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'following', (select count(*) from public.profile_follows f where f.follower_id=p.id),
    'followers', (select count(*) from public.profile_follows f where f.following_id=p.id),
    'received_likes', (select count(*) from public.post_likes l join public.posts n on n.id=l.post_id
      where n.author_id=p.id and n.status='published')
  )
  from public.profiles p
  where p.id=p_profile_id and p.status='active' and (p.is_public or p.id=auth.uid());
$$;
revoke all on function public.profile_social_counts(uuid) from public, anon, authenticated;
grant execute on function public.profile_social_counts(uuid) to anon, authenticated;
comment on function public.profile_social_counts(uuid) is 'Visible profile totals only: current follow edges and likes on published authored posts. No rosters, saved activity or historical engagement.';
