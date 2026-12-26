import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { orderStatusPath } from "@/lib/orders/access";
import { siteUrl } from "@/lib/shipping";
import { decideClaim } from "@/lib/notifications/claim";
import { isPlausibleEmail, resolveEmailSender } from "@/lib/notifications/senders";
import { renderTemplate, type TemplateOrder } from "@/lib/notifications/templates";
import type { NotificationTemplate } from "@/lib/notifications/types";
import type { NotificationRecipient } from "@/lib/supabase/types";

export { getEmailSender } from "@/lib/notifications/senders";

export type NotificationResult =
  | "sent"
  | "already_sent"
  | "in_progress"
  | "not_configured"
  | "failed";

/**
 * Sends one order notification at most once. The notifications table has a
 * unique (order, recipient, channel, template) row; a request must "claim"
 * that row (pending/failed -> sending) before calling the provider, so
 * repeated saves or concurrent requests can't send duplicates. A row left in
 * 'sending' by a crashed request becomes claimable again after
 * STALE_CLAIM_MINUTES (lib/notifications/claim.ts, migration 0006).
 *
 * Never throws: unexpected errors are logged and reported as "failed".
 * Must be called from trusted server code (it uses the service role).
 */
export async function sendOrderNotification(params: {
  orderId: string;
  recipient: NotificationRecipient;
  template: NotificationTemplate;
}): Promise<NotificationResult> {
  try {
    return await sendOnce(params);
  } catch (error) {
    console.error("[notifications] unexpected error", params.template, params.recipient, error);
    return "failed";
  }
}

async function sendOnce(params: {
  orderId: string;
  recipient: NotificationRecipient;
  template: NotificationTemplate;
}): Promise<NotificationResult> {
  const db = createAdminClient();
  const key = {
    order_id: params.orderId,
    recipient_type: params.recipient,
    channel: "email" as const,
    template: params.template,
  };

  await db
    .from("notifications")
    .upsert(key, {
      onConflict: "order_id,recipient_type,channel,template",
      ignoreDuplicates: true,
    });

  const { data: row } = await db
    .from("notifications")
    .select("id, status, attempts, updated_at")
    .match(key)
    .single();
  if (!row) return "failed";

  const decision = decideClaim(row);
  if (decision.action === "already_sent") return "already_sent";
  if (decision.action === "in_progress") return "in_progress";

  const choice = resolveEmailSender();
  if (!choice.sender) {
    // Leave the row as it is (pending/failed) so it can be retried after setup.
    await db.from("notifications").update({ last_error: choice.reason }).eq("id", row.id);
    return "not_configured";
  }

  // Claim: only succeeds if nobody else changed the row since we read it.
  // A stale 'sending' row must also still be stale, so a request that just
  // claimed it can't be overtaken.
  let claim = db
    .from("notifications")
    .update({ status: "sending", attempts: row.attempts + 1 })
    .eq("id", row.id)
    .eq("status", row.status)
    .eq("attempts", row.attempts);
  if (decision.action === "reclaim_stale") claim = claim.lt("updated_at", decision.staleBefore);
  const { data: claimed } = await claim.select("id");
  if (!claimed || claimed.length === 0) return "in_progress";

  try {
    const order = await loadTemplateOrder(params.orderId);
    const to = recipientAddress(params.recipient, order);
    const content = renderTemplate(params.template, order, {
      orderStatusUrl: siteUrl(orderStatusPath(order.order_number, order.id)),
      adminOrderUrl: siteUrl(`/admin/pedidos/${order.id}`),
    });
    const { providerMessageId } = await choice.sender.send({
      to,
      ...content,
      idempotencyKey: decision.idempotencyKey,
    });

    await db
      .from("notifications")
      .update({
        status: "sent",
        sent_at: new Date().toISOString(),
        provider_message_id: providerMessageId,
        last_error: null,
      })
      .eq("id", row.id);
    return "sent";
  } catch (error) {
    await db
      .from("notifications")
      .update({
        status: "failed",
        last_error: error instanceof Error ? error.message.slice(0, 500) : "Error",
      })
      .eq("id", row.id);
    return "failed";
  }
}

function recipientAddress(recipient: NotificationRecipient, order: TemplateOrder): string {
  if (recipient === "buyer") {
    const email = order.buyer_email?.trim();
    if (!isPlausibleEmail(email)) throw new Error("El correo de la clienta en el pedido no es válido.");
    return email;
  }
  const seller = process.env.SELLER_NOTIFICATION_EMAIL?.trim();
  if (!seller) {
    throw new Error(
      "Falta SELLER_NOTIFICATION_EMAIL: configura en el servidor el correo donde quieres recibir los avisos de pedidos.",
    );
  }
  if (!isPlausibleEmail(seller)) {
    throw new Error("SELLER_NOTIFICATION_EMAIL no es un correo válido (una sola dirección, ej.: ventas@tudominio.co).");
  }
  return seller;
}

export type OrderPaidNotifications = {
  seller: NotificationResult;
  buyer: NotificationResult;
};

/**
 * Call once the provider has confirmed the payment (webhook/verified
 * transaction), after the order is marked paid. Sends the seller's "order
 * paid" alert and the buyer's confirmation, each at most once per order, so
 * it is safe to call again for a repeated webhook. Never throws; results
 * other than "sent"/"already_sent" stay visible and retryable on the admin
 * order page.
 */
export async function notifyOrderPaid(orderId: string): Promise<OrderPaidNotifications> {
  // Defensive: these emails say the payment was approved, so check it here
  // too rather than trusting every caller.
  try {
    const { data } = await createAdminClient()
      .from("orders")
      .select("payment_status")
      .eq("id", orderId)
      .maybeSingle();
    if (data?.payment_status !== "approved") {
      console.error("[notifications] notifyOrderPaid skipped: payment not approved", orderId);
      return { seller: "failed", buyer: "failed" };
    }
  } catch (error) {
    console.error("[notifications] notifyOrderPaid could not load the order", orderId, error);
    return { seller: "failed", buyer: "failed" };
  }

  const [seller, buyer] = await Promise.all([
    sendOrderNotification({ orderId, recipient: "seller", template: "seller_order_paid" }),
    sendOrderNotification({ orderId, recipient: "buyer", template: "order_confirmed" }),
  ]);
  return { seller, buyer };
}

async function loadTemplateOrder(orderId: string): Promise<TemplateOrder> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("orders")
    .select(
      "id, order_number, buyer_name, buyer_email, subtotal_cop_minor, shipping_cop_minor, total_cop_minor, order_items(product_name, size, color, quantity, price_cop_minor), shipments(guide_number, tracking_url)",
    )
    .eq("id", orderId)
    .single();
  if (error || !data) throw new Error("Pedido no encontrado");

  return {
    id: data.id,
    order_number: data.order_number,
    buyer_name: data.buyer_name,
    buyer_email: data.buyer_email,
    subtotal_cop_minor: data.subtotal_cop_minor,
    shipping_cop_minor: data.shipping_cop_minor,
    total_cop_minor: data.total_cop_minor,
    items: data.order_items,
    shipment: data.shipments ?? null,
  };
}
