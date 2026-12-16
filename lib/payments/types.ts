export type CheckoutRequest = {
  orderId: string;
  reference: string;
  amountCopMinor: number;
  buyerEmail: string;
  buyerName: string;
  /** 10-digit Colombian mobile number, as stored on the order. */
  buyerPhone: string;
  /** Site-relative path the buyer returns to, e.g. "/pedido/IYC-1001?t=…". */
  returnPath: string;
};

/** Transaction states as reported by a provider, normalized. */
export type PaymentEventStatus =
  | "approved"
  | "declined"
  | "pending"
  | "voided"
  | "error";

export type NormalizedPaymentEvent = {
  /**
   * Stable id for "this transaction reached this state", e.g.
   * "<transaction id>:APPROVED". A webhook and a return-URL lookup of the
   * same approval share it, so the database processes it once.
   */
  eventId: string;
  reference: string;
  providerTransactionId: string;
  status: PaymentEventStatus;
  amountCopMinor: number;
  currency: string;
  /** Short, non-sensitive details kept for the audit log. */
  metadata: {
    payment_method_type?: string;
    environment?: string;
    sent_at?: string;
  };
};

/** @deprecated kept for older imports; use NormalizedPaymentEvent. */
export type NormalizedWebhookEvent = NormalizedPaymentEvent;

/**
 * Adapter boundary so a provider swap (Mercado Pago, Bold) only touches one
 * file, per AGENTS.md's "keep payment code behind an adapter" guidance.
 * Nothing calling this interface should know which provider is behind it.
 */
export interface PaymentProvider {
  /** Stored on payments.provider, e.g. "wompi". */
  readonly name: string;

  /** True for the test-only simulated provider (no real money moves). */
  readonly isTestMode: boolean;

  /** Returns the URL to send the buyer to for hosted checkout. */
  buildCheckoutUrl(request: CheckoutRequest): string;

  /** Verifies the webhook's signature against the raw request body. */
  verifyWebhookSignature(rawBody: string, headers?: Headers): boolean;

  /**
   * Parses a verified webhook body into a provider-agnostic shape. Returns
   * null for event types this store doesn't act on.
   */
  parseWebhookEvent(rawBody: string): NormalizedPaymentEvent | null;

  /**
   * Looks a transaction up server-to-server (used when the buyer comes back
   * from checkout). Returns null when it doesn't exist or lookups aren't
   * configured; throws on transient errors.
   */
  fetchTransaction(transactionId: string): Promise<NormalizedPaymentEvent | null>;
}
