"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { canAdminTransition } from "@/lib/orders/status";
import { carrierTrackingUrl, CARRIER_NAME } from "@/lib/shipping";
import { sendOrderNotification, type NotificationResult } from "@/lib/notifications";
import type { FulfillmentStatus } from "@/lib/supabase/types";

const orderIdSchema = z.uuid();
const guideSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9-]{4,40}$/, "El número de guía solo puede tener letras, números y guiones.");
const trackingUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || v.startsWith("https://"), "El enlace de rastreo debe empezar por https://");
const pesosSchema = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{1,9}$/.test(v), "Escribe el costo en pesos, sin puntos.");

function back(orderId: string, params: Record<string, string>): never {
  revalidatePath(`/admin/pedidos/${orderId}`);
  revalidatePath("/admin/pedidos");
  redirect(`/admin/pedidos/${orderId}?${new URLSearchParams(params)}`);
}

function firstError(error: z.ZodError) {
  return error.issues[0]?.message ?? "Datos inválidos";
}

const NOTIFICATION_NOTICE: Record<NotificationResult, string> = {
  sent: "Le enviamos el correo de envío a la clienta.",
  already_sent: "El correo de envío ya se había enviado antes.",
  in_progress: "El correo de envío se está enviando.",
  not_configured:
    "El correo a la clienta quedó pendiente: aún no hay proveedor de correo configurado.",
  failed: "No se pudo enviar el correo a la clienta. Puedes reintentar abajo.",
};

/** Saves guide number / tracking link / carrier cost without changing status. */
export async function saveShipment(formData: FormData) {
  const orderId = orderIdSchema.parse(formData.get("order_id"));
  const { supabase } = await requireAdmin();

  const guide = guideSchema.safeParse(formData.get("guide_number") ?? "");
  const tracking = trackingUrlSchema.safeParse(formData.get("tracking_url") ?? "");
  const cost = pesosSchema.safeParse(formData.get("carrier_cost") ?? "");
  for (const result of [guide, tracking, cost]) {
    if (!result.success) back(orderId, { error: firstError(result.error) });
  }

  const { error } = await supabase.from("shipments").upsert(
    {
      order_id: orderId,
      carrier: CARRIER_NAME,
      guide_number: guide.data!,
      tracking_url: tracking.data || carrierTrackingUrl(guide.data!),
      shipping_cost_cop_minor: cost.data ? Number(cost.data) * 100 : 0,
    },
    { onConflict: "order_id" },
  );
  if (error) back(orderId, { error: error.message });

  back(orderId, { ok: "Guía guardada." });
}

/** Moves the order one manual step forward (paid → preparing → shipped → delivered). */
export async function advanceOrder(formData: FormData) {
  const orderId = orderIdSchema.parse(formData.get("order_id"));
  const to = String(formData.get("to")) as FulfillmentStatus;
  const { supabase } = await requireAdmin();

  const { data: order } = await supabase
    .from("orders")
    .select("fulfillment_status, payment_status, shipments(guide_number)")
    .eq("id", orderId)
    .single();
  if (!order) back(orderId, { error: "Pedido no encontrado." });

  if (!canAdminTransition(order.fulfillment_status, to)) {
    back(orderId, { error: "Ese cambio de estado no está permitido." });
  }
  if (order.payment_status !== "approved") {
    back(orderId, { error: "El pago de este pedido no está aprobado." });
  }
  if (to === "shipped" && !order.shipments?.guide_number) {
    back(orderId, { error: "Guarda el número de guía antes de marcar el pedido como enviado." });
  }

  const { error } = await supabase
    .from("orders")
    .update({ fulfillment_status: to })
    .eq("id", orderId);
  if (error) back(orderId, { error: error.message });

  if (to === "shipped" || to === "delivered") {
    await supabase
      .from("shipments")
      .update(
        to === "shipped"
          ? { status: "shipped", shipped_at: new Date().toISOString() }
          : { status: "delivered" },
      )
      .eq("order_id", orderId);
  }

  if (to === "shipped") {
    // Deduplicated: a repeated "shipped" save never emails the buyer twice.
    const result = await sendOrderNotification({
      orderId,
      recipient: "buyer",
      template: "order_shipped",
    });
    back(orderId, { ok: `Pedido marcado como enviado. ${NOTIFICATION_NOTICE[result]}` });
  }

  back(orderId, { ok: "Estado actualizado." });
}

export async function retryNotification(formData: FormData) {
  const orderId = orderIdSchema.parse(formData.get("order_id"));
  const notificationId = z.uuid().parse(formData.get("notification_id"));
  const { supabase } = await requireAdmin();

  const { data: row } = await supabase
    .from("notifications")
    .select("recipient_type, template")
    .eq("id", notificationId)
    .eq("order_id", orderId)
    .single();
  if (!row) back(orderId, { error: "Notificación no encontrada." });

  const result = await sendOrderNotification({
    orderId,
    recipient: row.recipient_type,
    template: row.template as "order_confirmed" | "order_shipped" | "seller_order_paid",
  });
  back(orderId, result === "sent" ? { ok: "Correo enviado." } : { error: NOTIFICATION_NOTICE[result] });
}

/**
 * Cancels an order that is still waiting for payment and frees its stock.
 * cancel_unpaid_order() checks the admin role itself and refuses orders that
 * are already paid. Payment status is still only set by trusted server code.
 */
export async function cancelUnpaidOrder(formData: FormData) {
  const orderId = orderIdSchema.parse(formData.get("order_id"));
  const { supabase } = await requireAdmin();

  const { error } = await supabase.rpc("cancel_unpaid_order", { p_order_id: orderId });
  if (error) {
    back(orderId, {
      error: error.message.includes("order_not_cancelable")
        ? "Este pedido ya no está esperando pago, así que no se puede cancelar aquí."
        : error.message,
    });
  }
  back(orderId, { ok: "Pedido cancelado. Los productos volvieron al inventario disponible." });
}

/** Clears the "needs review" banner once the seller has dealt with it. */
export async function markReviewed(formData: FormData) {
  const orderId = orderIdSchema.parse(formData.get("order_id"));
  const { supabase } = await requireAdmin();

  const { error } = await supabase
    .from("orders")
    .update({ needs_review: false })
    .eq("id", orderId);
  if (error) back(orderId, { error: error.message });
  back(orderId, { ok: "Marcado como revisado." });
}
