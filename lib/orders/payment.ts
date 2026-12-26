import "server-only";
import { randomBytes } from "node:crypto";
import type { PaymentProvider } from "@/lib/payments/types";
import type {
  CancelReason,
  FulfillmentStatus,
  PaymentStatus,
  ReservationStatus,
} from "@/lib/supabase/types";

/** Stock hold for a new payment attempt; same window as checkout. */
export const PAYMENT_ATTEMPT_MINUTES = 30;

/** Unique, unguessable reference sent to the payment provider. */
export function newPaymentReference() {
  return `iyc_${randomBytes(12).toString("hex")}`;
}

export type BuyerOrder = {
  id: string;
  order_number: string;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string;
  total_cop_minor: number;
  payment_status: PaymentStatus;
  fulfillment_status: FulfillmentStatus;
  cancel_reason: CancelReason | null;
  payments: {
    provider: string;
    provider_reference: string;
    provider_transaction_id: string | null;
    status: PaymentStatus;
    amount_cop_minor: number;
    created_at: string;
  }[];
  inventory_reservations: { expires_at: string; status: ReservationStatus }[];
};

/**
 * What the buyer can do with an order right now. Display logic only: every
 * action re-checks the rules in the database (start_payment_attempt,
 * apply_payment_event).
 */
export type BuyerPaymentState =
  /** Hold active and a payment attempt ready: link straight to checkout. */
  | { kind: "pay"; holdUntil: string; checkout: { reference: string; amountCopMinor: number } }
  /** Hold active but a new attempt must be created first (server action). */
  | { kind: "start"; holdUntil: string }
  /** Hold active but no payment provider is configured. */
  | { kind: "unavailable"; holdUntil: string }
  /** The provider reported the payment as in progress (PSE / Nequi). */
  | { kind: "processing"; reference: string; amountCopMinor: number }
  /** Last payment was declined; retry possible while the window is open. */
  | { kind: "declined"; canRetry: boolean }
  | { kind: "paid" }
  /** Payment taken but the order can't be shipped (stock sold meanwhile). */
  | { kind: "paid_review" }
  | { kind: "refunded" }
  | { kind: "canceled" }
  | { kind: "expired" };

export function buyerPaymentState(
  order: BuyerOrder,
  provider: PaymentProvider | null,
  now = new Date(),
): BuyerPaymentState {
  if (order.fulfillment_status === "refunded") return { kind: "refunded" };
  if (order.payment_status === "approved") {
    return order.fulfillment_status === "canceled" ? { kind: "paid_review" } : { kind: "paid" };
  }
  if (order.fulfillment_status === "canceled") {
    return order.cancel_reason === "admin" ? { kind: "canceled" } : { kind: "expired" };
  }
  if (order.fulfillment_status !== "awaiting_payment") return { kind: "paid" };

  const inFlight = order.payments.find(
    (p) => p.status === "pending" && p.provider_transaction_id !== null,
  );
  if (inFlight) {
    return {
      kind: "processing",
      reference: inFlight.provider_reference,
      amountCopMinor: inFlight.amount_cop_minor,
    };
  }

  const activeHolds = order.inventory_reservations
    .filter((r) => r.status === "active" && new Date(r.expires_at) > now)
    .map((r) => r.expires_at)
    .sort();
  const windowOpen = order.inventory_reservations.some((r) => new Date(r.expires_at) > now);

  if (order.payment_status === "declined") {
    return { kind: "declined", canRetry: windowOpen && provider !== null };
  }
  if (order.payment_status !== "pending" || activeHolds.length === 0) {
    return { kind: "expired" };
  }

  const holdUntil = activeHolds[0];
  if (!provider) return { kind: "unavailable", holdUntil };

  const reusable = [...order.payments]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .find(
      (p) =>
        p.status === "pending" &&
        p.provider === provider.name &&
        p.provider_transaction_id === null,
    );
  if (reusable) {
    return {
      kind: "pay",
      holdUntil,
      checkout: { reference: reusable.provider_reference, amountCopMinor: reusable.amount_cop_minor },
    };
  }
  return { kind: "start", holdUntil };
}
