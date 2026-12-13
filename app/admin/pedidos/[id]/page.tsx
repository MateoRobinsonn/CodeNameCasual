import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ADMIN_TRANSITIONS, PAYMENT_LABELS, describeOrderStatus } from "@/lib/orders/status";
import {
  Badge,
  Field,
  Notice,
  PageHeader,
  Section,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/admin/ui";
import { formatCop } from "@/lib/utils";
import { advanceOrder, retryNotification, saveShipment } from "./actions";

const NEXT_STEP_LABEL: Record<string, string> = {
  preparing: "Marcar en preparación",
  shipped: "Marcar como enviado",
  delivered: "Marcar como entregado",
};

const NOTIFICATION_STATUS: Record<string, string> = {
  pending: "Pendiente",
  sending: "Enviando",
  sent: "Enviado",
  failed: "Falló",
};

const TEMPLATE_LABEL: Record<string, string> = {
  order_shipped: "Correo de envío a la clienta",
  seller_order_paid: "Aviso de pedido pagado (para ti)",
};

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export default async function AdminOrderPage({
  params,
  searchParams,
}: PageProps<"/admin/pedidos/[id]">) {
  const { id } = await params;
  const search = await searchParams;
  const error = typeof search.error === "string" ? search.error : null;
  const ok = typeof search.ok === "string" ? search.ok : null;

  const { supabase } = await requireAdmin();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "*, order_items(*), payments(provider, provider_reference, status, amount_cop_minor, updated_at), shipments(*), notifications(id, recipient_type, template, status, sent_at, attempts, last_error)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!order) notFound();

  const shipment = order.shipments;
  const nextSteps =
    order.payment_status === "approved"
      ? ADMIN_TRANSITIONS[order.fulfillment_status] ?? []
      : [];

  const status = describeOrderStatus(order.fulfillment_status, order.payment_status);
  const needsGuide = nextSteps.includes("shipped") && !shipment?.guide_number;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/admin/pedidos" className="text-base text-muted-foreground hover:text-foreground">
          ← Volver a pedidos
        </Link>
        <div className="mt-3">
          <PageHeader
            title={order.buyer_name}
            description={`Pedido ${order.order_number} · ${formatDateTime(order.created_at)}`}
          />
        </div>
      </div>

      <Notice error={error} ok={ok} />

      <Section title="Qué hacer ahora">
        <Badge tone={status.tone}>{status.label}</Badge>
        <p className="mt-3 text-base text-card-foreground">{status.help}</p>
        {nextSteps.length > 0 && (
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            {nextSteps.map((to) => (
              <form key={to} action={advanceOrder}>
                <input type="hidden" name="order_id" value={order.id} />
                <input type="hidden" name="to" value={to} />
                <button
                  type="submit"
                  disabled={to === "shipped" && !shipment?.guide_number}
                  className={`${primaryButtonClass} w-full sm:w-auto`}
                >
                  {NEXT_STEP_LABEL[to]}
                </button>
              </form>
            ))}
          </div>
        )}
        {needsGuide && (
          <p className="mt-3 text-base text-muted-foreground">
            Para marcarlo como enviado, primero guarda el número de guía más abajo.
          </p>
        )}
      </Section>

      <Section title="Productos">
        <ul className="flex flex-col gap-3">
          {order.order_items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4 text-base">
              <span>
                <span className="font-medium">
                  {item.quantity} × {item.product_name}
                </span>
                <span className="block text-muted-foreground">
                  Talla {item.size} · {item.color} · {item.sku}
                </span>
              </span>
              <span className="shrink-0">{formatCop(item.price_cop_minor * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 flex flex-col gap-2 border-t border-border pt-4 text-base">
          <Row label="Productos" value={formatCop(order.subtotal_cop_minor)} />
          <Row label="Envío cobrado" value={formatCop(order.shipping_cop_minor)} />
          <Row label="Total pagado" value={formatCop(order.total_cop_minor)} strong />
        </dl>
      </Section>

      <Section title="Datos de envío de la clienta">
        <dl className="flex flex-col gap-3 text-base">
          <Row label="Nombre" value={order.buyer_name} />
          <Row label="Celular" value={order.buyer_phone} />
          <Row label="Correo" value={order.buyer_email} />
          <Row label="Dirección" value={order.buyer_address} />
          <Row label="Municipio" value={`${order.buyer_municipality}, ${order.buyer_department}`} />
          {order.buyer_notes && <Row label="Indicaciones" value={order.buyer_notes} />}
        </dl>
      </Section>

      <Section
        title="Guía de Inter Rapidísimo"
        description="Después de entregar el paquete, escribe aquí el número de guía que te dieron."
      >
        <form action={saveShipment} className="flex flex-col gap-5">
          <input type="hidden" name="order_id" value={order.id} />
          <Field label="Número de guía">
            <input
              name="guide_number"
              defaultValue={shipment?.guide_number ?? ""}
              required
              className={inputClass}
            />
          </Field>
          <Field
            label="Enlace de rastreo (opcional)"
            hint="Si lo dejas vacío, usamos el rastreo de Inter Rapidísimo."
          >
            <input
              name="tracking_url"
              defaultValue={shipment?.tracking_url ?? ""}
              placeholder="https://"
              className={inputClass}
            />
          </Field>
          <Field
            label="Lo que pagaste por el envío (opcional)"
            hint="En pesos, sin puntos. Solo lo ves tú."
          >
            <input
              name="carrier_cost"
              inputMode="numeric"
              defaultValue={
                shipment?.shipping_cost_cop_minor
                  ? String(Math.round(shipment.shipping_cost_cop_minor / 100))
                  : ""
              }
              className={inputClass}
            />
          </Field>
          <button type="submit" className={`${secondaryButtonClass} sm:self-start`}>
            Guardar guía
          </button>
        </form>
      </Section>

      <Section title="Pago">
        {order.payments.length > 0 ? (
          order.payments.map((p) => (
            <dl key={p.provider_reference} className="flex flex-col gap-3 text-base">
              <Row label="Estado" value={PAYMENT_LABELS[p.status]} />
              <Row label="Monto" value={formatCop(p.amount_cop_minor)} />
              <Row label="Proveedor" value={p.provider} />
              <Row label="Referencia" value={p.provider_reference} />
            </dl>
          ))
        ) : (
          <p className="text-base text-muted-foreground">Aún no hay información de pago.</p>
        )}
      </Section>

      {order.notifications.length > 0 && (
        <Section title="Correos">
          <ul className="flex flex-col gap-4">
            {order.notifications.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 text-base">
                <div>
                  <p>{TEMPLATE_LABEL[n.template] ?? n.template}</p>
                  <p className="text-muted-foreground">
                    {NOTIFICATION_STATUS[n.status]}
                    {n.sent_at && ` · ${formatDateTime(n.sent_at)}`}
                    {n.status !== "sent" && n.last_error && ` · ${n.last_error}`}
                  </p>
                </div>
                {(n.status === "pending" || n.status === "failed") && (
                  <form action={retryNotification}>
                    <input type="hidden" name="order_id" value={order.id} />
                    <input type="hidden" name="notification_id" value={n.id} />
                    <button type="submit" className={secondaryButtonClass}>
                      Reintentar
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={`text-right text-card-foreground ${strong ? "font-semibold" : ""}`}>{value}</dd>
    </div>
  );
}
