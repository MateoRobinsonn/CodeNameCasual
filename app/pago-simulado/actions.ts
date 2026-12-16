"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPaymentProvider } from "@/lib/payments";
import { verifySimulatedCheckout } from "@/lib/payments/simulated";
import { processPaymentEvent } from "@/lib/payments/process";

const outcomeSchema = z.enum(["approved", "declined", "pending"]);

/**
 * Buttons of the simulated checkout. Only works while the simulated
 * provider is the active one, and only for a signed, unexpired link, so it
 * can't be used to mark real (Wompi) orders as paid. Runs the exact same
 * processPaymentEvent() as the Wompi webhook.
 */
export async function simulatePayment(formData: FormData) {
  const provider = getPaymentProvider();
  const checkout = verifySimulatedCheckout({
    ref: formData.get("ref"),
    amount: formData.get("amount"),
    back: formData.get("back"),
    exp: formData.get("exp"),
    sig: formData.get("sig"),
  });
  const outcome = outcomeSchema.safeParse(formData.get("resultado"));
  if (!provider?.isTestMode || !checkout || !outcome.success) redirect("/");

  // Reuse the transaction id of a payment left "pending", as a real
  // provider would finish the same transaction.
  const { data: payment } = await createAdminClient()
    .from("payments")
    .select("provider_transaction_id")
    .eq("provider_reference", checkout.reference)
    .eq("provider", provider.name)
    .maybeSingle();
  const transactionId =
    payment?.provider_transaction_id ?? `sim_${randomBytes(8).toString("hex")}`;

  const status = outcome.data;
  await processPaymentEvent(
    provider.name,
    {
      eventId: `${transactionId}:${status.toUpperCase()}`,
      reference: checkout.reference,
      providerTransactionId: transactionId,
      status,
      amountCopMinor: checkout.amountCopMinor,
      currency: "COP",
      metadata: { payment_method_type: "SIMULADO", environment: "test" },
    },
    "simulated",
  );

  redirect(checkout.returnPath);
}
