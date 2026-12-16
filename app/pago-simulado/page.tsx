import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPaymentProvider } from "@/lib/payments";
import { verifySimulatedCheckout } from "@/lib/payments/simulated";
import { PAYMENT_LABELS } from "@/lib/orders/status";
import { formatCop } from "@/lib/utils";
import { simulatePayment } from "./actions";

export const metadata: Metadata = {
  title: "Pago simulado · Íntimo y Casual",
  robots: { index: false, follow: false },
};

const button =
  "flex h-14 w-full items-center justify-center rounded-full px-6 text-base font-semibold";

/**
 * Stand-in for the provider's hosted checkout while the store runs with
 * the simulated provider (development / previews). Nothing is charged.
 */
export default async function SimulatedCheckoutPage({
  searchParams,
}: PageProps<"/pago-simulado">) {
  const params = await searchParams;
  const provider = getPaymentProvider();
  if (!provider?.isTestMode || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();

  let checkout;
  try {
    checkout = verifySimulatedCheckout(params);
  } catch {
    checkout = null; // ORDER_LINK_SECRET missing
  }
  if (!checkout) notFound();

  const { data: payment } = await createAdminClient()
    .from("payments")
    .select("status, orders(order_number)")
    .eq("provider_reference", checkout.reference)
    .eq("provider", provider.name)
    .maybeSingle();
  if (!payment) notFound();

  const hidden = (
    <>
      <input type="hidden" name="ref" value={checkout.reference} />
      <input type="hidden" name="amount" value={String(checkout.amountCopMinor)} />
      <input type="hidden" name="back" value={checkout.returnPath} />
      <input type="hidden" name="exp" value={String(checkout.expiresAt)} />
      <input type="hidden" name="sig" value={String(params.sig)} />
    </>
  );

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-10 sm:py-14">
        <p
          role="alert"
          className="rounded-[1.25rem] border-2 border-dashed border-amber-500 bg-amber-50 p-4 text-center text-base font-bold text-amber-900"
        >
          Modo de pruebas: no se cobra dinero
        </p>

        <h1 className="mt-6 font-display text-4xl text-foreground">Pago simulado</h1>
        <div className="mt-6 flex flex-col gap-2 rounded-[1.25rem] border border-border bg-card p-5 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Pedido</span>
            <span>{payment.orders?.order_number}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Referencia</span>
            <span className="break-all text-right">{checkout.reference}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Estado actual</span>
            <span>{PAYMENT_LABELS[payment.status]}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 text-base font-medium">
            <span>Total</span>
            <span>{formatCop(checkout.amountCopMinor)}</span>
          </div>
        </div>

        <p className="mt-6 text-sm text-muted-foreground">
          Elige qué respuesta daría el banco. El pedido se procesa igual que con un pago real.
        </p>
        <form action={simulatePayment} className="mt-4 flex flex-col gap-3">
          {hidden}
          <button type="submit" name="resultado" value="approved" className={`${button} bg-primary text-primary-foreground hover:opacity-90`}>
            Aprobar
          </button>
          <button type="submit" name="resultado" value="declined" className={`${button} border border-foreground/20 text-foreground hover:bg-secondary`}>
            Rechazar
          </button>
          <button type="submit" name="resultado" value="pending" className={`${button} border border-foreground/20 text-foreground hover:bg-secondary`}>
            Dejar pendiente
          </button>
        </form>
      </main>
      <SiteFooter />
    </>
  );
}
