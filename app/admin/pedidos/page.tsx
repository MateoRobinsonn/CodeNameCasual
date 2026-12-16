import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { describeOrderStatus } from "@/lib/orders/status";
import { Badge, PageHeader } from "@/components/admin/ui";
import type { FulfillmentStatus } from "@/lib/supabase/types";
import { cn, formatCop } from "@/lib/utils";

const FILTERS: {
  key: string;
  label: string;
  help: string;
  statuses: FulfillmentStatus[] | null;
  needsReview?: boolean;
}[] = [
  {
    key: "por-preparar",
    label: "Por preparar",
    help: "Pedidos ya pagados. Empácalos, llévalos a Inter Rapidísimo y guarda el número de guía.",
    statuses: ["paid", "preparing"],
  },
  {
    key: "enviados",
    label: "Enviados",
    help: "Pedidos en camino. Márcalos como entregados cuando la clienta los reciba.",
    statuses: ["shipped"],
  },
  {
    key: "esperando-pago",
    label: "Esperando pago",
    help:
      "La clienta llegó a la página de pago, pero el pago aún no se confirma. Los productos quedan apartados 30 minutos. " +
      "No tienes que hacer nada: si paga, el pedido pasa solo a “Por preparar”; si no, se cancela solo y el producto vuelve al inventario.",
    statuses: ["awaiting_payment"],
  },
  {
    key: "revisar",
    label: "Por revisar",
    help:
      "Pedidos con un problema de pago que necesita tu decisión (por ejemplo, la clienta pagó cuando el producto ya se había vendido). " +
      "Abre cada uno para ver qué pasó.",
    statuses: null,
    needsReview: true,
  },
  {
    key: "todos",
    label: "Todos",
    help: "Todos los pedidos, del más reciente al más antiguo.",
    statuses: null,
  },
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
      "id, order_number, buyer_name, buyer_municipality, total_cop_minor, payment_status, fulfillment_status, needs_review, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (filter.statuses) query = query.in("fulfillment_status", filter.statuses);
  if (filter.needsReview) query = query.eq("needs_review", true);
  const [{ data: orders }, { count: reviewCount }] = await Promise.all([
    query,
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("needs_review", true),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Pedidos" description="Toca un pedido para ver la dirección y marcarlo como enviado." />

      {!!reviewCount && filter.key !== "revisar" && (
        <Link
          href="/admin/pedidos?estado=revisar"
          role="alert"
          className="block rounded-[1.25rem] border-2 border-primary bg-primary/10 p-4 text-base font-medium text-primary"
        >
          {reviewCount === 1
            ? "Hay 1 pedido con un problema de pago que necesita tu revisión. Toca para verlo."
            : `Hay ${reviewCount} pedidos con un problema de pago que necesitan tu revisión. Toca para verlos.`}
        </Link>
      )}

      <nav aria-label="Filtrar pedidos" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`/admin/pedidos?estado=${f.key}`}
            aria-current={f.key === filter.key ? "page" : undefined}
            className={cn(
              "flex h-12 shrink-0 items-center rounded-full border px-5 text-base font-medium",
              f.key === filter.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:bg-secondary",
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      <p className="max-w-prose text-base text-muted-foreground">{filter.help}</p>

      {orders && orders.length > 0 ? (
        <ul className="grid gap-3 lg:grid-cols-2">
          {orders.map((order) => {
            const status = describeOrderStatus(order.fulfillment_status, order.payment_status);
            return (
              <li key={order.id}>
                <Link
                  href={`/admin/pedidos/${order.id}`}
                  className="flex flex-col gap-3 rounded-[1.25rem] border border-border bg-card p-4 hover:border-primary"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-lg font-medium text-card-foreground">
                        {order.buyer_name}
                      </p>
                      <p className="text-base text-muted-foreground">
                        {order.buyer_municipality}
                      </p>
                    </div>
                    <p className="text-lg font-semibold text-card-foreground">
                      {formatCop(order.total_cop_minor)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-wrap gap-2">
                      <Badge tone={status.tone}>{status.label}</Badge>
                      {order.needs_review && <Badge tone="action">Revisar</Badge>}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {order.order_number} · {formatDate(order.created_at)}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-[1.25rem] border border-dashed border-border bg-card p-8 text-center text-lg text-muted-foreground">
          No hay pedidos en esta lista.
        </p>
      )}
    </div>
  );
}
