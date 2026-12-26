import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard, productGrid } from "@/components/product-card";
import {
  EmptyState,
  PageMain,
  chipActive,
  chipBase,
  chipIdle,
  inputClass,
  pageTitle,
  primaryButton,
  secondaryButton,
} from "@/components/ui";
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
  const countLabel = `${products.length} ${products.length === 1 ? "producto" : "productos"}`;

  return (
    <>
      <SiteHeader catalogTools={false} />
      <PageMain>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <h1 className={pageTitle}>Catálogo</h1>

          {/* Plain GET form: works without JavaScript and keeps filters in the URL. */}
          <form
            id="buscar"
            action="/productos"
            method="get"
            role="search"
            className="flex w-full scroll-mt-32 gap-2 lg:max-w-md"
          >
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
              className={cn(inputClass, "min-w-0 flex-1 rounded-full px-5")}
            />
            {activeCategory && <input type="hidden" name="categoria" value={activeCategory} />}
            {sort !== "nuevos" && <input type="hidden" name="orden" value={sort} />}
            <button type="submit" className={cn(primaryButton, "shrink-0 px-5")}>
              Buscar
            </button>
          </form>
        </div>

        {categories.length > 0 && (
          <nav aria-label="Categorías" className="-mx-4 mt-6 overflow-x-auto scrollbar-none sm:mx-0">
            <ul className="flex gap-2 px-4 sm:flex-wrap sm:px-0">
              <li>
                <Link
                  href={catalogHref({ q, orden: sort })}
                  aria-current={!activeCategory ? "page" : undefined}
                  className={cn(chipBase, !activeCategory ? chipActive : chipIdle)}
                >
                  Todo
                </Link>
              </li>
              {categories.map((category) => (
                <li key={category}>
                  <Link
                    href={catalogHref({ q, categoria: category, orden: sort })}
                    aria-current={activeCategory === category ? "page" : undefined}
                    className={cn(chipBase, activeCategory === category ? chipActive : chipIdle)}
                  >
                    {category}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="mt-6 flex flex-col gap-2 border-y border-border py-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {total > 0 ? (
              <>
                {countLabel}
                {activeCategory ? ` en ${activeCategory}` : ""}
                {q ? ` para “${q}”` : ""}
              </>
            ) : (
              "Catálogo en preparación"
            )}
          </p>
          {total > 0 && (
            <div className="flex items-center gap-1 text-sm">
              <span className="mr-1 text-muted-foreground" id="sort-label">
                Ordenar:
              </span>
              <ul aria-labelledby="sort-label" className="-mr-3 flex overflow-x-auto scrollbar-none">
                {SORT_OPTIONS.map((option) => (
                  <li key={option.value}>
                    <Link
                      href={catalogHref({ q, categoria: activeCategory, orden: option.value })}
                      aria-current={sort === option.value ? "true" : undefined}
                      className={cn(
                        "inline-flex min-h-11 items-center whitespace-nowrap px-3 underline-offset-4 transition-colors hover:text-foreground",
                        sort === option.value
                          ? "font-medium text-foreground underline"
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
        </div>

        <div className="mt-8">
          {products.length > 0 ? (
            <ul className={productGrid}>
              {products.map((product) => (
                <li key={product.slug}>
                  <ProductCard product={product} />
                </li>
              ))}
            </ul>
          ) : filtering && total > 0 ? (
            <EmptyState
              title={`No encontramos productos${q ? ` para “${q}”` : ""}${activeCategory ? ` en ${activeCategory}` : ""}`}
              action={
                <Link href="/productos" className={secondaryButton}>
                  Ver todo el catálogo
                </Link>
              }
            >
              Prueba con otra palabra o mira todo el catálogo.
            </EmptyState>
          ) : (
            <EmptyState title="Pronto publicaremos los primeros productos">
              Estamos preparando el catálogo. Mientras tanto, revisa cómo funcionan los envíos
              discretos y los pagos en{" "}
              <Link href="/preguntas-frecuentes" className="text-foreground underline underline-offset-4">
                preguntas frecuentes
              </Link>
              .
            </EmptyState>
          )}
        </div>
      </PageMain>
      <SiteFooter />
    </>
  );
}
