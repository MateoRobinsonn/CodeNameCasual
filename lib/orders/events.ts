import "server-only";
import { notifyOrderPaid, sendOrderNotification } from "@/lib/notifications";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Runs once a payment for the order is confirmed by the provider
 * (processPaymentEvent outcome 'paid' or 'paid_needs_review'). May run more
 * than once for the same order (e.g. a double payment); every step here must
 * be idempotent. Notifications are deduplicated per order/template.
 *
 * Add further "order paid" side effects here, not in the webhook or the
 * order page.
 */
export async function onOrderPaid(orderId: string): Promise<void> {
  const db = createAdminClient();
  const { data: order } = await db
    .from("orders")
    .select("needs_review")
    .eq("id", orderId)
    .maybeSingle();

  if (order?.needs_review) {
    // Money was taken but the order can't simply ship (stock sold after the
    // hold expired, double payment, paid after cancel). Alert only the
    // seller; a "confirmed, we're preparing it" email to the buyer would be
    // a promise she may not be able to keep. She contacts the buyer herself.
    await sendOrderNotification({
      orderId,
      recipient: "seller",
      template: "seller_order_paid",
    });
    return;
  }

  // Seller alert (no buyer address) + buyer confirmation.
  await notifyOrderPaid(orderId);
}
