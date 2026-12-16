import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductGallery } from "@/components/product-gallery";
import { AddToCartForm } from "@/components/add-to-cart-form";
import { SizeGuide } from "@/components/size-guide";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { getProductBySlug } from "@/lib/catalog";
import { silhouetteForCategory, toneForKey } from "@/lib/demo/silhouettes";
import { siteUrl } from "@/lib/shipping";
import { productImageUrl } from "@/lib/utils";

const DESCRIPTION_LIMIT = 160;

export async function generateMetadata({
  params,
}: PageProps<"/productos/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  // getProductBySlug is cached per request, so the page reuses this result.
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Producto no encontrado · Íntimo y Casual" };

  const description =
    product.description.length > DESCRIPTION_LIMIT
      ? `${product.description.slice(0, DESCRIPTION_LIMIT - 1).trimEnd()}…`
      : product.description || `${product.category} en Íntimo y Casual.`;
  const url = siteUrl(`/productos/${product.slug}`);
  const image = product.product_images[0];

  return {
    title: `${product.name} · Íntimo y Casual`,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "es_CO",
      siteName: "Íntimo y Casual",
      title: product.name,
      description,
      url,
      images: image
        ? [{ url: productImageUrl(image.path), alt: image.alt_text || product.name }]
        : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: product.name,
      description,
    },
  };
}

export default async function ProductPage({ params }: PageProps<"/productos/[slug]">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const activeVariants = product.variants.filter((v) => v.active);
  const mainImage = product.product_images[0];
  const fallback = {
    silhouette: silhouetteForCategory(product.category),
    tone: toneForKey(product.slug),
  };
  const whatsappMessage = `Hola, me interesa este producto: ${product.name} ${siteUrl(`/productos/${product.slug}`)}`;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-14">
        <nav aria-label="Ruta" className="mb-6 text-sm text-muted-foreground">
          <Link href="/productos" className="hover:text-foreground">
            Catálogo
          </Link>
          <span aria-hidden="true"> / </span>
          <Link
            href={`/productos?categoria=${encodeURIComponent(product.category)}`}
            className="hover:text-foreground"
          >
            {product.category}
          </Link>
        </nav>

        <div className="grid gap-8 md:grid-cols-[1.1fr_0.9fr] md:gap-14">
          <ProductGallery
            images={product.product_images}
            productName={product.name}
            fallback={fallback}
          />

          <div className="flex min-w-0 flex-col gap-6 md:sticky md:top-28 md:self-start">
            <div>
              <p className="text-sm text-muted-foreground">{product.category}</p>
              <h1 className="mt-2 font-display text-4xl leading-tight text-foreground sm:text-5xl">
                {product.name}
              </h1>
            </div>

            {product.description && (
              <p className="max-w-prose leading-relaxed text-muted-foreground">
                {product.description}
              </p>
            )}

            <div className="border-t border-border pt-6">
              {activeVariants.length > 0 ? (
                <AddToCartForm
                  productSlug={product.slug}
                  productName={product.name}
                  imagePath={mainImage?.path ?? null}
                  variants={activeVariants}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Sin tallas disponibles por el momento.
                </p>
              )}
            </div>

            {product.size_guide && <SizeGuide guide={product.size_guide} />}

            {(product.material || product.care_instructions) && (
              <dl className="space-y-4 text-sm">
                {product.material && (
                  <div>
                    <dt className="font-medium text-foreground">Material</dt>
                    <dd className="mt-1 leading-relaxed text-muted-foreground">{product.material}</dd>
                  </div>
                )}
                {product.care_instructions && (
                  <div>
                    <dt className="font-medium text-foreground">Cuidados</dt>
                    <dd className="mt-1 leading-relaxed text-muted-foreground">
                      {product.care_instructions}
                    </dd>
                  </div>
                )}
              </dl>
            )}

            <div className="rounded-2xl bg-accent/60 p-4 text-sm">
              <p className="font-medium text-foreground">Empaque discreto, sin marcas del contenido</p>
              <p className="mt-1 leading-relaxed text-muted-foreground">
                Enviamos tu pedido en un paquete neutro. Verás el costo del envío
                antes de pagar.{" "}
                <Link href="/politicas/envios" className="underline underline-offset-2 hover:text-foreground">
                  Envíos y devoluciones
                </Link>
              </p>
            </div>

            {/* WhatsAppButton renders nothing until the business number is configured. */}
            {process.env.NEXT_PUBLIC_WHATSAPP_NUMBER && (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-muted-foreground">¿Dudas con la talla o el color?</p>
                <WhatsAppButton message={whatsappMessage} />
              </div>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
