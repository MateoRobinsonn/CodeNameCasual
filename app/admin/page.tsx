import Link from "next/link";
import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, primaryButtonClass, secondaryButtonClass } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

const ADMIN_NAME = "Diana";

// Just the tools Diana touches day to day. The Supabase dashboard is a
// developer tool, so it stays off this list.
const USEFUL_LINKS = [
  { label: "Ver tienda en vivo", description: "Así la ven tus clientas ahora mismo.", href: "/" },
  {
    label: "Panel de Wompi",
    description: "Pagos, transacciones y tu balance.",
    href: "https://comercios.wompi.co",
  },
  {
    label: "WhatsApp Web",
    description: "Para responder mensajes de clientas desde el computador.",
    href: "https://web.whatsapp.com",
  },
  {
    label: "Configuración",
    description: "Tu correo y cambiar la contraseña.",
    href: "/admin/configuracion",
  },
];

export default async function AdminDashboardPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;

  const supabase = await createClient();
  const [toPrepare, awaitingPayment, products, rates] = await Promise.all([
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("fulfillment_status", ["paid", "preparing"]),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("fulfillment_status", "awaiting_payment")
      .eq("payment_status", "pending"),
    supabase.from("products").select("id, status, product_images(id)"),
    supabase.from("shipping_rates").select("id", { count: "exact", head: true }),
  ]);

  const toPrepareCount = toPrepare.count ?? 0;
  const awaitingCount = awaitingPayment.count ?? 0;
  const productList = products.data ?? [];
  const withoutPhoto = productList.filter(
    (p) => p.status !== "archived" && p.product_images.length === 0,
  ).length;
  const rateCount = rates.count ?? 0;

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Hola, ${ADMIN_NAME}`}
        description="Aquí ves lo que necesita tu atención hoy."
      />

      {rateCount === 0 && (
        <Alert href="/admin/envios" linkLabel="Configurar envíos">
          Aún no hay tarifas de envío, así que la tienda no puede recibir
          pedidos. Agrega al menos una en Envíos.
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          href="/admin/pedidos?estado=por-preparar"
          count={toPrepareCount}
          label={toPrepareCount === 1 ? "pedido por preparar" : "pedidos por preparar"}
          help={
            toPrepareCount > 0
              ? "Ya están pagados. Empácalos y llévalos a Inter Rapidísimo."
              : "No hay pedidos pagados pendientes."
          }
          highlight={toPrepareCount > 0}
        />
        <StatCard
          href="/admin/pedidos?estado=esperando-pago"
          count={awaitingCount}
          label={awaitingCount === 1 ? "pedido esperando pago" : "pedidos esperando pago"}
          help="La clienta aún no termina de pagar. No tienes que hacer nada."
        />
        <StatCard
          href="/admin/productos"
          count={productList.length}
          label={productList.length === 1 ? "producto" : "productos"}
          help={
            withoutPhoto > 0
              ? `${withoutPhoto} sin foto. Las clientas compran más cuando ven la prenda.`
              : "Todos tienen foto."
          }
        />
        <StatCard
          href="/admin/envios"
          count={rateCount}
          label={rateCount === 1 ? "tarifa de envío" : "tarifas de envío"}
          help="Lo que se cobra por el envío según el departamento."
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/admin/productos/nuevo" className={primaryButtonClass}>
          Agregar producto
        </Link>
        <Link href="/admin/pedidos" className={secondaryButtonClass}>
          Ver todos los pedidos
        </Link>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Enlaces útiles</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {USEFUL_LINKS.map((link) => {
            const external = link.href.startsWith("http");
            return (
              <a
                key={link.href}
                href={link.href}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="block rounded-[1.25rem] border border-border bg-card p-5 hover:border-primary"
              >
                <p className="text-lg font-medium text-card-foreground">{link.label}</p>
                <p className="mt-1 text-base text-muted-foreground">{link.description}</p>
              </a>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function StatCard({
  href,
  count,
  label,
  help,
  highlight = false,
}: {
  href: string;
  count: number;
  label: string;
  help: string;
  highlight?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "block rounded-[1.25rem] border p-5 transition-colors",
        highlight
          ? "border-primary bg-primary text-primary-foreground hover:opacity-95"
          : "border-border bg-card text-card-foreground hover:border-primary",
      )}
    >
      <p className="flex items-baseline gap-2">
        <span className="font-display text-4xl">{count}</span>
        <span className="text-lg font-medium">{label}</span>
      </p>
      <p
        className={cn(
          "mt-2 text-base",
          highlight ? "text-primary-foreground/90" : "text-muted-foreground",
        )}
      >
        {help}
      </p>
    </Link>
  );
}

function Alert({
  href,
  linkLabel,
  children,
}: {
  href: string;
  linkLabel: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-[1.25rem] border border-primary/40 bg-primary/10 p-5 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-base text-foreground">{children}</p>
      <Link href={href} className={cn(primaryButtonClass, "shrink-0")}>
        {linkLabel}
      </Link>
    </div>
  );
}
