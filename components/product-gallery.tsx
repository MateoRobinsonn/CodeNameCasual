"use client";

import { useState } from "react";
import { ProductImage } from "@/components/product-image";
import type { Silhouette, Tone } from "@/lib/demo/silhouettes";
import { cn, productImageUrl } from "@/lib/utils";

type GalleryImage = { path: string; alt_text: string };

/** Main photo plus tappable thumbnails. Works as a single photo too. */
export function ProductGallery({
  images,
  productName,
  fallback,
}: {
  images: GalleryImage[];
  productName: string;
  fallback: { silhouette: Silhouette; tone: Tone };
}) {
  const [selected, setSelected] = useState(0);
  const current = images[selected] ?? images[0];

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[1.5rem] bg-secondary">
        <ProductImage
          // Remount on change so a failed photo doesn't hide the next one.
          key={current?.path ?? "none"}
          src={current ? productImageUrl(current.path) : null}
          alt={current?.alt_text || productName}
          fill
          sizes="(min-width: 768px) 50vw, 100vw"
          className="object-cover"
          priority
          fallback={fallback}
        />
        {images.length > 1 && (
          <span className="absolute bottom-3 right-3 rounded-full bg-background/85 px-2.5 py-1 text-xs text-foreground backdrop-blur">
            {selected + 1} / {images.length}
          </span>
        )}
      </div>

      {images.length > 1 && (
        <ul className="grid grid-cols-4 gap-3" aria-label="Fotos del producto">
          {images.map((image, index) => (
            <li key={image.path}>
              <button
                type="button"
                onClick={() => setSelected(index)}
                aria-label={`Ver foto ${index + 1} de ${images.length}`}
                aria-pressed={index === selected}
                className={cn(
                  "relative block aspect-square w-full overflow-hidden rounded-xl bg-secondary outline-offset-2 transition",
                  index === selected
                    ? "ring-2 ring-foreground"
                    : "opacity-80 hover:opacity-100",
                )}
              >
                <ProductImage
                  src={productImageUrl(image.path)}
                  alt=""
                  fill
                  sizes="20vw"
                  className="object-cover"
                  fallback={fallback}
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
