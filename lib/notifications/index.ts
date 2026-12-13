import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { orderStatusPath } from "@/lib/orders/access";
import { siteUrl } from "@/lib/shipping";
import { renderTemplate, type TemplateOrder } from "@/lib/notifications/templates";
import type { EmailSender, NotificationTemplate } from "@/lib/notifications/types";
import type { NotificationRecipient } from "@/lib/supabase/types";

/**
 * TODO(Phase 3): return the chosen provider's EmailSender (e.g. Resend) once
 * the account and sending domain exist. Until then nothing is sent and
 * notifications stay "pending" so they can be retried after setup.
 */
export function getEmailSender(): EmailSender | null {
  return null;
}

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
 * repeated saves or concurrent requests can't send duplicates.
 * Must be called from trusted server code (it uses the service role).
 */
export async function sendOrderNotification(params: {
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
    .select("id, status, attempts")
    .match(key)
    .single();

  if (!row) return "failed";
  if (row.status === "sent") return "already_sent";
  if (row.status === "sending") return "in_progress";

  const sender = getEmailSender();
  if (!sender) {
    await db
      .from("notifications")
      .update({ last_error: "Proveedor de correo no configurado" })
      .eq("id", row.id);
    return "not_configured";
  }

  // Claim: only succeeds if nobody else changed the row since we read it.
  const { data: claimed } = await db
    .from("notifications")
    .update({ status: "sending", attempts: row.attempts + 1 })
    .eq("id", row.id)
    .eq("status", row.status)
    .eq("attempts", row.attempts)
    .select("id");
  if (!claimed || claimed.length === 0) return "in_progress";

  try {
    const order = await loadTemplateOrder(params.orderId);
    const to =
      params.recipient === "buyer"
        ? order.buyer_email
        : process.env.SELLER_NOTIFICATION_EMAIL;
    if (!to) throw new Error("Missing SELLER_NOTIFICATION_EMAIL");

    const content = renderTemplate(params.template, order, {
      orderStatusUrl: siteUrl(orderStatusPath(order.order_number, order.id)),
      adminOrderUrl: siteUrl(`/admin/pedidos/${order.id}`),
    });
    const { providerMessageId } = await sender.send({ to, ...content });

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

async function loadTemplateOrder(orderId: string): Promise<TemplateOrder> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("orders")
    .select(
      "id, order_number, buyer_name, buyer_email, total_cop_minor, order_items(product_name, size, color, quantity), shipments(guide_number, tracking_url)",
    )
    .eq("id", orderId)
    .single();
  if (error || !data) throw new Error("Pedido no encontrado");

  return {
    id: data.id,
    order_number: data.order_number,
    buyer_name: data.buyer_name,
    buyer_email: data.buyer_email,
    total_cop_minor: data.total_cop_minor,
    items: data.order_items,
    shipment: data.shipments ?? null,
  };
}
