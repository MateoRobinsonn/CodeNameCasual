// Unit checks for the buyer-facing payment state and the simulated
// checkout link signing. Run with the react-server condition so the
// "server-only" guard imports cleanly. Usage: npm run test:db
import assert from "node:assert/strict";

process.env.ORDER_LINK_SECRET = "test-secret-test-secret-test-secret-123";
delete process.env.WOMPI_PUBLIC_KEY;

const { buyerPaymentState } = await import("../../lib/orders/payment.ts");
const { SimulatedProvider, verifySimulatedCheckout, isSafeReturnPath } = await import("../../lib/payments/simulated.ts");
const ok = (label) => console.log("ok  -", label);

const now = new Date("2026-12-16T15:00:00Z");
const later = "2026-12-16T15:20:00Z";
const earlier = "2026-12-16T14:40:00Z";
const provider = { name: "wompi", isTestMode: false };
const base = {
  id: "o1", order_number: "IYC-1001", buyer_name: "Ana", buyer_email: "a@x.co", buyer_phone: "3000000000",
  total_cop_minor: 100, payment_status: "pending", fulfillment_status: "awaiting_payment", cancel_reason: null,
  payments: [{ provider: "wompi", provider_reference: "ref1", provider_transaction_id: null, status: "pending", amount_cop_minor: 100, created_at: earlier }],
  inventory_reservations: [{ expires_at: later, status: "active" }],
};
const state = (patch, p = provider) => buyerPaymentState({ ...base, ...patch }, p, now);

assert.equal(state({}).kind, "pay");
assert.equal(state({}).checkout.reference, "ref1");
ok("pending with an active hold and a fresh attempt -> pay link");
assert.equal(state({}, null).kind, "unavailable");
ok("no provider -> payment coming soon");
assert.equal(state({ payments: [{ ...base.payments[0], provider: "none" }] }).kind, "start");
ok("attempt created for another provider -> start a new attempt");
assert.equal(state({ payments: [{ ...base.payments[0], provider_transaction_id: "tx" }] }).kind, "processing");
ok("provider reported pending -> processing, no second payment");
assert.equal(state({ inventory_reservations: [{ expires_at: earlier, status: "active" }] }).kind, "expired");
ok("hold ran out -> expired");
assert.deepEqual(state({ payment_status: "declined", inventory_reservations: [{ expires_at: later, status: "released" }] }), { kind: "declined", canRetry: true });
assert.deepEqual(state({ payment_status: "declined", inventory_reservations: [{ expires_at: earlier, status: "released" }] }), { kind: "declined", canRetry: false });
ok("declined -> retry only inside the payment window");
assert.equal(state({ payment_status: "approved", fulfillment_status: "paid" }).kind, "paid");
assert.equal(state({ payment_status: "approved", fulfillment_status: "canceled" }).kind, "paid_review");
assert.equal(state({ payment_status: "expired", fulfillment_status: "canceled", cancel_reason: "admin" }).kind, "canceled");
assert.equal(state({ payment_status: "voided", fulfillment_status: "refunded" }).kind, "refunded");
ok("paid / paid but needs review / canceled / refunded");

const sim = new SimulatedProvider();
const url = new URL(sim.buildCheckoutUrl({ orderId: "o1", reference: "iyc_abc", amountCopMinor: 12345, buyerEmail: "", buyerName: "", buyerPhone: "", returnPath: "/pedido/IYC-1001?t=tok" }), "http://x");
assert.equal(url.pathname, "/pago-simulado");
const params = Object.fromEntries(url.searchParams);
assert.deepEqual(verifySimulatedCheckout(params)?.amountCopMinor, 12345);
ok("simulated checkout link verifies");
assert.equal(verifySimulatedCheckout({ ...params, amount: "1" }), null);
assert.equal(verifySimulatedCheckout({ ...params, back: "/admin" }), null);
assert.equal(verifySimulatedCheckout({ ...params, exp: String(Date.now() - 1) }), null);
ok("tampered amount, return path or expiry is rejected");
assert.equal(isSafeReturnPath("//evil.example"), false);
assert.equal(isSafeReturnPath("/\\evil.example"), false);
assert.equal(isSafeReturnPath("https://evil.example"), false);
assert.equal(isSafeReturnPath("/pedido/IYC-1?t=a"), true);
ok("only same-site return paths");
process.env.WOMPI_PUBLIC_KEY = "pub_prod_x";
assert.throws(() => new SimulatedProvider(), /live Wompi keys/);
ok("simulated provider refuses to run next to live Wompi keys");

console.log("\nALL PAYMENT STATE TESTS PASSED");
