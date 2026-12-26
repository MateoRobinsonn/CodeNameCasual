// Database tests for payment processing (migration 0004): apply_payment_event,
// start_payment_attempt, cancel_unpaid_order and the replaced
// release_expired_reservations. Same PGlite harness as checkout.test.mjs.
// Usage: npm run test:db
//
// PGlite is single-connection, so "two buyers racing" is exercised as the
// interleavings that matter (both hold attempts, both approvals); the real
// serialization comes from the row locks taken in create_order /
// apply_payment_event.
process.on("unhandledRejection", (e) => { console.error("FAIL:", e.message, e.where ?? ""); process.exit(1); });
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
const USER = JSON.stringify({ role: "authenticated", sub: "22222222-2222-2222-2222-222222222222" });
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

// The seed ships demo rates; replace them with one known flat rate.
await db.exec(`delete from shipping_rates; insert into shipping_rates (department, rate_cop_minor) values ('*', 1000000)`);

let buyerN = 0;
const buyer = () => { buyerN += 1; return { name: "Ana Pérez", phone: `31${String(buyerN).padStart(8, "0")}`, email: `pay${buyerN}@example.com`, department: "Antioquia", municipality: "Medellín", address: "Calle 1 # 2-3", notes: "" }; };
let refN = 0;
async function newOrder(variantId, qty = 1) {
  refN += 1;
  const ref = `iyc_test_${refN}`;
  const row = (await as(SERVICE, "service_role", () =>
    db.query(`select * from create_order($1::jsonb, $2::jsonb, 'wompi', $3, 30)`,
      [JSON.stringify([{ variant_id: variantId, quantity: qty }]), JSON.stringify(buyer()), ref]))).rows[0];
  return { ...row, ref };
}
let txN = 0;
async function event({ ref, status, amount, tx, eventId, currency = "COP", provider = "wompi" }) {
  txN += 1;
  const txId = tx ?? `tx-${txN}`;
  const r = await as(SERVICE, "service_role", () =>
    db.query(`select apply_payment_event($1, $2, $3, $4, $5, $6, $7::jsonb) r`,
      [provider, eventId ?? `${txId}:${status.toUpperCase()}`, ref, txId, status, amount,
       JSON.stringify({ source: "test", currency, buyer_email: "should-not-be-stored@example.com" })]));
  return r.rows[0].r;
}
const stockOf = async (id) => (await db.query(`select stock_on_hand s from variants where id=$1`, [id])).rows[0].s;
const orderOf = async (id) => (await db.query(`select * from orders where id=$1`, [id])).rows[0];
const paymentOf = async (ref) => (await db.query(`select * from payments where provider_reference=$1`, [ref])).rows[0];
const activeHolds = async (orderId) => (await db.query(`select count(*)::int n from inventory_reservations where order_id=$1 and status='active'`, [orderId])).rows[0].n;
const setStock = (id, n) => db.query(`update variants set stock_on_hand=$2 where id=$1`, [id, n]);
const expireHolds = (orderId) => db.query(`update inventory_reservations set expires_at = now() - interval '1 minute' where order_id=$1`, [orderId]);

// Only purchasable variants: the seed also has draft/archived products and sold-out sizes.
const { rows: variants } = await db.query(`select v.id from variants v join products p on p.id = v.product_id where p.status = 'published' and v.active order by v.sku`);
const [va, vb, vc, vd, ve] = variants.map((v) => v.id);

// 1. Permissions --------------------------------------------------------------
await expectError(as(ANON, "anon", () => db.query(`select apply_payment_event('wompi','e','r','t','approved',1,'{}')`)), /permission denied/, "anon cannot execute apply_payment_event");
await expectError(as(USER, "authenticated", () => db.query(`select apply_payment_event('wompi','e','r','t','approved',1,'{}')`)), /permission denied/, "authenticated cannot execute apply_payment_event");
await expectError(as(ADMIN, "authenticated", () => db.query(`select apply_payment_event('wompi','e','r','t','approved',1,'{}')`)), /permission denied/, "even the admin's browser session cannot execute apply_payment_event");
await expectError(as(ANON, "anon", () => db.query(`select start_payment_attempt(gen_random_uuid(),'wompi','x',30)`)), /permission denied/, "anon cannot execute start_payment_attempt");
await expectError(as(USER, "authenticated", () => db.query(`select start_payment_attempt(gen_random_uuid(),'wompi','x',30)`)), /permission denied/, "authenticated cannot execute start_payment_attempt");

// 2. Approved -> paid, stock deducted once ------------------------------------
await setStock(va, 5);
const o1 = await newOrder(va, 2);
assert.equal(await event({ ref: o1.ref, status: "approved", amount: o1.total_cop_minor, tx: "tx-o1" }), "paid");
assert.equal(await stockOf(va), 3);
let ord = await orderOf(o1.order_id);
assert.deepEqual([ord.payment_status, ord.fulfillment_status, ord.needs_review], ["approved", "paid", false]);
assert.equal((await paymentOf(o1.ref)).status, "approved");
assert.equal((await paymentOf(o1.ref)).provider_transaction_id, "tx-o1");
ok("approved -> order paid, payment approved, stock deducted");

// 3. Duplicate event ----------------------------------------------------------
assert.equal(await event({ ref: o1.ref, status: "approved", amount: o1.total_cop_minor, tx: "tx-o1" }), "duplicate");
assert.equal(await stockOf(va), 3);
ok("same event again -> 'duplicate', no double deduction");
// Different event id for the same approval (e.g. a retried webhook with a new timestamp).
assert.equal(await event({ ref: o1.ref, status: "approved", amount: o1.total_cop_minor, tx: "tx-o1", eventId: "tx-o1:APPROVED:again" }), "already_paid");
assert.equal(await stockOf(va), 3);
ok("another approval for an approved payment -> 'already_paid', no double deduction");
const mv = (await db.query(`select delta, reason from stock_movements where order_id=$1`, [o1.order_id])).rows;
assert.deepEqual(mv.map((m) => [m.delta, m.reason]), [[-2, "order_paid"]]);
ok("stock movement audited once with reason order_paid");
const ev = (await db.query(`select payload, outcome, order_id, processed_at from payment_events where event_id='tx-o1:APPROVED'`)).rows[0];
assert.equal(ev.outcome, "paid"); assert.equal(ev.order_id, o1.order_id); assert.ok(ev.processed_at);
assert.equal(ev.payload.buyer_email, undefined); assert.equal(ev.payload.currency, "COP");
ok("payment event audited with outcome; non-whitelisted metadata dropped");

// 4. Unknown reference --------------------------------------------------------
assert.equal(await event({ ref: "nope", status: "approved", amount: 1, tx: "tx-unknown" }), "unknown_reference");
assert.equal(await event({ ref: "nope", status: "approved", amount: 1, tx: "tx-unknown" }), "unknown_reference");
ok("unknown reference -> 'unknown_reference' (re-evaluated on redelivery)");
assert.equal(await event({ ref: o1.ref, status: "approved", amount: o1.total_cop_minor, tx: "tx-prov", provider: "mercadopago" }), "unknown_reference");
ok("reference only matches its own provider");

// 5. Amount mismatch ----------------------------------------------------------
const o2 = await newOrder(vb, 1);
const stockB = await stockOf(vb);
assert.equal(await event({ ref: o2.ref, status: "approved", amount: o2.total_cop_minor - 100 }), "amount_mismatch");
ord = await orderOf(o2.order_id);
assert.deepEqual([ord.payment_status, ord.fulfillment_status, ord.needs_review], ["pending", "awaiting_payment", true]);
assert.match(ord.review_reason, /No se marcó como pagado/);
assert.equal(await stockOf(vb), stockB);
ok("amount mismatch -> not paid, stock untouched, flagged for review");
assert.equal(await event({ ref: o2.ref, status: "approved", amount: o2.total_cop_minor, currency: "USD" }), "amount_mismatch");
ok("currency other than COP -> amount_mismatch");

// 6. Declined releases the hold, retry with a new reference ---------------------
await setStock(vc, 1);
const o3 = await newOrder(vc, 1);
const avail = async (id) => (await as(ANON, "anon", () => db.query(`select available from get_available_stock(array[$1]::uuid[])`, [id]))).rows[0]?.available;
assert.equal(await avail(vc), 0);
assert.equal(await event({ ref: o3.ref, status: "declined", amount: o3.total_cop_minor }), "declined");
ord = await orderOf(o3.order_id);
assert.deepEqual([ord.payment_status, ord.fulfillment_status], ["declined", "awaiting_payment"]);
assert.equal(await activeHolds(o3.order_id), 0);
assert.equal(await avail(vc), 1);
ok("declined -> payment declined, hold released, unit available again");
assert.equal(await event({ ref: o3.ref, status: "error", amount: o3.total_cop_minor }), "ignored");
ok("a later ERROR for an already declined payment is ignored");

const retry = (orderId, ref) => as(SERVICE, "service_role", () => db.query(`select start_payment_attempt($1, 'wompi', $2, 30) r`, [orderId, ref]));
assert.equal((await retry(o3.order_id, "iyc_retry_1")).rows[0].r, "created");
ord = await orderOf(o3.order_id);
assert.equal(ord.payment_status, "pending");
assert.equal(await activeHolds(o3.order_id), 1);
assert.equal(await avail(vc), 0);
assert.equal((await paymentOf("iyc_retry_1")).amount_cop_minor, o3.total_cop_minor);
ok("retry creates a new payment reference and re-holds the stock");
await expectError(retry(o3.order_id, "iyc_retry_1"), /duplicate key|unique/, "retry reference must be unique");
// Late decline of the old attempt must not decline the order now that a retry is open.
assert.equal(await event({ ref: o3.ref, status: "voided", amount: o3.total_cop_minor, tx: "tx-old-void" }), "ignored");
assert.equal((await orderOf(o3.order_id)).payment_status, "pending");
assert.equal(await event({ ref: "iyc_retry_1", status: "approved", amount: o3.total_cop_minor }), "paid");
assert.equal(await stockOf(vc), 0);
ok("retry attempt approved -> paid");
await expectError(retry(o3.order_id, "iyc_retry_2"), /order_not_payable/, "cannot start a new attempt on a paid order");

// Retry refused when stock was sold after the decline.
await setStock(vd, 1);
const o4 = await newOrder(vd, 1);
await event({ ref: o4.ref, status: "declined", amount: o4.total_cop_minor });
const o4b = await newOrder(vd, 1);
await expectError(retry(o4.order_id, "iyc_retry_o4"), /insufficient_stock/, "retry after the unit was taken -> insufficient_stock");

// 7. Pending extends the hold (bounded) ---------------------------------------
await setStock(ve, 3);
const o5 = await newOrder(ve, 1);
await db.query(`update inventory_reservations set expires_at = now() + interval '5 minutes' where order_id=$1`, [o5.order_id]);
assert.equal(await event({ ref: o5.ref, status: "pending", amount: o5.total_cop_minor, tx: "tx-o5" }), "pending");
let hold = (await db.query(`select extract(epoch from expires_at - now())/60 m from inventory_reservations where order_id=$1`, [o5.order_id])).rows[0].m;
assert.ok(hold > 55 && hold <= 60.1, `hold extended to ~60 min, got ${hold}`);
assert.equal((await paymentOf(o5.ref)).provider_transaction_id, "tx-o5");
ok("pending (PSE/Nequi) extends the active hold to 60 minutes");
await expectError(retry(o5.order_id, "iyc_retry_o5"), /payment_in_progress/, "no new attempt while a provider-pending payment is in flight");
await db.query(`update orders set created_at = now() - interval '2 hours 50 minutes' where id=$1`, [o5.order_id]);
assert.equal(await event({ ref: o5.ref, status: "pending", amount: o5.total_cop_minor, tx: "tx-o5", eventId: "tx-o5:PENDING:2" }), "pending");
hold = (await db.query(`select extract(epoch from expires_at - now())/60 m from inventory_reservations where order_id=$1`, [o5.order_id])).rows[0].m;
assert.ok(hold > 55, "never shortens an existing hold");
await db.query(`update inventory_reservations set expires_at = now() + interval '1 minute' where order_id=$1`, [o5.order_id]);
await event({ ref: o5.ref, status: "pending", amount: o5.total_cop_minor, tx: "tx-o5", eventId: "tx-o5:PENDING:3" });
hold = (await db.query(`select extract(epoch from expires_at - now())/60 m from inventory_reservations where order_id=$1`, [o5.order_id])).rows[0].m;
assert.ok(hold > 9 && hold < 11, `capped at 3h after order creation, got ${hold}`);
ok("pending extension is capped at 3 hours after the order was created");
assert.equal(await event({ ref: o5.ref, status: "approved", amount: o5.total_cop_minor, tx: "tx-o5" }), "paid");
assert.equal(await event({ ref: o5.ref, status: "pending", amount: o5.total_cop_minor, tx: "tx-o5", eventId: "tx-o5:PENDING:late" }), "ignored");
assert.equal((await orderOf(o5.order_id)).payment_status, "approved");
ok("pending arriving after approval is ignored");

// 8. Late approval after expiry, stock still available -> paid ------------------
await setStock(va, 3);
const o6 = await newOrder(va, 1);
await expireHolds(o6.order_id);
await as(SERVICE, "service_role", () => db.query(`select release_expired_reservations()`));
ord = await orderOf(o6.order_id);
assert.deepEqual([ord.payment_status, ord.fulfillment_status, ord.cancel_reason], ["expired", "canceled", "expired"]);
assert.equal((await paymentOf(o6.ref)).status, "expired");
assert.equal(await event({ ref: o6.ref, status: "approved", amount: o6.total_cop_minor }), "paid");
ord = await orderOf(o6.order_id);
assert.deepEqual([ord.payment_status, ord.fulfillment_status, ord.needs_review, ord.cancel_reason], ["approved", "paid", false, null]);
assert.equal(await stockOf(va), 2);
ok("late approval after the hold expired, stock still there -> paid and committed");

// 9. Late approval after stock was sold -> paid_needs_review ---------------------
await expireHolds(o2.order_id);  // the amount-mismatch order still held one unit
await setStock(vb, 1);
const loser = await newOrder(vb, 1);
await expireHolds(loser.order_id);
const winner = await newOrder(vb, 1);  // takes the last unit once the hold has run out
assert.equal(await event({ ref: winner.ref, status: "approved", amount: winner.total_cop_minor }), "paid");
assert.equal(await stockOf(vb), 0);
assert.equal(await event({ ref: loser.ref, status: "approved", amount: loser.total_cop_minor }), "paid_needs_review");
ord = await orderOf(loser.order_id);
assert.deepEqual([ord.payment_status, ord.fulfillment_status, ord.needs_review], ["approved", "canceled", true]);
assert.match(ord.review_reason, /reembolsa/i);
assert.equal((await paymentOf(loser.ref)).status, "approved");
assert.equal(await stockOf(vb), 0);
const neg = (await db.query(`select count(*)::int n from variants where stock_on_hand < 0`)).rows[0].n;
assert.equal(neg, 0);
ok("late approval after the stock was sold -> paid_needs_review, stock never negative");

// 10. Two buyers racing for the last unit ----------------------------------------
await setStock(vc, 1);
const racerA = await newOrder(vc, 1);
await expectError(newOrder(vc, 1), /insufficient_stock/, "second buyer cannot hold the last unit while the first holds it");
// Both reach approval (B via a separate order created after A's hold expired).
await expireHolds(racerA.order_id);
const racerB = await newOrder(vc, 1);
const [ra, rb] = [
  await event({ ref: racerB.ref, status: "approved", amount: racerB.total_cop_minor }),
  await event({ ref: racerA.ref, status: "approved", amount: racerA.total_cop_minor }),
];
assert.deepEqual([ra, rb], ["paid", "paid_needs_review"]);
assert.equal(await stockOf(vc), 0);
ok("two approvals for the last unit: exactly one paid, the other flagged, stock 0");

// 11. Double payment of one order ------------------------------------------------
await setStock(vd, 5);
const o7 = await newOrder(vd, 1);
await event({ ref: o7.ref, status: "declined", amount: o7.total_cop_minor, tx: "tx-o7a" });
await retry(o7.order_id, "iyc_o7_retry");
assert.equal(await event({ ref: "iyc_o7_retry", status: "approved", amount: o7.total_cop_minor }), "paid");
// The provider later approves the first reference too (e.g. a second tab).
assert.equal(await event({ ref: o7.ref, status: "approved", amount: o7.total_cop_minor, tx: "tx-o7b" }), "paid_needs_review");
assert.equal(await stockOf(vd), 4);
assert.match((await orderOf(o7.order_id)).review_reason, /dos veces/);
ok("a second approved payment for a paid order -> flagged, stock deducted once");

// 12. Voided / refunded ---------------------------------------------------------
// a) before shipping: stock returns.
await setStock(ve, 4);
const o8 = await newOrder(ve, 2);
await event({ ref: o8.ref, status: "approved", amount: o8.total_cop_minor, tx: "tx-o8" });
assert.equal(await stockOf(ve), 2);
assert.equal(await event({ ref: o8.ref, status: "voided", amount: o8.total_cop_minor, tx: "tx-o8" }), "refunded");
ord = await orderOf(o8.order_id);
assert.deepEqual([ord.payment_status, ord.fulfillment_status], ["voided", "refunded"]);
assert.equal(await stockOf(ve), 4);
const back = (await db.query(`select delta, reason from stock_movements where order_id=$1 order by id`, [o8.order_id])).rows;
assert.deepEqual(back.map((m) => [m.delta, m.reason]), [[-2, "order_paid"], [2, "payment_voided"]]);
assert.equal(await event({ ref: o8.ref, status: "voided", amount: o8.total_cop_minor, tx: "tx-o8", eventId: "tx-o8:VOIDED:again" }), "ignored");
assert.equal(await stockOf(ve), 4);
ok("voided before shipping -> refunded, stock returned once and audited");
// b) after shipping: stock stays, flagged.
const o9 = await newOrder(ve, 1);
await event({ ref: o9.ref, status: "approved", amount: o9.total_cop_minor, tx: "tx-o9" });
await as(ADMIN, "authenticated", () => db.query(`update orders set fulfillment_status='shipped' where id=$1`, [o9.order_id]));
assert.equal(await event({ ref: o9.ref, status: "refunded", amount: o9.total_cop_minor, tx: "tx-o9" }), "refunded");
ord = await orderOf(o9.order_id);
assert.deepEqual([ord.payment_status, ord.fulfillment_status, ord.needs_review], ["refunded", "refunded", true]);
assert.equal(await stockOf(ve), 3);
ok("refunded after shipping -> refunded, stock not returned, flagged for review");

// 13. Admin cancel of an unpaid order --------------------------------------------
await setStock(va, 1);
const o10 = await newOrder(va, 1);
await expectError(as(USER, "authenticated", () => db.query(`select cancel_unpaid_order($1)`, [o10.order_id])), /not authorized/, "non-admin user cannot cancel orders");
await expectError(as(ANON, "anon", () => db.query(`select cancel_unpaid_order($1)`, [o10.order_id])), /permission denied/, "anon cannot cancel orders");
await as(ADMIN, "authenticated", () => db.query(`select cancel_unpaid_order($1)`, [o10.order_id]));
ord = await orderOf(o10.order_id);
assert.deepEqual([ord.fulfillment_status, ord.payment_status, ord.cancel_reason], ["canceled", "expired", "admin"]);
assert.equal(await activeHolds(o10.order_id), 0);
assert.equal(await avail(va), 1);
ok("admin cancels an unpaid order -> canceled, stock released");
await expectError(as(ADMIN, "authenticated", () => db.query(`select cancel_unpaid_order($1)`, [o1.order_id])), /order_not_cancelable/, "admin cannot cancel a paid order");
assert.equal(await event({ ref: o10.ref, status: "approved", amount: o10.total_cop_minor }), "paid_needs_review");
ord = await orderOf(o10.order_id);
assert.deepEqual([ord.fulfillment_status, ord.needs_review], ["paid", true]);
ok("buyer paying after the admin canceled -> paid (stock was there) but flagged");
// Admin can clear the review flag but still not touch payment status.
await as(ADMIN, "authenticated", () => db.query(`update orders set needs_review=false where id=$1`, [o10.order_id]));
assert.equal((await orderOf(o10.order_id)).needs_review, false);
await expectError(as(ADMIN, "authenticated", () => db.query(`update orders set payment_status='refunded' where id=$1`, [o10.order_id])), /payment_status/, "admin still cannot change payment status");
ok("admin can mark a review as done");

// 14. Declined orders close after their window ----------------------------------
const o11 = await newOrder(vd, 1);
await event({ ref: o11.ref, status: "declined", amount: o11.total_cop_minor });
await as(SERVICE, "service_role", () => db.query(`select release_expired_reservations()`));
assert.equal((await orderOf(o11.order_id)).fulfillment_status, "awaiting_payment");
await expireHolds(o11.order_id);
await expectError(retry(o11.order_id, "iyc_o11_retry"), /payment_window_closed/, "no retry after the payment window closed");
await as(SERVICE, "service_role", () => db.query(`select release_expired_reservations()`));
ord = await orderOf(o11.order_id);
assert.deepEqual([ord.fulfillment_status, ord.payment_status, ord.cancel_reason], ["canceled", "declined", "expired"]);
ok("declined order is closed by release_expired_reservations once its window passes");

// 15. Admin can read the audit log, anon cannot --------------------------------
const adminEvents = await as(ADMIN, "authenticated", () => db.query(`select count(*)::int n from payment_events`));
assert.ok(adminEvents.rows[0].n > 0);
const anonEvents = await as(ANON, "anon", () => db.query(`select count(*)::int n from payment_events`));
assert.equal(anonEvents.rows[0].n, 0);
ok("payment events readable by the admin only");

void o4b;
console.log("\nALL PAYMENT TESTS PASSED");
