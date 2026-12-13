import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyOrderAccessToken } from "@/lib/orders/access";
import { FULFILLMENT_LABELS } from "@/lib/orders/status";
import { formatCop } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Tu pedido · Íntimo y Casual",
  robots: { index: false, follow: false },
};

function formatTime(iso: string) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export default async function OrderStatusPage({
  params,
  searchParams,
}: PageProps<"/pedido/[numero]">) {
  const { numero } = await params;
  const { t } = await searchParams;
  if (typeof t !== "string" || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();

  const db = createAdminClient();
  const { data: order } = await db
    .from("orders")
    .select(
      "id, order_number, buyer_name, buyer_department, buyer_municipality, subtotal_cop_minor, shipping_cop_minor, total_cop_minor, payment_status, fulfillment_status, created_at, order_items(id, product_name, size, color, price_cop_minor, quantity), shipments(guide_number, tracking_url), inventory_reservations(expires_at, status)",
    )
    .eq("order_number", decodeURIComponent(numero))
    .maybeSingle();

  // Same response for "no such order" and "wrong token": don't confirm
  // which order numbers exist.
  if (!order || !verifyOrderAccessToken(order.id, t)) notFound();

  const holdUntil = order.inventory_reservations
    .filter((r) => r.status === "active")
    .map((r) => r.expires_at)
    .sort()[0];
  const awaitingPayment =
    order.fulfillment_status === "awaiting_payment" &&
    order.payment_status === "pending" &&
    holdUntil !== undefined &&
    new Date(holdUntil) > new Date();
  const expired =
    order.payment_status === "expired" ||
    (order.fulfillment_status === "awaiting_payment" && !awaitingPayment);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <p className="text-sm text-muted-foreground">Pedido {order.order_number}</p>
        <h1 className="mt-2 font-display text-4xl text-foreground sm:text-5xl">
          {expired ? "Pedido vencido" : FULFILLMENT_LABELS[order.fulfillment_status]}
        </h1>

        {awaitingPayment && (
          <div className="mt-6 flex flex-col gap-3 rounded-[1.25rem] border border-border bg-card p-5">
            <p className="text-sm text-card-foreground">
              Reservamos tus productos hasta las {formatTime(holdUntil)}.
              Completa el pago antes de esa hora.
            </p>
            {/* TODO(Phase 2): build the Wompi checkout URL server-side with
                getPaymentProvider().buildCheckoutUrl() and link to it here. */}
            <button
              type="button"
              disabled
              className="h-14 rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground opacity-40"
            >
              Pago en línea próximamente
            </button>
          </div>
        )}

        {expired && (
          <p className="mt-6 rounded-[1.25rem] border border-border bg-card p-5 text-sm text-card-foreground">
            El tiempo para pagar este pedido terminó y liberamos los productos.
            Puedes hacer un pedido nuevo desde el catálogo.
          </p>
        )}

        {order.shipments?.guide_number && (
          <div className="mt-6 rounded-[1.25rem] border border-border bg-card p-5 text-sm">
            <p className="text-card-foreground">
              Enviado con Inter Rapidísimo · Guía{" "}
              <strong>{order.shipments.guide_number}</strong>
            </p>
            {order.shipments.tracking_url && (
              <a
                href={order.shipments.tracking_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-primary underline"
              >
                Rastrear envío
              </a>
            )}
          </div>
        )}

        <section className="mt-6 flex flex-col gap-3 rounded-[1.25rem] border border-border bg-card p-5 text-sm">
          <ul className="flex flex-col gap-2">
            {order.order_items.map((item) => (
              <li key={item.id} className="flex justify-between gap-4">
                <span className="text-card-foreground">
                  {item.quantity} × {item.product_name}{" "}
                  <span className="text-muted-foreground">
                    ({item.size} · {item.color})
                  </span>
                </span>
                <span>{formatCop(item.price_cop_minor * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-1 border-t border-border pt-3">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{formatCop(order.subtotal_cop_minor)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Envío a {order.buyer_municipality}, {order.buyer_department}</span>
              <span>{formatCop(order.shipping_cop_minor)}</span>
            </div>
            <div className="flex justify-between pt-1 text-base font-medium text-card-foreground">
              <span>Total</span>
              <span>{formatCop(order.total_cop_minor)}</span>
            </div>
          </div>
        </section>

        <div className="mt-8 flex flex-col items-start gap-2 text-sm text-muted-foreground">
          <p>Guarda este enlace para consultar tu pedido. ¿Dudas?</p>
          <WhatsAppButton
            message={`Hola, tengo una pregunta sobre mi pedido ${order.order_number}.`}
          />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
