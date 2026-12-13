import Link from "next/link";
import { ProductImage } from "@/components/product-image";
import { formatCop, productImageUrl } from "@/lib/utils";

export type ProductCardData = {
  slug: string;
  name: string;
  imagePath?: string | null;
  imageAlt?: string | null;
  priceFromCopMinor?: number | null;
};

export function ProductCard({ product }: { product: ProductCardData }) {
  return (
    <Link
      href={`/productos/${product.slug}`}
      className="group flex flex-col gap-3"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[1.25rem] bg-secondary">
        <ProductImage
          src={product.imagePath ? productImageUrl(product.imagePath) : null}
          alt={product.imageAlt || product.name}
          fill
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-col gap-1 px-0.5">
        <p className="text-[0.95rem] leading-snug text-foreground decoration-primary/60 underline-offset-4 group-hover:underline">
          {product.name}
        </p>
        {product.priceFromCopMinor != null && (
          <p className="text-[0.95rem] font-semibold text-foreground">
            <span className="font-normal text-muted-foreground">Desde </span>
            {formatCop(product.priceFromCopMinor)}
          </p>
        )}
      </div>
    </Link>
  );
}
