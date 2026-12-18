-- PantryMate data security: Row Level Security (RLS) + private photo bucket (PoC-2, ADR-028).
-- Run AFTER 0001_business_tables.sql, in Supabase Dashboard → SQL Editor → New query → Run.
-- Safe to run again: it drops and recreates its own policies.
--
-- The idea in one sentence: every row stores user_id, and Postgres only lets a signed-in
-- user touch rows where user_id = auth.uid() (the "sub" inside their login token).
--
--   table            signed-in user (authenticated)          not signed in (anon)
--   profiles         read/write own row only                 nothing
--   inventory_items  read/write own rows only                nothing
--   saved_recipes    read/add/delete own rows only           nothing
--   barcode_cache    read all (public product data)          nothing
--                    writes only by the backend secret key (service_role bypasses RLS)
--   ingredient-photos bucket (private): files under <own user id>/... only

-- 1. Turn RLS on. With RLS on and no matching policy, a query sees 0 rows ("deny by default").
alter table public.profiles        enable row level security;
alter table public.inventory_items enable row level security;
alter table public.saved_recipes   enable row level security;
alter table public.barcode_cache   enable row level security;

-- 2. Table privileges (GRANT decides which tables a role may use at all; RLS decides which rows).
--    Since 2026 Supabase no longer grants these automatically on new tables, so we grant them
--    explicitly, and only what the app needs. "anon" (not signed in) gets nothing.
revoke all on public.profiles, public.inventory_items, public.saved_recipes, public.barcode_cache from anon;
grant select, insert, update, delete on public.profiles        to authenticated;
grant select, insert, update, delete on public.inventory_items to authenticated;
grant select, insert,         delete on public.saved_recipes   to authenticated;
grant select                         on public.barcode_cache   to authenticated;
grant select, insert, update, delete on public.barcode_cache   to service_role;

-- 3. Policies. "(select auth.uid())" is the user id from the request's JWT; wrapping it in
--    a select lets Postgres evaluate it once per query instead of once per row.

-- profiles: one row per user
drop policy if exists "profiles: own row" on public.profiles;
create policy "profiles: own row" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- inventory_items
drop policy if exists "inventory_items: own rows" on public.inventory_items;
create policy "inventory_items: own rows" on public.inventory_items
  for all to authenticated
  using ((select auth.uid()) = user_id)          -- which existing rows you can see/update/delete
  with check ((select auth.uid()) = user_id);    -- new/updated rows must still belong to you

-- saved_recipes (no update: a favourite is saved or removed)
drop policy if exists "saved_recipes: read own" on public.saved_recipes;
drop policy if exists "saved_recipes: add own" on public.saved_recipes;
drop policy if exists "saved_recipes: delete own" on public.saved_recipes;
create policy "saved_recipes: read own" on public.saved_recipes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "saved_recipes: add own" on public.saved_recipes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "saved_recipes: delete own" on public.saved_recipes
  for delete to authenticated using ((select auth.uid()) = user_id);

-- barcode_cache: product names from Open Food Facts are not personal data.
drop policy if exists "barcode_cache: signed-in users read" on public.barcode_cache;
create policy "barcode_cache: signed-in users read" on public.barcode_cache
  for select to authenticated using (true);
-- (no insert/update/delete policy → only the backend's secret key can write)

-- 4. Private Storage bucket for ingredient photos: JPEG only, max 1 MB (PoC-3 limit).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ingredient-photos', 'ingredient-photos', false, 1048576, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

-- Files live at  ingredient-photos/<user id>/<uuid>.jpg
-- storage.foldername(name) splits the path; element [1] is the first folder = owner's user id.
drop policy if exists "photos: read own" on storage.objects;
drop policy if exists "photos: upload own" on storage.objects;
drop policy if exists "photos: delete own" on storage.objects;
create policy "photos: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'ingredient-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'ingredient-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'ingredient-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
