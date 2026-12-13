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

export type StatusTone = "action" | "waiting" | "done" | "off";

/**
 * What the seller sees for an order: one label, a colour tone and a
 * plain-language "what does this mean / what do I do" line. Display only;
 * the rules for moving between states live in ADMIN_TRANSITIONS and the
 * database.
 */
export function describeOrderStatus(
  fulfillment: FulfillmentStatus,
  payment: PaymentStatus,
): { label: string; tone: StatusTone; help: string } {
  if (fulfillment === "awaiting_payment") {
    if (payment === "pending") {
      return {
        label: "Esperando pago",
        tone: "waiting",
        help:
          "La clienta llegó a la página de pago, pero el pago todavía no se ha confirmado. " +
          "Los productos quedan apartados para ella 30 minutos. No tienes que hacer nada: " +
          "si paga, el pedido pasa solo a “Pagado”; si no, se cancela solo y el producto vuelve al inventario.",
      };
    }
    return {
      label: `Pago ${PAYMENT_LABELS[payment].toLowerCase()}`,
      tone: "off",
      help: "El pago no se completó. No prepares ni envíes este pedido.",
    };
  }

  switch (fulfillment) {
    case "paid":
      return {
        label: "Pagado: por preparar",
        tone: "action",
        help: "El pago está confirmado. Empaca el pedido y llévalo a Inter Rapidísimo.",
      };
    case "preparing":
      return {
        label: "En preparación",
        tone: "action",
        help: "Cuando lo entregues a Inter Rapidísimo, guarda el número de guía y márcalo como enviado.",
      };
    case "shipped":
      return {
        label: "Enviado",
        tone: "done",
        help: "Va en camino. Márcalo como entregado cuando la clienta lo reciba.",
      };
    case "delivered":
      return { label: "Entregado", tone: "done", help: "Pedido terminado. No hay nada más que hacer." };
    case "canceled":
      return {
        label: "Cancelado",
        tone: "off",
        help: "Este pedido se canceló (por ejemplo, la clienta no pagó a tiempo). No lo envíes.",
      };
    case "refunded":
      return { label: "Reembolsado", tone: "off", help: "Se le devolvió el dinero a la clienta. No lo envíes." };
  }
}
