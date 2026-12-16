// Checks lib/payments/wompi-signature.ts against the worked examples in
// Wompi's official docs (values copied from the pages below, December 2026).
// Node runs the .ts file directly (type stripping). Usage: npm run test:db
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  wompiIntegritySignature,
  wompiEventChecksum,
  wompiEventChecksumInput,
  verifyWompiEventChecksum,
} from "../../lib/payments/wompi-signature.ts";

const ok = (label) => console.log("ok  -", label);

// https://docs.wompi.co/docs/colombia/widget-checkout-web/ ("Paso 3" example)
assert.equal(
  wompiIntegritySignature({
    reference: "sk8-438k4-xmxm392-sn2m",
    amountInCents: 2490000,
    currency: "COP",
    integritySecret: "prod_integrity_Z5mMke9x0k8gpErbDqwrJXMqsI6SFli6",
  }),
  "37c8407747e595535433ef8f6a811d853cd943046624a0ec04662b17bbf33bf5",
);
ok("integrity signature matches the Web Checkout docs example");

// https://docs.wompi.co/docs/colombia/eventos/ (transaction.updated example)
const event = {
  event: "transaction.updated",
  data: {
    transaction: {
      id: "1234-1610641025-49201",
      amount_in_cents: 4490000,
      reference: "MZQ3X2DE2SMX",
      customer_email: "juan.perez@gmail.com",
      currency: "COP",
      payment_method_type: "NEQUI",
      redirect_url: "https://mitienda.com.co/pagos/redireccion",
      status: "APPROVED",
      shipping_address: null,
      payment_link_id: null,
      payment_source_id: null,
    },
  },
  environment: "prod",
  signature: {
    properties: ["transaction.id", "transaction.status", "transaction.amount_in_cents"],
    // The docs print 3476DDA5…8BD0 as the result, but that is not the
    // SHA-256 of their own "Paso 3" string (the page calls the values "por
    // ejemplo"). We check the documented concatenation exactly, and use the
    // real SHA-256 of it as the checksum.
    checksum: createHash("sha256")
      .update("1234-1610641025-49201APPROVED44900001530291411prod_events_OcHnIzeBl5socpwByQ4hA52Em3USQ93Z")
      .digest("hex")
      .toUpperCase(),
  },
  timestamp: 1530291411,
  sent_at: "2018-07-20T16:45:05.000Z",
};
const secret = "prod_events_OcHnIzeBl5socpwByQ4hA52Em3USQ93Z";

assert.equal(
  wompiEventChecksumInput(event, secret),
  "1234-1610641025-49201APPROVED44900001530291411prod_events_OcHnIzeBl5socpwByQ4hA52Em3USQ93Z",
);
ok("event checksum input matches the Events docs example (\"Paso 3\")");
assert.equal(wompiEventChecksum(event, secret), event.signature.checksum.toLowerCase());
ok("event checksum is the SHA-256 hex of that input");
assert.equal(verifyWompiEventChecksum(event, secret), true);
assert.equal(verifyWompiEventChecksum(event, secret, event.signature.checksum), true);
ok("verification accepts the example (body and X-Event-Checksum header)");

assert.equal(verifyWompiEventChecksum(event, "prod_events_wrong"), false);
ok("wrong events secret is rejected");
const tampered = structuredClone(event);
tampered.data.transaction.amount_in_cents = 100;
assert.equal(verifyWompiEventChecksum(tampered, secret), false);
ok("tampered amount is rejected");
const tamperedStatus = structuredClone(event);
tamperedStatus.data.transaction.status = "DECLINED";
assert.equal(verifyWompiEventChecksum(tamperedStatus, secret), false);
ok("tampered status is rejected");
assert.equal(verifyWompiEventChecksum(event, secret, "00".repeat(32)), false);
ok("mismatching header checksum is rejected");
assert.equal(verifyWompiEventChecksum({ ...event, signature: { properties: [], checksum: "x" } }, secret), false);
assert.equal(verifyWompiEventChecksum({ ...event, timestamp: undefined }, secret), false);
ok("events without properties or timestamp are rejected");

console.log("\nALL WOMPI SIGNATURE TESTS PASSED");
