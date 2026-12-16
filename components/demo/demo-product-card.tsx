import Image from "next/image";
import { LingeriePlaceholder } from "@/components/demo/lingerie-placeholder";
import type { DemoProduct } from "@/lib/demo/products";

/**
 * Showcase card for the empty-catalog fallback (DEMO_MODE). Deliberately not
 * a link and without a price or cart button: it must never look buyable.
 */
export function DemoProductCard({ product }: { product: DemoProduct }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl shadow-sm">
        {product.photoPath ? (
          <Image
            src={product.photoPath}
            alt={product.name}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="object-cover"
          />
        ) : (
          <LingeriePlaceholder silhouette={product.silhouette} tone={product.tone} />
        )}
        <span className="absolute left-3 top-3 rounded-full bg-background/80 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.15em] text-muted-foreground backdrop-blur">
          Vista previa
        </span>
      </div>
      <div className="flex flex-col gap-0.5">
        <p className="text-sm text-foreground">{product.name}</p>
        <p className="text-sm text-muted-foreground">Próximamente</p>
      </div>
    </div>
  );
}
