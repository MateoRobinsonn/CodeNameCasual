import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { DemoProductCard } from "@/components/demo/demo-product-card";
import { Reveal } from "@/components/reveal";
import { categoriesOf, getPublishedProducts, type CatalogProduct } from "@/lib/catalog";
import { DEMO_MODE } from "@/lib/demo/config";
import { DEMO_COLLECTIONS, demoProductsByCollection } from "@/lib/demo/products";

const CATEGORY_EYEBROWS: Record<string, string> = {
  Brasieres: "Soporte y suavidad",
  Panties: "Todos los días",
  Conjuntos: "Para combinar",
  Bodies: "Una sola pieza",
  Pijamas: "Para dormir",
  Batas: "Para descansar",
};

export default async function HomePage() {
  const products = await getPublishedProducts();
  const hasCatalog = products.length > 0;

  // Seller-picked "Destacados"; if she hasn't picked any, the newest pieces.
  const featured = products.filter((p) => p.featured);
  const highlights = (featured.length > 0 ? featured : products).slice(0, 8);
  const collections = categoriesOf(products).map((category) => ({
    category,
    items: products.filter((p) => p.category === category).slice(0, 4),
  }));

  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <Hero />

        {/*
          One continuous side-to-side gradient behind everything below the
          hero, instead of each section carrying its own — stacking
          separate vertical gradients created a visible seam at every
          section boundary. This is a single background paint, so there's
          nothing to seam.
        */}
        <div className="bg-gradient-to-r from-accent/20 via-background to-accent/20">
          {hasCatalog ? (
            <>
              <ProductSection
                eyebrow={featured.length > 0 ? "Elegidos para ti" : "Recién llegados"}
                title="Destacados"
                href="/productos"
                items={highlights}
                priority
              />
              {collections.map(({ category, items }, index) => (
                <div key={category}>
                  {index % 2 === 0 && <EditorialDivider index={index / 2} />}
                  <ProductSection
                    eyebrow={CATEGORY_EYEBROWS[category] ?? "Colección"}
                    title={category}
                    href={`/productos?categoria=${encodeURIComponent(category)}`}
                    items={items}
                  />
                </div>
              ))}
            </>
          ) : DEMO_MODE ? (
            <DemoShowcase />
          ) : (
            <section className="mx-auto max-w-6xl px-4 py-20 sm:py-28">
              <p className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
                Aún no hay productos publicados.
              </p>
            </section>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-[#fbe9eb] via-[#f8f3ec] to-background px-4 py-24 text-center sm:py-36">
      <p className="animate-fade-up text-xs uppercase tracking-[0.2em] text-muted-foreground">
        Colombia · Empaque discreto
      </p>
      <h1
        className="animate-fade-up mx-auto mt-4 max-w-2xl font-display text-5xl leading-tight text-foreground sm:text-6xl"
        style={{ animationDelay: "0.08s" }}
      >
        Lencería pensada para ti
      </h1>
      <p
        className="animate-fade-up mx-auto mt-4 max-w-md text-muted-foreground"
        style={{ animationDelay: "0.16s" }}
      >
        Brasieres, panties, conjuntos, pijamas y batas elegidos con cariño.
        Encuentra tu talla y tu color, y recíbelo en un empaque sin marcas.
      </p>
      <Link
        href="/productos"
        className="animate-fade-up mt-8 inline-flex min-h-12 items-center rounded-full bg-primary px-7 text-sm font-medium text-primary-foreground transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/20"
        style={{ animationDelay: "0.24s" }}
      >
        Ver catálogo
      </Link>
    </section>
  );
}

function SectionHeading({ eyebrow, title, href }: { eyebrow: string; title: string; href?: string }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{eyebrow}</p>
        <h2 className="mt-2 font-display text-3xl text-foreground">{title}</h2>
      </div>
      {href && (
        <Link
          href={href}
          aria-label={`Ver todo: ${title}`}
          className="inline-flex min-h-11 items-center text-xs uppercase tracking-[0.15em] text-foreground underline underline-offset-4 transition-colors hover:text-primary"
        >
          Ver todo
        </Link>
      )}
    </div>
  );
}

function ProductSection({
  eyebrow,
  title,
  href,
  items,
  priority = false,
}: {
  eyebrow: string;
  title: string;
  href: string;
  items: CatalogProduct[];
  priority?: boolean;
}) {
  return (
    <section>
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <Reveal>
          <SectionHeading eyebrow={eyebrow} title={title} href={href} />
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-4 sm:gap-x-6">
            {items.map((product, index) => (
              <li key={product.slug}>
                <ProductCard product={product} priority={priority && index < 2} />
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

/**
 * DEMO_MODE fallback for an empty catalog (CI, or a project that hasn't run
 * the seed): placeholder pieces that are not links and show no price.
 */
function DemoShowcase() {
  return (
    <>
      <p className="mx-auto max-w-6xl px-4 pt-12 text-center text-sm text-muted-foreground">
        Vista previa: pronto publicaremos el catálogo.
      </p>
      {DEMO_COLLECTIONS.map((collection, index) => (
        <div key={collection.name}>
          {index > 0 && <EditorialDivider index={index - 1} />}
          <section>
            <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
              <Reveal>
                <SectionHeading eyebrow={collection.eyebrow} title={collection.name} />
                <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-4 sm:gap-x-6">
                  {demoProductsByCollection(collection.name).map((product) => (
                    <li key={product.slug}>
                      <DemoProductCard product={product} />
                    </li>
                  ))}
                </ul>
              </Reveal>
            </div>
          </section>
        </div>
      ))}
    </>
  );
}

const DIVIDER_COPY = [
  "Piezas que se sienten tan bien como se ven.",
  "Diseñadas para acompañar cada día, sin esfuerzo.",
  "Suaves, livianas y hechas para ti.",
];

function EditorialDivider({ index }: { index: number }) {
  return (
    <div className="mx-auto max-w-6xl px-4">
      <Reveal className="flex items-center justify-center rounded-3xl bg-gradient-to-r from-accent via-[#fdf4f5] to-background px-6 py-14 text-center sm:py-20">
        <p className="max-w-lg font-display text-2xl italic leading-snug text-foreground sm:text-3xl">
          {DIVIDER_COPY[index % DIVIDER_COPY.length]}
        </p>
      </Reveal>
    </div>
  );
}
