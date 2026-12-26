import Image from "next/image";
import { LingeriePlaceholder } from "@/components/demo/lingerie-placeholder";
import { PRODUCT_GRID_SIZES } from "@/components/product-card";
import type { DemoProduct } from "@/lib/demo/products";

/**
 * Showcase card for the empty-catalog fallback (DEMO_MODE). Same layout as
 * ProductCard, but deliberately not a link and without a price or cart
 * button: it must never look buyable.
 */
export function DemoProductCard({ product }: { product: DemoProduct }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-secondary">
        {product.photoPath ? (
          <Image
            src={product.photoPath}
            alt={product.name}
            fill
            sizes={PRODUCT_GRID_SIZES}
            className="object-cover"
          />
        ) : (
          <LingeriePlaceholder silhouette={product.silhouette} tone={product.tone} />
        )}
      </div>
      <div className="flex flex-col gap-0.5">
        <p className="text-sm leading-snug text-foreground sm:text-base">{product.name}</p>
        <p className="text-sm text-muted-foreground">Próximamente</p>
      </div>
    </div>
  );
}
