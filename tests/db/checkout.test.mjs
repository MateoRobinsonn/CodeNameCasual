// Database tests for checkout, inventory holds, RLS and order guards.
// Runs every migration + seed in PGlite (in-process Postgres, no Docker)
// with a stubbed Supabase auth schema. Usage: npm run test:db
//
// Not covered here: truly concurrent checkouts (PGlite is single-connection).
// create_order serializes them with SELECT ... FOR UPDATE on the variant
// rows; re-test the simultaneous last-unit case against a real Supabase
// project in Phase 2.
process.on("unhandledRejection", (e) => { console.error("FAIL:", e.message, e.where ?? ""); process.exit(1); });
// Runs the repo's migrations + seed in PGlite with a stubbed Supabase auth
// schema, then exercises checkout/inventory/RLS behaviour.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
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

// Every migration in the folder, in order, then the seed.
const migrations = readdirSync(`${repo}/supabase/migrations`).filter((f) => f.endsWith(".sql")).sort();
for (const f of [...migrations.map((m) => `supabase/migrations/${m}`), "supabase/seed.sql"]) {
  try { await db.exec(read(f).replace(/create extension if not exists "pgcrypto";/, "")); } catch (e) { console.error("FAILED", f, e.message, e.where ?? "", e.position ?? ""); process.exit(1); }
  console.log("applied", f);
}

const ADMIN = JSON.stringify({ role: "authenticated", sub: "11111111-1111-1111-1111-111111111111", app_metadata: { role: "admin" } });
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

const buyer = (n = 1) => ({ name: "Ana Pérez", phone: `30000000${n}`, email: `ana${n}@example.com`, department: "Antioquia", municipality: "Medellín", address: "Calle 1 # 2-3", notes: "" });
const createOrder = (items, b, ref) =>
  as(SERVICE, "service_role", () =>
    db.query(`select * from create_order($1::jsonb, $2::jsonb, 'wompi', $3, 30)`, [JSON.stringify(items), JSON.stringify(b), ref]));

// The seed ships demo shipping rates; this test starts from "none configured".
await db.exec(`delete from shipping_rates`);

// Purchasable seed variants with enough stock for the scenarios below.
const { rows: variants } = await db.query(`select v.id, v.sku, v.stock_on_hand, v.price_cop_minor from variants v join products p on p.id = v.product_id where p.status = 'published' and v.active and v.stock_on_hand >= 5 order by v.sku`);
const v = variants[0];

// 1. No shipping configured -> refuse
await expectError(createOrder([{ variant_id: v.id, quantity: 1 }], buyer(1), "ref-0"), /shipping_not_configured/, "refuses order without a shipping rate");

// 2. Admin sets flat + department rate through RLS
await as(ADMIN, "authenticated", () => db.exec(`
  insert into shipping_rates (department, rate_cop_minor) values ('*', 1500000), ('Antioquia', 1000000);`));
ok("admin can write shipping rates");
await expectError(as(ANON, "anon", () => db.exec(`insert into shipping_rates (department, rate_cop_minor) values ('Meta', 1)`)), /row-level security/, "anon cannot write shipping rates");
const anonRates = await as(ANON, "anon", () => db.query(`select count(*)::int n from shipping_rates`));
assert.equal(anonRates.rows[0].n, 2); ok("anon can read shipping rates");

// 3. Anon cannot call create_order
await expectError(as(ANON, "anon", () => db.query(`select * from create_order('[]', '{}', 'x', 'y', 30)`)), /permission denied/, "anon cannot execute create_order");

// 4. Happy path: totals from DB, department rate wins
const stock = v.stock_on_hand;
const r1 = (await createOrder([{ variant_id: v.id, quantity: 1 }, { variant_id: v.id, quantity: 1 }], buyer(1), "ref-1")).rows[0];
assert.equal(r1.subtotal_cop_minor, v.price_cop_minor * 2);
assert.equal(r1.shipping_cop_minor, 1000000);
assert.equal(r1.total_cop_minor, v.price_cop_minor * 2 + 1000000);
assert.match(r1.order_number, /^IYC-\d+$/);
ok(`creates order ${r1.order_number}, merges duplicate lines, department rate applied`);
const other = await createOrder([{ variant_id: variants[1].id, quantity: 1 }], { ...buyer(9), department: "Meta" }, "ref-meta");
assert.equal(other.rows[0].shipping_cop_minor, 1500000); ok("default '*' rate applies to other departments");

const avail = async (id) => (await as(ANON, "anon", () => db.query(`select available from get_available_stock(array[$1]::uuid[])`, [id]))).rows[0]?.available;
assert.equal(await avail(v.id), stock - 2); ok("public availability subtracts active holds");
assert.equal((await db.query(`select stock_on_hand from variants where id=$1`, [v.id])).rows[0].stock_on_hand, stock); ok("physical stock untouched while pending");

// 5. Cannot oversell remaining stock (sequential stand-in for the race; row locks serialize real concurrency)
const remaining = stock - 2;
if (remaining > 0 && remaining <= 10) {
  await createOrder([{ variant_id: v.id, quantity: remaining }], buyer(2), "ref-2");
  await expectError(createOrder([{ variant_id: v.id, quantity: 1 }], buyer(3), "ref-3"), /insufficient_stock/, "last unit cannot be sold twice");
} else {
  await expectError(createOrder([{ variant_id: v.id, quantity: remaining + 1 }], buyer(3), "ref-3"), /insufficient_stock|invalid_items/, "cannot reserve more than available");
}

// 6. Validation
await expectError(createOrder([{ variant_id: v.id, quantity: 11 }], buyer(4), "ref-4"), /invalid_items/, "quantity cap");
await expectError(createOrder([], buyer(4), "ref-5"), /invalid_items/, "empty cart");
await expectError(createOrder([{ variant_id: v.id, quantity: 1 }], { ...buyer(4), address: " " }, "ref-6"), /invalid_buyer/, "missing address");
await expectError(createOrder([{ variant_id: variants[2].id, quantity: 1 }], buyer(8), "ref-1"), /duplicate key|unique/, "payment reference is unique");

// 7. Throttle pending orders per buyer
const vb = variants[2];
await createOrder([{ variant_id: vb.id, quantity: 1 }], buyer(5), "t1");
await createOrder([{ variant_id: vb.id, quantity: 1 }], buyer(5), "t2");
await createOrder([{ variant_id: vb.id, quantity: 1 }], buyer(5), "t3");
await expectError(createOrder([{ variant_id: vb.id, quantity: 1 }], buyer(5), "t4"), /too_many_pending_orders/, "throttles pending orders per buyer");

// 8. Admin restrictions on orders
const orderId = r1.order_id;
await expectError(as(ADMIN, "authenticated", () => db.query(`update orders set payment_status='approved' where id=$1`, [orderId])), /payment_status/, "admin cannot mark paid");
await expectError(as(ADMIN, "authenticated", () => db.query(`update orders set total_cop_minor=1 where id=$1`, [orderId])), /read-only/, "admin cannot change totals");
await expectError(as(ADMIN, "authenticated", () => db.query(`update orders set fulfillment_status='shipped' where id=$1`, [orderId])), /invalid fulfillment transition/, "admin cannot ship unpaid order");
await expectError(as(ADMIN, "authenticated", () => db.query(`insert into payments (order_id, provider, provider_reference, amount_cop_minor) values ($1,'x','y',1)`, [orderId])), /row-level security/, "admin cannot insert payments");
await expectError(as(ADMIN, "authenticated", () => db.query(`delete from orders where id=$1`, [orderId]).then((r) => { if (r.affectedRows === 0) throw new Error("row-level security: no rows"); })), /row-level security/, "admin cannot delete orders");
const anonOrders = await as(ANON, "anon", () => db.query(`select count(*)::int n from orders`));
assert.equal(anonOrders.rows[0].n, 0); ok("anon sees no orders");
const anonRes = await as(ANON, "anon", () => db.query(`select count(*)::int n from inventory_reservations`));
assert.equal(anonRes.rows[0].n, 0); ok("anon sees no reservations");

// 9. Commit on payment (service role simulates webhook), idempotent
await as(SERVICE, "service_role", () => db.query(`update orders set payment_status='approved', fulfillment_status='paid' where id=$1`, [orderId]));
const c1 = (await as(SERVICE, "service_role", () => db.query(`select commit_order_inventory($1) r`, [orderId]))).rows[0].r;
const c2 = (await as(SERVICE, "service_role", () => db.query(`select commit_order_inventory($1) r`, [orderId]))).rows[0].r;
assert.equal(c1, "committed"); assert.equal(c2, "already_committed");
assert.equal((await db.query(`select stock_on_hand from variants where id=$1`, [v.id])).rows[0].stock_on_hand, stock - 2);
ok("commit deducts stock exactly once");
const mv = (await db.query(`select delta, reason, order_id from stock_movements where variant_id=$1 and reason='order_paid'`, [v.id])).rows;
assert.equal(mv.length, 1); assert.equal(mv[0].delta, -2); assert.equal(mv[0].order_id, orderId); ok("stock movement logged with order");

// 10. Admin fulfillment path
await as(ADMIN, "authenticated", () => db.query(`update orders set fulfillment_status='preparing' where id=$1`, [orderId]));
await as(ADMIN, "authenticated", () => db.query(`insert into shipments (order_id, guide_number) values ($1, '123456')`, [orderId]));
await as(ADMIN, "authenticated", () => db.query(`update orders set fulfillment_status='shipped' where id=$1`, [orderId]));
await as(ADMIN, "authenticated", () => db.query(`update orders set fulfillment_status='delivered' where id=$1`, [orderId]));
ok("admin moves paid -> preparing -> shipped -> delivered");
await expectError(as(ADMIN, "authenticated", () => db.query(`update orders set fulfillment_status='preparing' where id=$1`, [orderId])), /invalid fulfillment transition/, "admin cannot move backwards");

// 11. Expiry releases holds
const before = await avail(variants[1].id);
await db.exec(`update inventory_reservations set expires_at = now() - interval '1 minute' where status='active'`);
assert.equal(await avail(variants[1].id), before + 1); ok("expired holds no longer count against availability");
const n = (await as(SERVICE, "service_role", () => db.query(`select release_expired_reservations() n`))).rows[0].n;
assert.ok(n >= 1);
const st = (await db.query(`select o.payment_status, o.fulfillment_status, p.status pay, (select count(*)::int from inventory_reservations r where r.order_id=o.id and r.status='active') active from orders o join payments p on p.order_id=o.id where p.provider_reference='ref-meta'`)).rows[0];
assert.deepEqual([st.payment_status, st.fulfillment_status, st.pay, st.active], ["expired", "canceled", "expired", 0]);
ok("release_expired_reservations expires order + payment and releases holds");

// 12. Late approval after stock sold elsewhere -> insufficient_stock, nothing changes
const last = variants[1];
await db.exec(`update variants set stock_on_hand = 1 where id='${last.id}'`);
const late = (await createOrder([{ variant_id: last.id, quantity: 1 }], buyer(6), "late")).rows[0];
await db.exec(`update inventory_reservations set expires_at = now() - interval '1 minute' where order_id='${late.order_id}'`);
await createOrder([{ variant_id: last.id, quantity: 1 }], buyer(7), "winner");
const lr = (await as(SERVICE, "service_role", () => db.query(`select commit_order_inventory($1) r`, [late.order_id]))).rows[0].r;
assert.equal(lr, "insufficient_stock");
assert.equal((await db.query(`select stock_on_hand from variants where id=$1`, [last.id])).rows[0].stock_on_hand, 1);
ok("late approval after stock was re-sold reports insufficient_stock without changing stock");

// 13. Admin stock edits are audited with actor
await as(ADMIN, "authenticated", () => db.query(`update variants set stock_on_hand = 50 where id=$1`, [last.id]));
const edit = (await db.query(`select reason, actor from stock_movements where variant_id=$1 order by id desc limit 1`, [last.id])).rows[0];
assert.equal(edit.reason, "admin_edit"); assert.equal(edit.actor, "11111111-1111-1111-1111-111111111111"); ok("admin stock edit logged with actor");

// 14. Product with orders can't be hard-deleted
await expectError(as(ADMIN, "authenticated", () => db.query(`delete from products where id=(select product_id from variants where id=$1)`, [v.id])), /foreign key|violates/, "ordered product cannot be hard-deleted");

// 15. Notification claims record when they last changed (stale-claim recovery, 0006)
await db.query(`insert into notifications (order_id, recipient_type, channel, template, updated_at) values ($1, 'seller', 'email', 'seller_order_paid', now() - interval '1 hour')`, [orderId]);
const staleBefore = (await db.query(`select updated_at < now() - interval '30 minutes' stale from notifications where order_id=$1 and template='seller_order_paid'`, [orderId])).rows[0];
assert.equal(staleBefore.stale, true);
await as(SERVICE, "service_role", () => db.query(`update notifications set status='sending', attempts=attempts+1 where order_id=$1 and template='seller_order_paid'`, [orderId]));
const claim = (await db.query(`select status, attempts, updated_at > now() - interval '1 minute' fresh from notifications where order_id=$1 and template='seller_order_paid'`, [orderId])).rows[0];
assert.deepEqual([claim.status, claim.attempts, claim.fresh], ["sending", 1, true]); ok("claiming a notification bumps updated_at");
assert.equal((await as(ANON, "anon", () => db.query(`select * from notifications`))).rows.length, 0); ok("anon sees no notifications");

console.log("\nALL TESTS PASSED");
