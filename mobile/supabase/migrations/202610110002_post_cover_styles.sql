-- Optional presentation metadata; no content rewrite or new media upload.
alter table public.posts add column if not exists cover_style text;
alter table public.posts add constraint posts_cover_style_check
  check (cover_style is null or cover_style in ('paper', 'note', 'collage', 'pool'));

create or replace function public.post_cover_styles_enabled()
returns boolean language sql stable security invoker set search_path = ''
as $$ select exists(select 1 from public.profiles where id = auth.uid() and status = 'active') $$;
revoke all on function public.post_cover_styles_enabled() from public, anon;
grant execute on function public.post_cover_styles_enabled() to authenticated;
-- Existing post owner INSERT/UPDATE and published-read RLS remain authoritative.
