import type { InputHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ADMIN_TRANSITIONS, FULFILLMENT_LABELS, PAYMENT_LABELS } from "@/lib/orders/status";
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

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/admin/pedidos" className="text-sm text-muted-foreground hover:text-foreground">
          ← Pedidos
        </Link>
        <h1 className="mt-2 font-display text-2xl text-foreground">
          {order.order_number}
        </h1>
        <p className="text-sm text-muted-foreground">
          {formatDateTime(order.created_at)} · {FULFILLMENT_LABELS[order.fulfillment_status]} · Pago{" "}
          {PAYMENT_LABELS[order.payment_status].toLowerCase()}
        </p>
      </div>

      {error && (
        <p className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-primary">
          {error}
        </p>
      )}
      {ok && (
        <p className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-card-foreground">
          {ok}
        </p>
      )}

      <Card title="Productos">
        <ul className="flex flex-col gap-2 text-sm">
          {order.order_items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4">
              <span>
                {item.quantity} × {item.product_name}{" "}
                <span className="text-muted-foreground">
                  ({item.size} · {item.color} · {item.sku})
                </span>
              </span>
              <span>{formatCop(item.price_cop_minor * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 flex flex-col gap-1 border-t border-border pt-3 text-sm">
          <Row label="Subtotal" value={formatCop(order.subtotal_cop_minor)} />
          <Row label="Envío cobrado" value={formatCop(order.shipping_cop_minor)} />
          <Row label="Total" value={formatCop(order.total_cop_minor)} />
        </dl>
      </Card>

      <Card title="Clienta y dirección">
        <dl className="flex flex-col gap-1 text-sm">
          <Row label="Nombre" value={order.buyer_name} />
          <Row label="Celular" value={order.buyer_phone} />
          <Row label="Correo" value={order.buyer_email} />
          <Row label="Dirección" value={order.buyer_address} />
          <Row label="Municipio" value={`${order.buyer_municipality}, ${order.buyer_department}`} />
          {order.buyer_notes && <Row label="Indicaciones" value={order.buyer_notes} />}
        </dl>
      </Card>

      <Card title="Envío (Inter Rapidísimo)">
        <form action={saveShipment} className="flex flex-col gap-3">
          <input type="hidden" name="order_id" value={order.id} />
          <Input label="Número de guía" name="guide_number" defaultValue={shipment?.guide_number ?? ""} required />
          <Input
            label="Enlace de rastreo (opcional)"
            name="tracking_url"
            defaultValue={shipment?.tracking_url ?? ""}
            placeholder="https://"
          />
          <Input
            label="Lo que pagaste a la transportadora, en pesos (opcional)"
            name="carrier_cost"
            inputMode="numeric"
            defaultValue={
              shipment?.shipping_cost_cop_minor
                ? String(Math.round(shipment.shipping_cost_cop_minor / 100))
                : ""
            }
          />
          <button
            type="submit"
            className="self-start rounded-full border border-border px-5 py-2.5 text-sm text-foreground hover:bg-secondary"
          >
            Guardar guía
          </button>
        </form>
      </Card>

      <Card title="Estado del pedido">
        {nextSteps.length > 0 ? (
          <div className="flex flex-wrap gap-3">
            {nextSteps.map((to) => (
              <form key={to} action={advanceOrder}>
                <input type="hidden" name="order_id" value={order.id} />
                <input type="hidden" name="to" value={to} />
                <button
                  type="submit"
                  disabled={to === "shipped" && !shipment?.guide_number}
                  className="rounded-full bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-40"
                >
                  {NEXT_STEP_LABEL[to]}
                </button>
              </form>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {order.payment_status === "approved"
              ? "No hay más pasos para este pedido."
              : "Este pedido no tiene un pago aprobado. No lo prepares ni lo envíes."}
          </p>
        )}
        {nextSteps.includes("shipped") && !shipment?.guide_number && (
          <p className="mt-2 text-xs text-muted-foreground">
            Guarda el número de guía para poder marcarlo como enviado.
          </p>
        )}
      </Card>

      <Card title="Pago">
        {order.payments.map((p) => (
          <dl key={p.provider_reference} className="flex flex-col gap-1 text-sm">
            <Row label="Proveedor" value={p.provider} />
            <Row label="Referencia" value={p.provider_reference} />
            <Row label="Estado" value={PAYMENT_LABELS[p.status]} />
            <Row label="Monto" value={formatCop(p.amount_cop_minor)} />
          </dl>
        ))}
      </Card>

      {order.notifications.length > 0 && (
        <Card title="Correos">
          <ul className="flex flex-col gap-3 text-sm">
            {order.notifications.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center justify-between gap-2">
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
                    <button
                      type="submit"
                      className="rounded-full border border-border px-4 py-2 text-xs hover:bg-secondary"
                    >
                      Reintentar
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="mb-3 text-sm font-medium text-card-foreground">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right text-card-foreground">{value}</dd>
    </div>
  );
}

function Input({
  label,
  ...props
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <input
        {...props}
        className="h-11 rounded-lg border border-border bg-background px-3 text-sm"
      />
    </label>
  );
}
