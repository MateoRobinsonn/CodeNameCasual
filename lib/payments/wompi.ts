import "server-only";
import { z } from "zod";
import { siteUrl } from "@/lib/shipping";
import {
  verifyWompiEventChecksum,
  wompiIntegritySignature,
} from "@/lib/payments/wompi-signature";
import type {
  CheckoutRequest,
  NormalizedPaymentEvent,
  PaymentEventStatus,
  PaymentProvider,
} from "@/lib/payments/types";

// Wompi Colombia, checked against docs.wompi.co in December 2026:
//   * Web Checkout: GET https://checkout.wompi.co/p/ with public-key,
//     currency, amount-in-cents, reference, signature:integrity and optional
//     redirect-url / customer-data:*. Same URL for sandbox and production;
//     the public key decides the environment.
//     https://docs.wompi.co/docs/colombia/widget-checkout-web/
//   * The buyer comes back to redirect-url with ?id=<transaction id>; that is
//     informational only.
//   * Events (webhooks): transaction.updated, checksum per
//     lib/payments/wompi-signature.ts. Wompi retries on any non-200 answer
//     (3 times within 24 h). https://docs.wompi.co/docs/colombia/eventos/
//   * API base URLs: https://sandbox.wompi.co/v1 and
//     https://production.wompi.co/v1; key prefixes pub_test_/prv_test_ and
//     pub_prod_/prv_prod_. https://docs.wompi.co/docs/colombia/ambientes-y-llaves/
//   * GET /v1/transactions/{id} only works with the PRIVATE key from the
//     server (public key or no auth returns 404).
//     https://docs.wompi.co/docs/colombia/seguimiento-de-transacciones/
//
// TODO(verify with a sandbox account): the "Authorization: Bearer <private
// key>" header and the { data: { … } } response envelope of
// GET /v1/transactions/{id} come from Wompi's API reference / third-party
// SDKs, not from a guide page we could read in full. The response is
// validated with zod below, so a different shape fails loudly (and the
// webhook still confirms the payment).

const CHECKOUT_URL = "https://checkout.wompi.co/p/";
const CURRENCY = "COP";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}. See .env.example.`);
  return value;
}

export function wompiEnvironment(publicKey: string): "sandbox" | "production" {
  if (publicKey.startsWith("pub_prod_")) return "production";
  if (publicKey.startsWith("pub_test_")) return "sandbox";
  throw new Error("WOMPI_PUBLIC_KEY must start with pub_test_ or pub_prod_.");
}

const STATUS_MAP: Record<string, PaymentEventStatus> = {
  APPROVED: "approved",
  DECLINED: "declined",
  PENDING: "pending",
  VOIDED: "voided",
  ERROR: "error",
};

const transactionSchema = z.object({
  id: z.string().min(1).max(100),
  reference: z.string().min(1).max(100),
  status: z.string(),
  amount_in_cents: z.number().int().nonnegative(),
  currency: z.string(),
  payment_method_type: z.string().nullish(),
});

const eventSchema = z.object({
  event: z.string(),
  data: z.object({ transaction: transactionSchema }),
  environment: z.string().nullish(),
  sent_at: z.string().nullish(),
});

function normalize(
  transaction: z.infer<typeof transactionSchema>,
  extra: { environment?: string | null; sentAt?: string | null },
): NormalizedPaymentEvent {
  // Unknown statuses are treated as "error" (declined), never as approved.
  const status = STATUS_MAP[transaction.status] ?? "error";
  return {
    eventId: `${transaction.id}:${transaction.status}`,
    reference: transaction.reference,
    providerTransactionId: transaction.id,
    status,
    amountCopMinor: transaction.amount_in_cents,
    currency: transaction.currency,
    metadata: {
      payment_method_type: transaction.payment_method_type ?? undefined,
      environment: extra.environment ?? undefined,
      sent_at: extra.sentAt ?? undefined,
    },
  };
}

export class WompiProvider implements PaymentProvider {
  readonly name = "wompi";
  readonly isTestMode = false;

  buildCheckoutUrl(request: CheckoutRequest): string {
    const publicKey = requireEnv("WOMPI_PUBLIC_KEY");
    wompiEnvironment(publicKey);
    const signature = wompiIntegritySignature({
      reference: request.reference,
      amountInCents: request.amountCopMinor,
      currency: CURRENCY,
      integritySecret: requireEnv("WOMPI_INTEGRITY_SECRET"),
    });

    const params = new URLSearchParams({
      "public-key": publicKey,
      currency: CURRENCY,
      "amount-in-cents": String(request.amountCopMinor),
      reference: request.reference,
      "signature:integrity": signature,
      "redirect-url": siteUrl(request.returnPath),
      "customer-data:email": request.buyerEmail,
      "customer-data:full-name": request.buyerName,
      "customer-data:phone-number": request.buyerPhone,
      "customer-data:phone-number-prefix": "+57",
    });
    // Not sent: expiration-time. It would have to be part of the signature
    // and would cut off PSE/Nequi payments that run past the stock hold;
    // late approvals are handled by apply_payment_event instead.

    return `${CHECKOUT_URL}?${params.toString()}`;
  }

  verifyWebhookSignature(rawBody: string, headers?: Headers): boolean {
    const eventsSecret = requireEnv("WOMPI_EVENTS_SECRET");
    let event: unknown;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return false;
    }
    if (!event || typeof event !== "object") return false;
    return verifyWompiEventChecksum(
      event as Parameters<typeof verifyWompiEventChecksum>[0],
      eventsSecret,
      headers?.get("x-event-checksum"),
    );
  }

  parseWebhookEvent(rawBody: string): NormalizedPaymentEvent | null {
    const raw = JSON.parse(rawBody) as { event?: unknown };
    if (raw?.event !== "transaction.updated") return null;
    const event = eventSchema.parse(raw);
    return normalize(event.data.transaction, {
      environment: event.environment,
      sentAt: event.sent_at,
    });
  }

  async fetchTransaction(transactionId: string): Promise<NormalizedPaymentEvent | null> {
    if (!/^[A-Za-z0-9-]{1,64}$/.test(transactionId)) return null;
    const privateKey = process.env.WOMPI_PRIVATE_KEY;
    if (!privateKey) {
      console.warn("WOMPI_PRIVATE_KEY is not set; relying on the webhook only.");
      return null;
    }
    const environment = wompiEnvironment(requireEnv("WOMPI_PUBLIC_KEY"));
    const expectedPrefix = environment === "production" ? "prv_prod_" : "prv_test_";
    if (!privateKey.startsWith(expectedPrefix)) {
      throw new Error(`WOMPI_PRIVATE_KEY must start with ${expectedPrefix} to match WOMPI_PUBLIC_KEY.`);
    }

    const base = environment === "production"
      ? "https://production.wompi.co/v1"
      : "https://sandbox.wompi.co/v1";
    const response = await fetch(`${base}/transactions/${encodeURIComponent(transactionId)}`, {
      headers: { Authorization: `Bearer ${privateKey}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Wompi transaction lookup failed: HTTP ${response.status}`);

    const body = z.object({ data: transactionSchema }).parse(await response.json());
    return normalize(body.data, { environment: environment === "production" ? "prod" : "test" });
  }
}
