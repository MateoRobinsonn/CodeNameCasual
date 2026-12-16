import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { SORT_OPTIONS, getCatalog, isCatalogSort, type CatalogSort } from "@/lib/catalog";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Catálogo · Íntimo y Casual",
  description:
    "Brasieres, panties, conjuntos, bodies, pijamas y batas. Filtra por categoría, busca y ordena por precio.",
};

const MAX_QUERY_LENGTH = 80;

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

/** Builds a /productos URL, dropping empty values and the default sort. */
function catalogHref({ q, categoria, orden }: { q?: string; categoria?: string; orden?: CatalogSort }) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (categoria) params.set("categoria", categoria);
  if (orden && orden !== "nuevos") params.set("orden", orden);
  const query = params.toString();
  return query ? `/productos?${query}` : "/productos";
}

const chipClass =
  "inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const chipIdle = "border-border bg-card text-foreground hover:border-foreground/40";
const chipActive = "border-foreground bg-foreground text-background";

export default async function ProductsPage({ searchParams }: PageProps<"/productos">) {
  const params = await searchParams;
  const q = (firstParam(params.q) ?? "").trim().slice(0, MAX_QUERY_LENGTH);
  const requestedSort = firstParam(params.orden);
  const sort: CatalogSort = isCatalogSort(requestedSort) ? requestedSort : "nuevos";
  const { products, categories, activeCategory, total } = await getCatalog({
    q,
    category: firstParam(params.categoria),
    sort,
  });
  const filtering = Boolean(q || activeCategory);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
        <div className="flex items-end justify-between gap-4 border-b border-border pb-6">
          <h1 className="font-display text-4xl text-foreground sm:text-5xl">
            Catálogo
          </h1>
          {products.length > 0 && (
            <p className="pb-1 text-sm text-muted-foreground" aria-live="polite">
              {products.length} {products.length === 1 ? "producto" : "productos"}
            </p>
          )}
        </div>

        {/* Plain GET form: works without JavaScript and keeps filters in the URL. */}
        <form action="/productos" method="get" role="search" className="mt-6 flex gap-2">
          <label htmlFor="catalog-search" className="sr-only">
            Buscar productos
          </label>
          <input
            id="catalog-search"
            type="search"
            name="q"
            defaultValue={q}
            maxLength={MAX_QUERY_LENGTH}
            placeholder="Buscar: encaje, pijama, negro…"
            enterKeyHint="search"
            className="h-12 min-w-0 flex-1 rounded-full border border-border bg-card px-5 text-base text-card-foreground outline-none placeholder:text-muted-foreground/70 focus:border-primary"
          />
          {activeCategory && <input type="hidden" name="categoria" value={activeCategory} />}
          {sort !== "nuevos" && <input type="hidden" name="orden" value={sort} />}
          <button
            type="submit"
            className="h-12 shrink-0 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Buscar
          </button>
        </form>

        {categories.length > 0 && (
          <nav aria-label="Categorías" className="-mx-4 mt-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <ul className="flex gap-2 pb-1 sm:flex-wrap">
              <li>
                <Link
                  href={catalogHref({ q, orden: sort })}
                  aria-current={!activeCategory ? "page" : undefined}
                  className={cn(chipClass, !activeCategory ? chipActive : chipIdle)}
                >
                  Todo
                </Link>
              </li>
              {categories.map((category) => (
                <li key={category}>
                  <Link
                    href={catalogHref({ q, categoria: category, orden: sort })}
                    aria-current={activeCategory === category ? "page" : undefined}
                    className={cn(chipClass, activeCategory === category ? chipActive : chipIdle)}
                  >
                    {category}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {total > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-2 text-sm">
            <span className="mr-2 text-muted-foreground" id="sort-label">
              Ordenar:
            </span>
            <ul aria-labelledby="sort-label" className="flex flex-wrap gap-1">
              {SORT_OPTIONS.map((option) => (
                <li key={option.value}>
                  <Link
                    href={catalogHref({ q, categoria: activeCategory, orden: option.value })}
                    aria-current={sort === option.value ? "true" : undefined}
                    className={cn(
                      "inline-flex min-h-11 items-center rounded-full px-3 transition-colors hover:text-foreground",
                      sort === option.value
                        ? "font-semibold text-foreground underline underline-offset-4"
                        : "text-muted-foreground",
                    )}
                  >
                    {option.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {products.length > 0 ? (
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
            {products.map((product, index) => (
              <li key={product.slug}>
                <ProductCard product={product} priority={index < 2} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-8 rounded-[1.25rem] bg-muted p-8 text-center">
            {filtering && total > 0 ? (
              <>
                <p className="text-foreground">
                  No encontramos productos
                  {q ? ` para “${q}”` : ""}
                  {activeCategory ? ` en ${activeCategory}` : ""}.
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Prueba con otra palabra o mira todo el catálogo.
                </p>
                <Link
                  href="/productos"
                  className="mt-5 inline-flex min-h-12 items-center rounded-full border border-foreground/20 px-6 text-sm font-semibold text-foreground hover:bg-secondary"
                >
                  Ver todo el catálogo
                </Link>
              </>
            ) : (
              <p className="text-muted-foreground">Pronto publicaremos los primeros productos.</p>
            )}
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
