\set ON_ERROR_STOP 0
insert into auth.users values ('aaaaaaaa-0000-4000-8000-000000000001'), ('bbbbbbbb-0000-4000-8000-000000000002');
-- user A creates data
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-4000-8000-000000000001',false);
insert into profiles(user_id, display_name) values ('aaaaaaaa-0000-4000-8000-000000000001','A');
insert into inventory_items(user_id,name,category,quantity,zone,expiry_date) values ('aaaaaaaa-0000-4000-8000-000000000001','milk','dairy',1,'fridge','2026-12-20');
insert into saved_recipes(user_id, recipe) values ('aaaaaaaa-0000-4000-8000-000000000001','{}');
insert into storage.objects(bucket_id,name) values ('ingredient-photos','aaaaaaaa-0000-4000-8000-000000000001/p.jpg');
select 'A sees own items' t, count(*) from inventory_items;
-- user B
select set_config('request.jwt.claim.sub','bbbbbbbb-0000-4000-8000-000000000002',false);
select 'B sees A items (expect 0)' t, count(*) from inventory_items;
select 'B sees A profile (expect 0)' t, count(*) from profiles;
select 'B sees A recipes (expect 0)' t, count(*) from saved_recipes;
select 'B sees A photos (expect 0)' t, count(*) from storage.objects;
with u as (update inventory_items set name='hacked' returning 1) select 'B updates A items (expect 0)' t, count(*) from u;
with d as (delete from inventory_items returning 1) select 'B deletes A items (expect 0)' t, count(*) from d;
\echo B inserts row claiming A (expect RLS error):
insert into inventory_items(user_id,name,category,quantity,zone,expiry_date) values ('aaaaaaaa-0000-4000-8000-000000000001','x','dairy',1,'fridge','2026-12-20');
\echo B uploads into A folder (expect RLS error):
insert into storage.objects(bucket_id,name) values ('ingredient-photos','aaaaaaaa-0000-4000-8000-000000000001/evil.jpg');
\echo B writes barcode cache (expect permission error):
insert into barcode_cache(barcode,name,category) values ('123','x','dairy');
-- anon
reset role; set role anon; select set_config('request.jwt.claim.sub','',false);
\echo anon reads items (expect permission error):
select count(*) from inventory_items;
reset role; set role service_role;
insert into barcode_cache(barcode,name,category) values ('885','water','beverages');
reset role; set role authenticated; select set_config('request.jwt.claim.sub','bbbbbbbb-0000-4000-8000-000000000002',false);
select 'B reads barcode cache (expect 1)' t, count(*) from barcode_cache;
reset role;
select 'A item still intact' t, name from inventory_items;
