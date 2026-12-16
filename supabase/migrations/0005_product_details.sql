-- Íntimo y Casual: product detail fields for the storefront.
--
-- What this migration adds and why (AGENTS.md "Buyer experience" asks for
-- material/care details, a size guide, and optional weight/dimensions per
-- variant; the homepage needs a way to pick featured products):
--
--   1. products.material           Fabric/composition shown on the product page,
--                                  e.g. "Encaje 90% nylon, 10% elastano".
--                                  Empty string = not filled in yet (hidden).
--   2. products.care_instructions  How to wash/keep the item. Empty = hidden.
--   3. products.size_guide         Which shared size table to show on the
--                                  product page. The tables themselves live in
--                                  code (lib/size-guides.ts) so the seller
--                                  maintains one table per kind of garment
--                                  instead of retyping it on every product.
--                                  null = no size guide (e.g. talla única).
--   4. products.featured           Seller-chosen "Destacados" on the homepage.
--   5. variants.weight_grams,      Optional packed weight and package size per
--      variants.length_cm /        variant. Informational for the seller when
--      width_cm / height_cm        she takes the parcel to the carrier; nothing
--                                  computes a shipping price from them (there
--                                  is no carrier API integration by design).
--
-- Security: these are plain columns on tables that already have RLS (see
-- migrations 0001 and 0003). The existing row policies cover them with no
-- change: visitors (anon/authenticated) can only SELECT published products
-- and active variants of published products; only the admin
-- (app_metadata.role = 'admin') can INSERT/UPDATE/DELETE. Nothing here adds
-- a policy, a grant or a function, so the access rules are unchanged.
-- tests/db/catalog.test.mjs checks that anon cannot write the new columns.
--
-- Every column has a default (or is nullable), so existing rows stay valid and
-- the admin forms that don't send these fields keep working.

-- ---------------------------------------------------------------------------
-- 1-4. Product detail fields
-- ---------------------------------------------------------------------------

alter table products
  add column material text not null default '',
  add column care_instructions text not null default '',
  add column size_guide text,
  add column featured boolean not null default false;

-- Only keys that lib/size-guides.ts knows how to render. Adding a new kind
-- of size table means adding its key here (in a new migration) and in code.
alter table products
  add constraint products_size_guide_check
  check (size_guide is null or size_guide in ('brasier', 'panty', 'prenda'));

-- Keep the free-text fields to a sane size (they're shown on a phone screen).
alter table products
  add constraint products_material_length_check check (char_length(material) <= 500),
  add constraint products_care_instructions_length_check check (char_length(care_instructions) <= 1000);

-- The homepage asks for "published and featured" on every visit.
create index products_featured_idx on products (created_at desc)
  where featured and status = 'published';

-- ---------------------------------------------------------------------------
-- 5. Optional shipping weight/dimensions per variant
-- ---------------------------------------------------------------------------

alter table variants
  add column weight_grams integer,
  add column length_cm integer,
  add column width_cm integer,
  add column height_cm integer;

-- Null = not measured. When filled in, values must be positive and within
-- what fits in a courier parcel (30 kg, 150 cm per side).
alter table variants
  add constraint variants_weight_grams_check check (weight_grams is null or weight_grams between 1 and 30000),
  add constraint variants_length_cm_check check (length_cm is null or length_cm between 1 and 150),
  add constraint variants_width_cm_check check (width_cm is null or width_cm between 1 and 150),
  add constraint variants_height_cm_check check (height_cm is null or height_cm between 1 and 150);
