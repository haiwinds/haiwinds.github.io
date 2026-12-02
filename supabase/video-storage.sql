insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'blog-videos',
  'blog-videos',
  true,
  52428800,
  array['video/mp4', 'application/mp4', 'video/webm']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins can upload their blog videos" on storage.objects;
create policy "Admins can upload their blog videos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'blog-videos'
    and (select public.is_blog_admin())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Admins can delete their blog videos" on storage.objects;
create policy "Admins can delete their blog videos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'blog-videos'
    and (select public.is_blog_admin())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
