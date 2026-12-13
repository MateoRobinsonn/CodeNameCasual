import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard } from "@/components/product-card";
import { getPublishedProducts } from "@/lib/catalog";

export default async function ProductsPage() {
  const products = await getPublishedProducts();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-16">
        <div className="flex items-end justify-between gap-4 border-b border-border pb-6">
          <h1 className="font-display text-4xl text-foreground sm:text-5xl">
            Catálogo
          </h1>
          {products.length > 0 && (
            <p className="pb-1 text-sm text-muted-foreground">
              {products.length} {products.length === 1 ? "producto" : "productos"}
            </p>
          )}
        </div>

        {products.length > 0 ? (
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
            {products.map((product) => (
              <li key={product.slug}>
                <ProductCard product={product} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-8 rounded-[1.25rem] bg-muted p-8 text-muted-foreground">
            Pronto publicaremos los primeros productos.
          </p>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
