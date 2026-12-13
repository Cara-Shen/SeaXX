-- Repair legacy INSERT ... RETURNING for the author's own new root comment.
-- The ID-lookup visibility helper cannot find a row before INSERT RETURNING's
-- RLS check. Validate that root's supplied tuple instead; all existing rows
-- retain the same visibility. No new grants, RPCs, writes or existing-row edits.
drop policy "visible comments" on public.comments;
create policy "visible comments" on public.comments for select using (
  public.comment_visible(id)
  or (
    parent_id is null and reply_to_id is null
    and author_id=auth.uid() and status='published'
    and exists(select 1 from public.profiles self where self.id=auth.uid() and self.status='active')
    and exists(select 1 from public.posts p join public.profiles a on a.id=p.author_id
      where p.id=post_id and p.status='published' and a.status='active' and a.is_public)
  )
);
