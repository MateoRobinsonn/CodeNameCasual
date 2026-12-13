import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { ProductImage } from "@/components/product-image";
import { getPublishedProducts } from "@/lib/catalog";
import { formatCop, productImageUrl } from "@/lib/utils";

export default async function HomePage() {
  const products = await getPublishedProducts();
  const featured = products[0];

  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center overflow-x-clip gap-12 px-4 pb-16 pt-10 sm:px-6 md:grid-cols-[1.15fr_0.85fr] md:gap-16 md:pb-24 md:pt-16">
          <div className="max-w-xl">
            <h1 className="font-display text-[2.9rem] leading-[1.02] text-foreground sm:text-7xl">
              Lencería que se siente tuya
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
              Conjuntos, bodies y básicos en tallas y colores elegidos con
              cuidado. Te llegan en empaque discreto, sin marcas visibles.
            </p>
            <Link
              href="/productos"
              className="mt-9 inline-flex h-14 items-center rounded-full bg-primary px-9 text-base font-semibold text-primary-foreground shadow-[0_14px_30px_-14px_var(--primary)] transition-opacity hover:opacity-90"
            >
              Ver catálogo
            </Link>
          </div>

          {featured && (
            <Link
              href={`/productos/${featured.slug}`}
              className="group relative mx-auto block w-full max-w-[19rem] sm:max-w-sm md:max-w-none"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-t-full rounded-b-[1.5rem] bg-secondary ring-1 ring-border">
                <ProductImage
                  src={
                    featured.imagePath
                      ? productImageUrl(featured.imagePath)
                      : null
                  }
                  alt={featured.imageAlt || featured.name}
                  fill
                  priority
                  sizes="(min-width: 768px) 40vw, 80vw"
                  className="object-cover"
                />
              </div>
              {/* The orchid ribbon: decorative, drawn once on load. */}
              <svg
                aria-hidden="true"
                viewBox="0 0 400 500"
                fill="none"
                preserveAspectRatio="none"
                className="hero-ribbon pointer-events-none absolute -inset-x-10 top-0 h-full w-[calc(100%+5rem)] overflow-visible text-primary"
              >
                <path
                  d="M -10 120 C 70 60, 150 210, 60 260 S 10 380, 140 420 S 360 380, 410 470"
                  pathLength={1}
                  stroke="currentColor"
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <div className="mt-4 flex items-baseline justify-between gap-4">
                <p className="font-display text-xl text-foreground decoration-primary/60 underline-offset-4 group-hover:underline">
                  {featured.name}
                </p>
                {featured.priceFromCopMinor != null && (
                  <p className="shrink-0 font-semibold text-foreground">
                    {formatCop(featured.priceFromCopMinor)}
                  </p>
                )}
              </div>
            </Link>
          )}
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 sm:pb-28">
          <div className="mb-8 flex items-end justify-between border-t border-border pt-10">
            <h2 className="font-display text-3xl text-foreground sm:text-4xl">
              Destacados
            </h2>
            {products.length > 0 && (
              <Link
                href="/productos"
                className="rounded-full px-3 py-2 text-sm font-medium text-primary hover:bg-secondary"
              >
                Ver todo
              </Link>
            )}
          </div>

          {products.length > 0 ? (
            <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
              {products.slice(0, 8).map((product) => (
                <li key={product.slug}>
                  <ProductCard product={product} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-[1.25rem] bg-muted p-8 text-center text-muted-foreground">
              Pronto publicaremos los primeros productos.
            </p>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
