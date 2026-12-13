create table public.post_media (
  id uuid primary key default extensions.gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  storage_path text not null unique,
  media_kind text not null default 'image' check (media_kind in ('image', 'video')),
  mime_type text not null check (mime_type like 'image/%' or mime_type like 'video/%'),
  poster_path text,
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  duration_ms integer check (duration_ms is null or duration_ms > 0),
  sort_order smallint not null default 0 check (sort_order between 0 and 17),
  alt_text text check (alt_text is null or char_length(alt_text) <= 300),
  created_at timestamptz not null default now(),
  unique (post_id, sort_order),
  check ((media_kind = 'image' and mime_type like 'image/%') or (media_kind = 'video' and mime_type like 'video/%' and poster_path is not null))
);

alter table public.post_media enable row level security;

create policy "visible post media" on public.post_media for select
using (
  exists (
    select 1 from public.posts p
    where p.id = post_id and (p.status = 'published' or p.author_id = auth.uid())
  )
);

create policy "authors add post media" on public.post_media for insert to authenticated
with check (
  exists (
    select 1 from public.posts p
    where p.id = post_id
      and p.author_id = auth.uid()
      and storage_path like auth.uid()::text || '/' || p.id::text || '/%'
      and (poster_path is null or poster_path like auth.uid()::text || '/' || p.id::text || '/%')
  )
);

create policy "authors remove post media" on public.post_media for delete to authenticated
using (
  exists (
    select 1 from public.posts p
    where p.id = post_id and p.author_id = auth.uid()
  )
);

grant select on public.post_media to anon, authenticated;
grant insert, delete on public.post_media to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'post-media',
  'post-media',
  true,
  104857600,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'video/mp4', 'video/quicktime', 'video/webm']
);

create policy "authenticated users upload own post media" on storage.objects for insert to authenticated
with check (
  bucket_id = 'post-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "users remove own post media" on storage.objects for delete to authenticated
using (
  bucket_id = 'post-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);
