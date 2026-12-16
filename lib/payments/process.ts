import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { onOrderPaid } from "@/lib/orders/events";
import type { NormalizedPaymentEvent } from "@/lib/payments/types";
import type { PaymentEventOutcome } from "@/lib/supabase/types";

export type PaymentEventSource = "webhook" | "return" | "simulated";

export type ProcessResult = {
  outcome: PaymentEventOutcome;
  /** Set whenever the reference belongs to one of our orders. */
  orderId: string | null;
};

/**
 * The one place a provider-confirmed transaction state turns into order,
 * payment and stock changes. Used by the Wompi webhook, the return-URL
 * reconciliation on the order page and the simulated checkout, so all three
 * behave identically.
 *
 * Callers must only pass events they verified themselves (webhook checksum,
 * server-to-server lookup with the private key, or a signed simulated
 * checkout link). Everything else (idempotency, amount check, stock commit,
 * holds) happens atomically in apply_payment_event (migration 0004).
 *
 * Throws on database errors so the webhook can answer non-2xx and be retried.
 */
export async function processPaymentEvent(
  provider: string,
  event: NormalizedPaymentEvent,
  source: PaymentEventSource,
): Promise<ProcessResult> {
  const db = createAdminClient();

  const { data: outcome, error } = await db.rpc("apply_payment_event", {
    p_provider: provider,
    p_event_id: event.eventId,
    p_reference: event.reference,
    p_transaction_id: event.providerTransactionId,
    p_status: event.status,
    p_amount_cop_minor: event.amountCopMinor,
    p_metadata: {
      source,
      currency: event.currency,
      ...event.metadata,
    },
  });
  if (error || !outcome) {
    throw new Error(`apply_payment_event failed: ${error?.message ?? "no result"}`);
  }

  const { data: payment } = await db
    .from("payments")
    .select("order_id")
    .eq("provider_reference", event.reference)
    .eq("provider", provider)
    .maybeSingle();
  const orderId = payment?.order_id ?? null;

  if (outcome === "unknown_reference" || outcome === "amount_mismatch") {
    console.warn(`Payment event ${event.eventId} (${provider}, ${source}): ${outcome}`);
  }

  if ((outcome === "paid" || outcome === "paid_needs_review") && orderId) {
    // The payment is already committed in the database; a notification
    // problem must not make the provider retry (it would only see
    // 'duplicate'). Failed notifications stay visible and retryable in the
    // admin order page.
    try {
      await onOrderPaid(orderId);
    } catch (notifyError) {
      console.error("onOrderPaid failed for order", orderId, notifyError);
    }
  }

  return { outcome, orderId };
}
