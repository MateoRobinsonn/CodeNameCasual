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

export function ProductCard({
  product,
  priority = false,
}: {
  product: ProductCardData;
  priority?: boolean;
}) {
  return (
    <Link
      href={`/productos/${product.slug}`}
      className="group flex flex-col gap-3 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-secondary shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-xl group-hover:shadow-primary/15">
        <ProductImage
          src={product.imagePath ? productImageUrl(product.imagePath) : null}
          alt={product.imageAlt || product.name}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          fallback={{
            silhouette: silhouetteForCategory(product.category ?? ""),
            tone: toneForKey(product.slug),
          }}
        />
        {product.soldOut && (
          <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium text-foreground backdrop-blur">
            Agotado
          </span>
        )}
      </div>
      <div className="flex flex-col gap-0.5">
        {product.category && (
          <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">
            {product.category}
          </p>
        )}
        <p className="text-sm text-foreground">{product.name}</p>
        {product.priceFromCopMinor != null && (
          <p className="text-sm text-muted-foreground">
            Desde {formatCop(product.priceFromCopMinor)}
          </p>
        )}
      </div>
    </Link>
  );
}
