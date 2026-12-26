"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPaymentProvider } from "@/lib/payments";
import { orderStatusPath, verifyOrderAccessToken } from "@/lib/orders/access";
import { PAYMENT_ATTEMPT_MINUTES, newPaymentReference } from "@/lib/orders/payment";

const formSchema = z.object({
  numero: z.string().regex(/^IYC-\d{1,10}$/),
  t: z.string().min(10).max(64),
});

/** Machine codes shown as friendly messages on the order page (?aviso=). */
const ERROR_CODES: [RegExp, string][] = [
  [/insufficient_stock/, "sin-stock"],
  [/payment_in_progress/, "en-proceso"],
  [/too_many_attempts/, "intentos"],
  [/payment_window_closed|order_not_payable/, "vencido"],
];

/**
 * "Pagar ahora" / "Intentar de nuevo" when the order needs a new payment
 * attempt (after a decline, or when the pending attempt belongs to another
 * provider). The buyer is identified by the private order-link token, the
 * same check the order page does. A new attempt gets a new unique reference
 * (providers don't accept a reused one) and re-holds the stock.
 */
export async function startPayment(formData: FormData) {
  const parsed = formSchema.safeParse({
    numero: formData.get("numero"),
    t: formData.get("t"),
  });
  if (!parsed.success) redirect("/");
  const { numero, t } = parsed.data;

  const db = createAdminClient();
  const { data: order } = await db
    .from("orders")
    .select("id, order_number, buyer_name, buyer_email, buyer_phone, total_cop_minor")
    .eq("order_number", numero)
    .maybeSingle();
  if (!order || !verifyOrderAccessToken(order.id, t)) redirect("/");

  const back = orderStatusPath(order.order_number, order.id);
  const provider = getPaymentProvider();
  if (!provider) redirect(`${back}&aviso=no-disponible`);

  const reference = newPaymentReference();
  const { error } = await db.rpc("start_payment_attempt", {
    p_order_id: order.id,
    p_provider: provider.name,
    p_reference: reference,
    p_reservation_minutes: PAYMENT_ATTEMPT_MINUTES,
  });
  if (error) {
    const code = ERROR_CODES.find(([pattern]) => pattern.test(error.message))?.[1];
    if (!code) console.error("start_payment_attempt failed:", error.message);
    redirect(`${back}&aviso=${code ?? "error"}`);
  }

  // Checkout URL (and its integrity signature) is built only on the server.
  redirect(
    provider.buildCheckoutUrl({
      orderId: order.id,
      reference,
      amountCopMinor: order.total_cop_minor,
      buyerEmail: order.buyer_email,
      buyerName: order.buyer_name,
      buyerPhone: order.buyer_phone,
      returnPath: back,
    }),
  );
}
