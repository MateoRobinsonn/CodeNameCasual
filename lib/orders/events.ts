import "server-only";
import { sendOrderNotification } from "@/lib/notifications";

/**
 * Runs once a payment for the order is confirmed by the provider
 * (processPaymentEvent outcome 'paid' or 'paid_needs_review'). May run more
 * than once for the same order (e.g. a double payment); every step here must
 * be idempotent. sendOrderNotification is deduplicated per order/template.
 *
 * Add further "order paid" side effects here (e.g. the buyer's confirmation
 * email), not in the webhook or the order page.
 */
export async function onOrderPaid(orderId: string): Promise<void> {
  // Seller alert: order number, items and a link to the admin order (no
  // buyer address in the message; she reads it after signing in).
  await sendOrderNotification({
    orderId,
    recipient: "seller",
    template: "seller_order_paid",
  });
}
