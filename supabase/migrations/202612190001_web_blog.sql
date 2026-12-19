begin;
create table public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (length(slug) <= 100 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(title) between 1 and 150),
  summary text not null check (length(summary) between 1 and 320),
  body text not null check (length(body) between 1 and 60000),
  category text not null check (length(category) between 1 and 60),
  language text not null check (language in ('en','ar','ru','es','fr','it','nl')),
  featured boolean not null default false,
  cover text check (length(cover) <= 900000),
  cover_type text check (cover_type in ('image/png','image/jpeg','image/webp')),
  check ((cover is null) = (cover_type is null)),
  published_at timestamptz,
  updated_at timestamptz not null default now()
);
create index blog_public_dates on public.blog_posts (published_at desc) where published_at is not null;
alter table public.blog_posts enable row level security;
revoke all on public.blog_posts from public, anon, authenticated;
grant select,insert,update,delete on public.blog_posts to service_role;
commit;
