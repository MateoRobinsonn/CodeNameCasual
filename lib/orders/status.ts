import type { FulfillmentStatus, PaymentStatus } from "@/lib/supabase/types";

export const FULFILLMENT_LABELS: Record<FulfillmentStatus, string> = {
  awaiting_payment: "Esperando pago",
  paid: "Pagado",
  preparing: "En preparación",
  shipped: "Enviado",
  delivered: "Entregado",
  canceled: "Cancelado",
  refunded: "Reembolsado",
};

export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  pending: "Pendiente",
  approved: "Aprobado",
  declined: "Rechazado",
  expired: "Vencido",
  refunded: "Reembolsado",
  voided: "Anulado",
};

/**
 * Fulfillment steps the seller can take by hand. Everything else (marking an
 * order paid, expiring or refunding it) comes from the payment integration.
 * Keep in sync with guard_order_update() in migration 0003, which enforces
 * the same rule in the database.
 */
export const ADMIN_TRANSITIONS: Partial<
  Record<FulfillmentStatus, FulfillmentStatus[]>
> = {
  paid: ["preparing", "shipped"],
  preparing: ["shipped"],
  shipped: ["delivered"],
};

export function canAdminTransition(
  from: FulfillmentStatus,
  to: FulfillmentStatus,
) {
  return ADMIN_TRANSITIONS[from]?.includes(to) ?? false;
}
