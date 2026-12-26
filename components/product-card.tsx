import Link from "next/link";
import { ProductImage } from "@/components/product-image";
import { silhouetteForCategory, toneForKey } from "@/lib/demo/silhouettes";
import { formatCop, productImageUrl } from "@/lib/utils";

export type ProductCardData = {
  slug: string;
  name: string;
  category?: string | null;
  imagePath?: string | null;
  imageAlt?: string | null;
  priceFromCopMinor?: number | null;
  /** No variant has units available right now. */
  soldOut?: boolean;
};

/** `sizes` for a card in the shared 2 / 3 / 4 column product grid. */
export const PRODUCT_GRID_SIZES = "(min-width: 1280px) 300px, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw";

/** Shared product grid: 2 columns on phones, 3 on tablets, 4 on laptops. */
export const productGrid = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4";

/**
 * The one product tile used everywhere: 4:5 photo, name, price. No hover
 * lift or zoom; the name underlines on hover/focus.
 */
export function ProductCard({ product }: { product: ProductCardData }) {
  return (
    <Link href={`/productos/${product.slug}`} className="group flex flex-col gap-3 rounded-lg">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-secondary">
        <ProductImage
          src={product.imagePath ? productImageUrl(product.imagePath) : null}
          alt={product.imageAlt || product.name}
          fill
          sizes={PRODUCT_GRID_SIZES}
          className="object-cover"
          fallback={{
            silhouette: silhouetteForCategory(product.category ?? ""),
            tone: toneForKey(product.slug),
          }}
        />
        {product.soldOut && (
          <span className="absolute left-2 top-2 rounded-full bg-card px-2.5 py-1 text-xs font-medium text-foreground">
            Agotado
          </span>
        )}
      </div>
      <div className="flex flex-col gap-0.5">
        <p className="text-sm leading-snug text-foreground underline-offset-4 group-hover:underline sm:text-base">
          {product.name}
        </p>
        {product.priceFromCopMinor != null && (
          <p className="text-sm text-muted-foreground">
            Desde <span className="font-medium text-foreground">{formatCop(product.priceFromCopMinor)}</span>
          </p>
        )}
      </div>
    </Link>
  );
}
