create table if not exists public.homepage_carousel_images (
  image_path text primary key,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint homepage_carousel_images_owner_path_check
    check ((storage.foldername(image_path))[1] = created_by::text)
);

alter table public.homepage_carousel_images enable row level security;
revoke all on public.homepage_carousel_images from public, anon, authenticated;
grant select (image_path, created_at)
  on public.homepage_carousel_images to anon, authenticated;
grant insert, delete on public.homepage_carousel_images to authenticated;

drop policy if exists "Anyone can read homepage carousel images"
  on public.homepage_carousel_images;
create policy "Anyone can read homepage carousel images"
  on public.homepage_carousel_images for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can add homepage carousel images"
  on public.homepage_carousel_images;
create policy "Admins can add homepage carousel images"
  on public.homepage_carousel_images for insert
  to authenticated
  with check (
    (select public.is_blog_admin())
    and created_by = (select auth.uid())
    and (storage.foldername(image_path))[1] = (select auth.uid())::text
  );

drop policy if exists "Admins can remove homepage carousel images"
  on public.homepage_carousel_images;
create policy "Admins can remove homepage carousel images"
  on public.homepage_carousel_images for delete
  to authenticated
  using ((select public.is_blog_admin()));
