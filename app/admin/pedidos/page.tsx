import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { FULFILLMENT_LABELS, PAYMENT_LABELS } from "@/lib/orders/status";
import type { FulfillmentStatus } from "@/lib/supabase/types";
import { cn, formatCop } from "@/lib/utils";

const FILTERS: { key: string; label: string; statuses: FulfillmentStatus[] | null }[] = [
  { key: "por-preparar", label: "Por preparar", statuses: ["paid", "preparing"] },
  { key: "enviados", label: "Enviados", statuses: ["shipped"] },
  { key: "esperando-pago", label: "Esperando pago", statuses: ["awaiting_payment"] },
  { key: "todos", label: "Todos", statuses: null },
];

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export default async function AdminOrdersPage({
  searchParams,
}: PageProps<"/admin/pedidos">) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  const { supabase } = await requireAdmin();

  // Expire abandoned checkouts so the list and stock are current.
  await createAdminClient().rpc("release_expired_reservations");

  const { estado } = await searchParams;
  const filter = FILTERS.find((f) => f.key === estado) ?? FILTERS[0];

  let query = supabase
    .from("orders")
    .select(
      "id, order_number, buyer_name, buyer_municipality, total_cop_minor, payment_status, fulfillment_status, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (filter.statuses) query = query.in("fulfillment_status", filter.statuses);
  const { data: orders } = await query;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-foreground">Pedidos</h1>

      <nav className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`/admin/pedidos?estado=${f.key}`}
            className={cn(
              "rounded-full border px-4 py-2 text-sm",
              f.key === filter.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:bg-secondary",
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {orders && orders.length > 0 ? (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {orders.map((order) => (
            <li key={order.id}>
              <Link
                href={`/admin/pedidos/${order.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-secondary"
              >
                <div>
                  <p className="text-card-foreground">
                    {order.order_number} · {order.buyer_name}
                  </p>
                  <p className="text-muted-foreground">
                    {order.buyer_municipality} · {formatDate(order.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-muted-foreground">
                    {formatCop(order.total_cop_minor)}
                  </span>
                  <span className="rounded-full bg-secondary px-3 py-1 text-xs text-secondary-foreground">
                    {order.fulfillment_status === "awaiting_payment"
                      ? `Pago ${PAYMENT_LABELS[order.payment_status].toLowerCase()}`
                      : FULFILLMENT_LABELS[order.fulfillment_status]}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
          No hay pedidos en esta lista.
        </p>
      )}
    </div>
  );
}
