import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type {
  CheckoutRequest,
  NormalizedPaymentEvent,
  PaymentProvider,
} from "@/lib/payments/types";

/**
 * Test-only payment provider so the whole purchase flow (hold → pay →
 * paid/declined/pending → seller notification) can be tried before the
 * seller has a Wompi account. No money moves. Its "checkout" is our own page,
 * /pago-simulado, whose buttons feed the same processPaymentEvent() the Wompi
 * webhook uses.
 *
 * lib/payments/index.ts only selects it outside production (or when
 * PAYMENT_PROVIDER=simulated is set on purpose), and it refuses to run next
 * to live Wompi keys.
 *
 * The checkout link is HMAC-signed with ORDER_LINK_SECRET (same style as
 * lib/orders/access.ts), so the reference, amount and return path can't be
 * edited in the address bar, and it expires.
 */

const LINK_LIFETIME_MS = 2 * 60 * 60 * 1000;

function secret() {
  const value = process.env.ORDER_LINK_SECRET;
  if (!value || value.length < 32) {
    throw new Error("Missing ORDER_LINK_SECRET (at least 32 characters). See .env.example.");
  }
  return value;
}

export function assertSimulatedAllowed() {
  if (process.env.WOMPI_PUBLIC_KEY?.startsWith("pub_prod_")) {
    throw new Error("Simulated payments are disabled while live Wompi keys are configured.");
  }
}

export type SimulatedCheckout = {
  reference: string;
  amountCopMinor: number;
  returnPath: string;
  expiresAt: number;
};

function sign(c: SimulatedCheckout) {
  return createHmac("sha256", secret())
    .update(`simulated-checkout:${c.reference}:${c.amountCopMinor}:${c.returnPath}:${c.expiresAt}`)
    .digest("base64url");
}

/** Only same-site paths: no "//host" or "/\host" tricks. */
export function isSafeReturnPath(path: string) {
  return /^\/(?![/\\])[^\s]*$/.test(path) && path.length <= 300;
}

export function verifySimulatedCheckout(params: {
  ref?: unknown;
  amount?: unknown;
  back?: unknown;
  exp?: unknown;
  sig?: unknown;
}): SimulatedCheckout | null {
  const { ref, amount, back, exp, sig } = params;
  if (
    typeof ref !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(ref) ||
    typeof amount !== "string" || !/^\d{1,12}$/.test(amount) ||
    typeof back !== "string" || !isSafeReturnPath(back) ||
    typeof exp !== "string" || !/^\d{1,15}$/.test(exp) ||
    typeof sig !== "string"
  ) {
    return null;
  }
  const checkout = {
    reference: ref,
    amountCopMinor: Number(amount),
    returnPath: back,
    expiresAt: Number(exp),
  };
  if (checkout.expiresAt < Date.now()) return null;
  const expected = Buffer.from(sign(checkout));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return checkout;
}

export class SimulatedProvider implements PaymentProvider {
  readonly name = "simulated";
  readonly isTestMode = true;

  constructor() {
    assertSimulatedAllowed();
  }

  buildCheckoutUrl(request: CheckoutRequest): string {
    const checkout: SimulatedCheckout = {
      reference: request.reference,
      amountCopMinor: request.amountCopMinor,
      returnPath: request.returnPath,
      expiresAt: Date.now() + LINK_LIFETIME_MS,
    };
    const params = new URLSearchParams({
      ref: checkout.reference,
      amount: String(checkout.amountCopMinor),
      back: checkout.returnPath,
      exp: String(checkout.expiresAt),
      sig: sign(checkout),
    });
    return `/pago-simulado?${params.toString()}`;
  }

  // There is no external webhook for simulated payments.
  verifyWebhookSignature(): boolean {
    return false;
  }

  parseWebhookEvent(): NormalizedPaymentEvent | null {
    return null;
  }

  // The simulated "provider" keeps no state outside our database.
  async fetchTransaction(): Promise<NormalizedPaymentEvent | null> {
    return null;
  }
}
