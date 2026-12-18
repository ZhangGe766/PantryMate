-- PantryMate business tables (SDD §4).
-- Run this file first, then 0002_rls_and_storage.sql (Supabase Dashboard → SQL Editor).
-- This file only defines columns. Who may read/write which rows is in 0002.

create type storage_zone as enum ('fridge', 'freezer', 'pantry');
create type item_status as enum ('active', 'consumed', 'discarded');
create type expiry_source as enum ('printed', 'reference', 'manual');

create table profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  allergies text[] not null default '{}',
  diets text[] not null default '{}',
  timezone text not null default 'Asia/Bangkok',
  notify_lead_days int not null default 3 check (notify_lead_days between 0 and 14),
  notify_on_expiry_day boolean not null default true,
  notify_hour int not null default 9 check (notify_hour between 0 and 23),
  updated_at timestamptz not null default now()
);

create table inventory_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  category text not null,
  quantity numeric not null check (quantity > 0),
  unit text not null default 'pcs',
  zone storage_zone not null,
  expiry_date date not null,               -- user-confirmed (FR-F3-01)
  expiry_source expiry_source not null default 'manual',
  status item_status not null default 'active',
  brand text,
  barcode text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index inventory_items_user_active on inventory_items (user_id, status, expiry_date);

create table barcode_cache (
  barcode text primary key,
  name text not null,
  brand text,
  category text not null,
  source text not null default 'openfoodfacts',
  fetched_at timestamptz not null default now()
);

create table saved_recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  recipe jsonb not null,
  created_at timestamptz not null default now()
);
create index saved_recipes_user on saved_recipes (user_id, created_at desc);
