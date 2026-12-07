-- MarketMate AI / LocalPromo PostgreSQL schema for Supabase
-- Run this once in the Supabase SQL Editor before setting SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.

create table if not exists public.users (
  id text primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  vendor_id text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.vendors (
  id text primary key,
  name text not null,
  owner text not null default 'Owner',
  category text not null default 'Local Shop',
  neighborhood text not null default '',
  hours text not null default '',
  primary_goal text not null default '',
  preferred_channels jsonb not null default '["WhatsApp", "Instagram"]'::jsonb,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  vendor_id text not null references public.vendors(id) on delete cascade,
  name text not null,
  price numeric not null default 0,
  description text not null default ''
);

create index if not exists idx_products_vendor_id on public.products(vendor_id);

create table if not exists public.week_plan (
  id text primary key,
  vendor_id text not null references public.vendors(id) on delete cascade,
  day text not null,
  channel text not null,
  headline text not null default '',
  caption text not null default '',
  best_time text not null default '',
  posted boolean not null default false
);

create index if not exists idx_week_plan_vendor_id on public.week_plan(vendor_id);

create table if not exists public.analytics (
  vendor_id text primary key references public.vendors(id) on delete cascade,
  data jsonb not null default '[]'::jsonb
);

create table if not exists public.promo_history (
  id text primary key,
  vendor_id text not null references public.vendors(id) on delete cascade,
  channel text not null default 'WhatsApp',
  caption text not null default '',
  best_time text not null default '',
  cta text not null default '',
  offer text not null default '',
  tone text not null default '',
  channels jsonb not null default '[]'::jsonb,
  posts jsonb not null default '[]'::jsonb,
  ai_mode text not null default 'fallback',
  created_at timestamptz not null default now()
);

create index if not exists idx_promo_history_vendor_id on public.promo_history(vendor_id);
