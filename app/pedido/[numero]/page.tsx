import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { WhatsAppButton } from "@/components/whatsapp-button";
import {
  PageMain,
  card as cardBase,
  pageTitle,
  primaryButton as primaryBase,
  secondaryButton as secondaryBase,
} from "@/components/ui";
import { createAdminClient } from "@/lib/supabase/admin";
import { orderStatusPath, verifyOrderAccessToken } from "@/lib/orders/access";
import { FULFILLMENT_LABELS } from "@/lib/orders/status";
import { buyerPaymentState, type BuyerPaymentState } from "@/lib/orders/payment";
import { getPaymentProvider } from "@/lib/payments";
import { processPaymentEvent } from "@/lib/payments/process";
import { formatCop } from "@/lib/utils";
import { startPayment } from "./actions";

export const metadata: Metadata = {
  title: "Tu pedido · Íntimo y Casual",
  robots: { index: false, follow: false },
};

const ORDER_SELECT =
  "id, order_number, buyer_name, buyer_email, buyer_phone, buyer_department, buyer_municipality, subtotal_cop_minor, shipping_cop_minor, total_cop_minor, payment_status, fulfillment_status, cancel_reason, created_at, order_items(id, product_name, size, color, price_cop_minor, quantity), shipments(guide_number, tracking_url), inventory_reservations(expires_at, status), payments(provider, provider_reference, provider_transaction_id, status, amount_cop_minor, created_at)";

const NOTICES: Record<string, string> = {
  "sin-stock":
    "Mientras tanto se agotó uno de tus productos, así que no pudimos apartarlo otra vez. Puedes hacer un pedido nuevo desde el catálogo.",
  "en-proceso":
    "Tu pago anterior todavía está en proceso. Espera la respuesta de tu banco antes de intentar de nuevo.",
  intentos: "Llegaste al máximo de intentos de pago para este pedido. Escríbenos y te ayudamos.",
  vencido: "El tiempo para pagar este pedido terminó.",
  "no-disponible": "El pago en línea no está disponible en este momento.",
  error: "No pudimos iniciar el pago. Intenta de nuevo en un momento.",
};

const primaryButton = `${primaryBase} min-h-14 w-full sm:w-auto`;
const secondaryButton = `${secondaryBase} w-full sm:w-auto`;
const card = `${cardBase} flex flex-col gap-3 p-5 sm:p-6`;

function formatTime(iso: string) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function heading(state: BuyerPaymentState, fulfillment: keyof typeof FULFILLMENT_LABELS) {
  switch (state.kind) {
    case "pay":
    case "start":
    case "unavailable":
      return "Esperando pago";
    case "processing":
      return "Pago en proceso";
    case "declined":
      return "Pago rechazado";
    case "paid_review":
      return "Pago recibido";
    case "refunded":
      return "Pago devuelto";
    case "canceled":
      return "Pedido cancelado";
    case "expired":
      return "Pedido vencido";
    case "paid":
      return FULFILLMENT_LABELS[fulfillment];
  }
}

export default async function OrderStatusPage({
  params,
  searchParams,
}: PageProps<"/pedido/[numero]">) {
  const { numero } = await params;
  const search = await searchParams;
  const t = search.t;
  if (typeof t !== "string" || !process.env.NEXT_PUBLIC_SUPABASE_URL) notFound();

  const db = createAdminClient();
  const orderNumber = decodeURIComponent(numero);
  const { data: order } = await db
    .from("orders")
    .select(ORDER_SELECT)
    .eq("order_number", orderNumber)
    .maybeSingle();

  // Same response for "no such order" and "wrong token": don't confirm
  // which order numbers exist.
  if (!order || !verifyOrderAccessToken(order.id, t)) notFound();

  const provider = getPaymentProvider();
  const ownPath = orderStatusPath(order.order_number, order.id);

  // Back from the provider's checkout (Wompi appends ?id=<transaction id>).
  // The return is informational: we ask the provider server-to-server and
  // only act on a transaction whose reference belongs to this order. The
  // webhook confirms the same payment independently.
  const transactionId = typeof search.id === "string" ? search.id : null;
  if (transactionId && provider) {
    let reconciled = false;
    try {
      const event = await provider.fetchTransaction(transactionId);
      const ours = event && order.payments.some(
        (p) => p.provider === provider.name && p.provider_reference === event.reference,
      );
      if (event && ours) {
        await processPaymentEvent(provider.name, event, "return");
        reconciled = true;
      }
    } catch (error) {
      console.error("Return reconciliation failed:", error);
    }
    // Drop ?id= so a reload doesn't query the provider again.
    if (reconciled) redirect(ownPath);
  }

  const state = buyerPaymentState(order, provider);
  const notice = typeof search.aviso === "string" ? NOTICES[search.aviso] : undefined;

  const checkoutHref =
    state.kind === "pay" && provider
      ? provider.buildCheckoutUrl({
          orderId: order.id,
          reference: state.checkout.reference,
          amountCopMinor: state.checkout.amountCopMinor,
          buyerEmail: order.buyer_email,
          buyerName: order.buyer_name,
          buyerPhone: order.buyer_phone,
          returnPath: ownPath,
        })
      : null;
  // In test mode a "pending" simulated payment can be finished from the simulator.
  const simulatorHref =
    state.kind === "processing" && provider?.isTestMode
      ? provider.buildCheckoutUrl({
          orderId: order.id,
          reference: state.reference,
          amountCopMinor: state.amountCopMinor,
          buyerEmail: order.buyer_email,
          buyerName: order.buyer_name,
          buyerPhone: order.buyer_phone,
          returnPath: ownPath,
        })
      : null;

  const startForm = (label: string) => (
    <form action={startPayment}>
      <input type="hidden" name="numero" value={order.order_number} />
      <input type="hidden" name="t" value={t} />
      <button type="submit" className={primaryButton}>
        {label}
      </button>
    </form>
  );

  return (
    <>
      <SiteHeader />
      <PageMain>
        <p className="text-sm text-muted-foreground">Pedido {order.order_number}</p>
        <h1 className={`${pageTitle} mt-1`}>{heading(state, order.fulfillment_status)}</h1>

        <div className="mt-8 grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
          <div className="flex flex-col gap-4 lg:col-span-7">

            {notice && (
              <p role="alert" className="rounded-lg border border-primary/30 bg-accent p-4 text-sm text-primary">
                {notice}
              </p>
            )}

            {provider?.isTestMode && (state.kind === "pay" || state.kind === "start" || state.kind === "processing") && (
              <p className="rounded-lg border-2 border-dashed border-amber-500 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
                Modo de pruebas: el pago es simulado y no se cobra dinero.
              </p>
            )}

            {(state.kind === "pay" || state.kind === "start" || state.kind === "unavailable") && (
              <div className={card}>
                <p className="text-sm text-card-foreground">
                  Reservamos tus productos hasta las {formatTime(state.holdUntil)}.
                  Completa el pago antes de esa hora.
                </p>
                {checkoutHref && (
                  <a href={checkoutHref} className={primaryButton}>
                    Pagar ahora · {formatCop(state.kind === "pay" ? state.checkout.amountCopMinor : order.total_cop_minor)}
                  </a>
                )}
                {state.kind === "start" && startForm(`Pagar ahora · ${formatCop(order.total_cop_minor)}`)}
                {state.kind === "unavailable" && (
                  <button
                    type="button"
                    disabled
                    className={primaryButton}
                  >
                    Pago en línea próximamente
                  </button>
                )}
                {state.kind !== "unavailable" && (
                  <p className="text-xs text-muted-foreground">
                    Pagas en la página segura de nuestro proveedor de pagos. Nunca vemos los datos de tu tarjeta.
                  </p>
                )}
              </div>
            )}

            {state.kind === "processing" && (
              <div className={card}>
                <p className="text-sm text-card-foreground">
                  Tu banco o Nequi todavía está procesando el pago. Esto puede tardar unos minutos;
                  apartamos tus productos mientras tanto. No vuelvas a pagar: te confirmamos aquí y por correo.
                </p>
                <Link href={ownPath} className={secondaryButton} prefetch={false}>
                  Actualizar estado
                </Link>
                {simulatorHref && (
                  <a href={simulatorHref} className={secondaryButton}>
                    Abrir el simulador de pago
                  </a>
                )}
              </div>
            )}

            {state.kind === "declined" && (
              <div className={card}>
                <p className="text-sm text-card-foreground">
                  Tu banco o el medio de pago rechazó la transacción y no se te cobró.
                  {state.canRetry
                    ? " Puedes intentarlo de nuevo, con el mismo u otro medio de pago."
                    : " El tiempo para pagar este pedido terminó; puedes hacer un pedido nuevo desde el catálogo."}
                </p>
                {state.canRetry ? (
                  startForm("Intentar de nuevo")
                ) : (
                  <Link href="/productos" className={secondaryButton}>
                    Ver catálogo
                  </Link>
                )}
              </div>
            )}

            {state.kind === "paid" && order.fulfillment_status === "paid" && (
              <p className={`${card} text-sm text-card-foreground`}>
                ¡Gracias! Confirmamos tu pago. Estamos preparando tu pedido en un empaque discreto y
                te avisaremos por correo cuando lo enviemos.
              </p>
            )}

            {state.kind === "paid_review" && (
              <p className={`${card} text-sm text-card-foreground`}>
                Recibimos tu pago, pero uno de tus productos se agotó mientras se confirmaba.
                Te contactaremos para devolverte el dinero o acordar un cambio.
              </p>
            )}

            {state.kind === "refunded" && (
              <p className={`${card} text-sm text-card-foreground`}>
                Anulamos el pago de este pedido. Si pagaste con tarjeta, el dinero vuelve a tu cuenta
                según los tiempos de tu banco.
              </p>
            )}

            {state.kind === "canceled" && (
              <p className={`${card} text-sm text-card-foreground`}>
                Este pedido se canceló y liberamos los productos. Si tienes dudas, escríbenos.
              </p>
            )}

            {state.kind === "expired" && (
              <p className={`${card} text-sm text-card-foreground`}>
                El tiempo para pagar este pedido terminó y liberamos los productos.
                Puedes hacer un pedido nuevo desde el catálogo.
              </p>
            )}

            {order.shipments?.guide_number && (
              <div className={`${card} text-sm`}>
                <p className="text-card-foreground">
                  Enviado con Inter Rapidísimo · Guía{" "}
                  <strong>{order.shipments.guide_number}</strong>
                </p>
                {order.shipments.tracking_url && (
                  <a
                    href={order.shipments.tracking_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center self-start text-primary underline underline-offset-4"
                  >
                    Rastrear envío
                  </a>
                )}
              </div>
            )}

          </div>

          <div className="flex flex-col gap-6 lg:col-span-5">
            <section aria-labelledby="resumen-title" className={`${card} text-sm`}>
              <h2 id="resumen-title" className="text-lg font-medium text-card-foreground">
                Resumen
              </h2>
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

            <div className="flex flex-col items-start gap-3 text-sm text-muted-foreground">
              <p>Guarda este enlace para consultar tu pedido. ¿Dudas?</p>
              <WhatsAppButton
                message={`Hola, tengo una pregunta sobre mi pedido ${order.order_number}.`}
              />
            </div>
          </div>
        </div>
      </PageMain>
      <SiteFooter />
    </>
  );
}
