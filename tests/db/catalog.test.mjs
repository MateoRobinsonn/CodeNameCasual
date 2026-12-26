// Database tests for the catalog: migration 0005 (product details), the
// sample catalog in supabase/seed.sql and its demo shipping rates.
// Runs every migration + the seed in PGlite (in-process Postgres, no Docker)
// with a stubbed Supabase auth schema. Usage: npm run test:db
process.on("unhandledRejection", (e) => { console.error("FAIL:", e.message, e.where ?? ""); process.exit(1); });
import { PGlite } from "@electric-sql/pglite";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const read = (p) => readFileSync(`${repo}/${p}`, "utf8");

const db = new PGlite();

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create function auth.jwt() returns jsonb language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`);

const migrations = readdirSync(`${repo}/supabase/migrations`).filter((f) => f.endsWith(".sql")).sort();
assert.ok(migrations.includes("0005_product_details.sql"), "migration 0005 present");
const apply = async (f) => {
  try { await db.exec(read(f).replace(/create extension if not exists "pgcrypto";/, "")); } catch (e) { console.error("FAILED", f, e.message, e.where ?? "", e.position ?? ""); process.exit(1); }
  console.log("applied", f);
};
for (const m of migrations) await apply(`supabase/migrations/${m}`);
await apply("supabase/seed.sql");

const ADMIN = JSON.stringify({ role: "authenticated", sub: "11111111-1111-1111-1111-111111111111", app_metadata: { role: "admin" } });
const USER = JSON.stringify({ role: "authenticated", sub: "22222222-2222-2222-2222-222222222222", app_metadata: {} });
const SERVICE = JSON.stringify({ role: "service_role" });
const ANON = JSON.stringify({ role: "anon" });

async function as(claims, role, fn) {
  await db.exec(`select set_config('request.jwt.claims', '${claims}', false); set role ${role};`);
  try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claims', '', false);`); }
}
async function expectError(promise, pattern, label) {
  try { await promise; } catch (e) {
    assert.match(e.message, pattern, `${label}: got "${e.message}"`);
    console.log("ok  -", label);
    return;
  }
  throw new Error(`${label}: expected error ${pattern}`);
}
const ok = (label) => console.log("ok  -", label);
const one = async (sql, params) => (await db.query(sql, params)).rows[0];

// ---------------------------------------------------------------------------
// 1. Seed shape and idempotency
// ---------------------------------------------------------------------------

const counts = async () => one(`select
  (select count(*)::int from products) products,
  (select count(*)::int from variants) variants,
  (select count(*)::int from product_images) images,
  (select count(*)::int from shipping_rates) rates`);
const before = await counts();
await apply("supabase/seed.sql");
assert.deepEqual(await counts(), before); ok("seed is idempotent (re-running adds no rows)");

const byStatus = Object.fromEntries((await db.query(`select status::text, count(*)::int n from products group by 1`)).rows.map((r) => [r.status, r.n]));
assert.equal(byStatus.published, 14); assert.equal(byStatus.draft, 1); assert.equal(byStatus.archived, 1);
ok("seed has 14 published, 1 draft and 1 archived product");

const categories = (await db.query(`select distinct category from products where status='published' order by 1`)).rows.map((r) => r.category);
assert.deepEqual(categories, ["Batas", "Bodies", "Brasieres", "Conjuntos", "Panties", "Pijamas"]); ok("seed covers all six categories");

const bad = await db.query(`
  select p.slug from products p
   where p.status = 'published' and (
     not exists (select 1 from product_images i where i.product_id = p.id)
     or (select count(*) from variants v where v.product_id = p.id and v.active and v.stock_on_hand > 0) = 0
     or p.material = '' or p.care_instructions = '' or p.size_guide is null)`);
assert.deepEqual(bad.rows, []); ok("every published product has an image, buyable stock, material, care and size guide");

const prices = await one(`select min(price_cop_minor)::int lo, max(price_cop_minor)::int hi from variants v join products p on p.id = v.product_id where p.status = 'published'`);
assert.ok(prices.lo >= 3500000 && prices.hi <= 22000000, `prices within 35.000-220.000 COP: ${prices.lo}-${prices.hi}`); ok("seed prices are within 35.000-220.000 COP");

const lastUnit = await one(`select id, stock_on_hand from variants where sku = 'TEN-RJ-M'`);
const soldOut = await one(`select id, stock_on_hand from variants where sku = 'BPN-NG-36C'`);
assert.equal(lastUnit.stock_on_hand, 1); assert.equal(soldOut.stock_on_hand, 0); ok("seed has a last-unit and a sold-out variant");
assert.equal((await one(`select count(*)::int n from variants where sku in ('CER-RS-S','CER-RS-M','CER-RS-L','BNC-NG-S','BNC-NG-M','PSV-VN-M')`)).n, 6);
ok("original sample SKUs are kept");

// Every seeded image path has a file source for `npm run seed:images`.
const manifest = JSON.parse(read("supabase/seed-images.json")).images;
const paths = (await db.query(`select path from product_images order by path`)).rows.map((r) => r.path);
for (const path of paths) {
  const entry = manifest[path];
  assert.ok(entry, `seed-images.json has ${path}`);
  if (entry.photo) assert.ok(existsSync(`${repo}/${entry.photo}`), `${entry.photo} exists`);
  else assert.ok(entry.silhouette && entry.tone, `${path} has a silhouette and tone`);
  assert.equal(path.endsWith(".jpg"), Boolean(entry.photo), `${path}: .jpg for photos, .png for line art`);
}
ok(`all ${paths.length} seeded image paths are in seed-images.json`);

// Re-running the seed replaces stale seed image rows of the sample products,
// but keeps photos the seller uploaded herself (<product-id>/... paths).
const sample = "00000000-0000-0000-0000-000000000004";
await db.query(`insert into product_images (product_id, path, sort_order, alt_text) values
  ($1, 'seed/brasier-algodon-calado-marfil-1.jpg', 5, 'old seed row'),
  ($1, 'placeholder/old.jpg', 6, 'older seed row'),
  ($1, $1 || '/foto-propia.jpg', 7, 'seller photo')`, [sample]);
await apply("supabase/seed.sql");
const sampleImages = (await db.query(`select path from product_images where product_id = $1 order by sort_order`, [sample])).rows.map((r) => r.path);
assert.deepEqual(sampleImages, ["seed/v2/brasier-triangular-algodon-marfil-1.jpg", `${sample}/foto-propia.jpg`]);
await db.query(`delete from product_images where path = $1`, [`${sample}/foto-propia.jpg`]);
assert.deepEqual(await counts(), before);
ok("re-running the seed drops stale seed image rows and keeps the seller's own photos");

// ---------------------------------------------------------------------------
// 2. Visitors see only published catalog data
// ---------------------------------------------------------------------------

for (const [label, claims, role] of [["anon", ANON, "anon"], ["signed-in non-admin", USER, "authenticated"]]) {
  const visible = await as(claims, role, () => db.query(`select status::text, featured, material, size_guide from products`));
  assert.equal(visible.rows.length, 14);
  assert.ok(visible.rows.every((r) => r.status === "published"));
  const hidden = await as(claims, role, () => db.query(`select v.sku from variants v where v.product_id in ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000016')`));
  assert.equal(hidden.rows.length, 0);
  const hiddenImages = await as(claims, role, () => db.query(`select 1 from product_images where product_id = '00000000-0000-0000-0000-000000000003'`));
  assert.equal(hiddenImages.rows.length, 0);
  ok(`${label} sees only published products, with their new detail columns, and nothing of draft/archived ones`);
}

const featured = await as(ANON, "anon", () => db.query(`select slug from products where featured order by created_at desc`));
assert.ok(featured.rows.length >= 4); ok(`anon can list ${featured.rows.length} featured products`);

// ---------------------------------------------------------------------------
// 3. Nobody but the admin can write the new columns
// ---------------------------------------------------------------------------

const target = "00000000-0000-0000-0000-000000000004";
const snapshot = () => one(`select material, care_instructions, size_guide, featured from products where id = $1`, [target]);
const variantSnapshot = () => one(`select weight_grams, length_cm from variants where sku = 'BAC-MF-34B'`);
const original = await snapshot();
const originalVariant = await variantSnapshot();

for (const [label, claims, role] of [["anon", ANON, "anon"], ["signed-in non-admin", USER, "authenticated"]]) {
  // RLS hides rows the role can't update, so these change nothing.
  const r1 = await as(claims, role, () => db.query(`update products set featured = false, material = 'x', care_instructions = 'x', size_guide = 'panty' where id = $1`, [target]));
  const r2 = await as(claims, role, () => db.query(`update variants set weight_grams = 1, length_cm = 1 where sku = 'BAC-MF-34B'`));
  assert.equal(r1.affectedRows ?? 0, 0); assert.equal(r2.affectedRows ?? 0, 0);
  assert.deepEqual(await snapshot(), original); assert.deepEqual(await variantSnapshot(), originalVariant);
  await expectError(as(claims, role, () => db.query(`insert into products (slug, name, category, status, featured, material) values ('x-${role}', 'X', 'Bodies', 'published', true, 'x')`)), /row-level security/, `${label} cannot insert products with the new columns`);
  ok(`${label} cannot change material/care/size guide/featured or variant weight/dimensions`);
}

await as(ADMIN, "authenticated", () => db.query(`update products set featured = false, material = 'Algodón', size_guide = 'panty' where id = $1`, [target]));
await as(ADMIN, "authenticated", () => db.query(`update variants set weight_grams = 140, length_cm = 20, width_cm = 15, height_cm = 4 where sku = 'BAC-MF-34B'`));
const updated = await snapshot();
assert.equal(updated.featured, false); assert.equal(updated.material, "Algodón"); assert.equal(updated.size_guide, "panty");
assert.equal((await variantSnapshot()).weight_grams, 140);
ok("admin can edit the new product and variant columns");

await expectError(as(ADMIN, "authenticated", () => db.query(`update products set size_guide = 'zapatos' where id = $1`, [target])), /products_size_guide_check/, "size_guide only accepts known guides");
await expectError(as(ADMIN, "authenticated", () => db.query(`update variants set weight_grams = 0 where sku = 'BAC-MF-34B'`)), /variants_weight_grams_check/, "weight must be positive");
await as(ADMIN, "authenticated", () => db.query(`update products set size_guide = null where id = $1`, [target]));
ok("size_guide can be cleared (no guide)");

// ---------------------------------------------------------------------------
// 4. The seeded shipping rates make checkout work out of the box
// ---------------------------------------------------------------------------

const buyer = (n, department) => ({ name: "Laura Gómez", phone: `31000000${n}`, email: `laura${n}@example.com`, department, municipality: "Ciudad", address: "Carrera 7 # 8-9", notes: "" });
const createOrder = (items, b, ref) =>
  as(SERVICE, "service_role", () =>
    db.query(`select * from create_order($1::jsonb, $2::jsonb, 'wompi', $3, 30)`, [JSON.stringify(items), JSON.stringify(b), ref]));

const rates = Object.fromEntries((await db.query(`select department, rate_cop_minor from shipping_rates`)).rows.map((r) => [r.department, r.rate_cop_minor]));
// Rates are matched by exact department string: they must be spelled as in lib/colombia.ts.
const colombia = read("lib/colombia.ts");
const DEPARTMENTS = [...colombia.slice(colombia.indexOf("DEPARTMENTS = ["), colombia.indexOf("] as const")).matchAll(/"([^"]+)"/g)].map((m) => m[1]);
assert.equal(DEPARTMENTS.length, 33);
for (const dept of Object.keys(rates)) {
  if (dept !== "*") assert.ok(DEPARTMENTS.includes(dept), `rate department "${dept}" is in lib/colombia.ts`);
}
assert.ok(rates["*"] > 0 && rates["Bogotá D.C."] > 0 && rates["Antioquia"] > 0); ok("seed has a default '*' rate plus Bogotá D.C. and Antioquia");

const conjunto = await one(`select id, price_cop_minor from variants where sku = 'CER-RS-M'`);
const bogota = (await createOrder([{ variant_id: conjunto.id, quantity: 2 }], buyer(1, "Bogotá D.C."), "cat-1")).rows[0];
assert.equal(bogota.subtotal_cop_minor, conjunto.price_cop_minor * 2);
assert.equal(bogota.shipping_cop_minor, rates["Bogotá D.C."]);
assert.equal(bogota.total_cop_minor, conjunto.price_cop_minor * 2 + rates["Bogotá D.C."]);
ok(`create_order succeeds for a seeded variant with the seeded Bogotá rate (${bogota.order_number})`);
const meta = (await createOrder([{ variant_id: conjunto.id, quantity: 1 }], buyer(2, "Meta"), "cat-2")).rows[0];
assert.equal(meta.shipping_cop_minor, rates["*"]); ok("other departments get the seeded default rate");

// Last unit: exactly one buyer gets it.
await createOrder([{ variant_id: lastUnit.id, quantity: 1 }], buyer(3, "Antioquia"), "cat-3");
await expectError(createOrder([{ variant_id: lastUnit.id, quantity: 1 }], buyer(4, "Antioquia"), "cat-4"), /insufficient_stock/, "the last unit can only be reserved once");
await expectError(createOrder([{ variant_id: soldOut.id, quantity: 1 }], buyer(5, "Antioquia"), "cat-5"), /insufficient_stock/, "a sold-out variant cannot be ordered");
const draftVariant = await one(`select id from variants where sku = 'PSV-VN-M'`);
await expectError(createOrder([{ variant_id: draftVariant.id, quantity: 1 }], buyer(6, "Antioquia"), "cat-6"), /variant_unavailable/, "a draft product's variant cannot be ordered");
const archivedVariant = await one(`select id from variants where product_id = '00000000-0000-0000-0000-000000000016' limit 1`);
await expectError(createOrder([{ variant_id: archivedVariant.id, quantity: 1 }], buyer(7, "Antioquia"), "cat-7"), /variant_unavailable/, "an archived product's variant cannot be ordered");

// Re-running the seed must not reset stock or overwrite configured rates.
await as(ADMIN, "authenticated", () => db.query(`update shipping_rates set rate_cop_minor = 999900 where department = '*'`));
await as(ADMIN, "authenticated", () => db.query(`update variants set stock_on_hand = 42 where sku = 'CER-RS-M'`));
await apply("supabase/seed.sql");
assert.equal((await one(`select rate_cop_minor from shipping_rates where department = '*'`)).rate_cop_minor, 999900);
assert.equal((await one(`select stock_on_hand from variants where sku = 'CER-RS-M'`)).stock_on_hand, 42);
ok("re-running the seed keeps the seller's stock and shipping rates");

console.log("\nALL CATALOG TESTS PASSED");
