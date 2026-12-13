import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProductImage } from "@/components/product-image";
import { Badge, PageHeader, primaryButtonClass, type BadgeTone } from "@/components/admin/ui";
import type { ProductStatus } from "@/lib/supabase/types";
import { formatCop, productImageUrl } from "@/lib/utils";

const STATUS: Record<ProductStatus, { label: string; tone: BadgeTone }> = {
  published: { label: "Visible en la tienda", tone: "done" },
  draft: { label: "Borrador (oculto)", tone: "off" },
  archived: { label: "Archivado", tone: "off" },
};

export default async function AdminProductsPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;

  const supabase = await createClient();
  const { data: products } = await supabase
    .from("products")
    .select(
      "id, name, status, variants(price_cop_minor, stock_on_hand), product_images(path, sort_order)",
    )
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Productos"
        description="Toca un producto para cambiar sus fotos, precio o inventario."
        action={
          <Link href="/admin/productos/nuevo" className={primaryButtonClass}>
            Agregar producto
          </Link>
        }
      />

      {products && products.length > 0 ? (
        <ul className="grid gap-3 lg:grid-cols-2">
          {products.map((product) => {
            const prices = product.variants.map((v) => v.price_cop_minor);
            const stock = product.variants.reduce((sum, v) => sum + v.stock_on_hand, 0);
            const cover = [...product.product_images].sort(
              (a, b) => a.sort_order - b.sort_order,
            )[0];
            const status = STATUS[product.status];
            return (
              <li key={product.id}>
                <Link
                  href={`/admin/productos/${product.id}`}
                  className="flex items-center gap-4 rounded-[1.25rem] border border-border bg-card p-3 hover:border-primary"
                >
                  <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-secondary">
                    <ProductImage
                      src={cover ? productImageUrl(cover.path) : null}
                      alt=""
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-lg font-medium text-card-foreground">
                      {product.name}
                    </p>
                    <p className="text-base text-muted-foreground">
                      {prices.length > 0 ? formatCop(Math.min(...prices)) : "Sin precio"}
                      {" · "}
                      {stock === 0 ? "Agotado" : `${stock} disponibles`}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Badge tone={status.tone}>{status.label}</Badge>
                      {!cover && <Badge tone="waiting">Sin foto</Badge>}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="rounded-[1.25rem] border border-dashed border-border bg-card p-8 text-center">
          <p className="text-lg text-card-foreground">Aún no has creado productos.</p>
          <Link href="/admin/productos/nuevo" className={`${primaryButtonClass} mt-4`}>
            Agregar el primero
          </Link>
        </div>
      )}
    </div>
  );
}
