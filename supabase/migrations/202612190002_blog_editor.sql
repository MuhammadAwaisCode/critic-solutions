begin;
alter table public.blog_posts
  add column if not exists editorial jsonb not null default '{}'::jsonb
    check (jsonb_typeof(editorial) = 'object' and octet_length(editorial::text) <= 32000),
  add column if not exists pictures jsonb not null default '{}'::jsonb
    check (jsonb_typeof(pictures) = 'object' and octet_length(pictures::text) <= 3800000);
notify pgrst, 'reload schema';
commit;
