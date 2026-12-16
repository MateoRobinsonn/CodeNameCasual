import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductCard, productGrid } from "@/components/product-card";
import { DemoProductCard } from "@/components/demo/demo-product-card";
import { Container, EmptyState, SectionHeader, primaryButton, textLink } from "@/components/ui";
import { whatsappHref } from "@/components/whatsapp-button";
import { getPublishedProducts } from "@/lib/catalog";
import { CATEGORY_ORDER, categoryHref } from "@/lib/categories";
import { DEMO_MODE } from "@/lib/demo/config";
import { DEMO_PRODUCTS } from "@/lib/demo/products";

const CATEGORY_IMAGES: Record<(typeof CATEGORY_ORDER)[number], string> = {
  Brasieres: "/images/editorial/cat-brasieres.jpg",
  Panties: "/images/editorial/cat-panties.jpg",
  Conjuntos: "/images/editorial/cat-conjuntos.jpg",
  Bodies: "/images/editorial/cat-bodies.jpg",
  Pijamas: "/images/editorial/cat-pijamas.jpg",
  Batas: "/images/editorial/cat-batas.jpg",
};

export default async function HomePage() {
  const products = await getPublishedProducts();

  // Seller-picked "Destacados"; if she hasn't picked any, the newest pieces.
  const featured = products.filter((p) => p.featured);
  const highlights = (featured.length > 0 ? featured : products).slice(0, 8);

  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <TrustStrip />

        <section aria-labelledby="categorias-title" className="py-12 sm:py-16">
          <Container>
            <SectionHeader id="categorias-title" title="Compra por categoría" />
            <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-6">
              {CATEGORY_ORDER.map((category) => (
                <li key={category}>
                  <Link href={categoryHref(category)} className="group flex flex-col gap-3 rounded-lg">
                    <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-secondary">
                      <Image
                        src={CATEGORY_IMAGES[category]}
                        alt=""
                        fill
                        sizes="(min-width: 1280px) 190px, (min-width: 1024px) 16vw, (min-width: 640px) 33vw, 50vw"
                        className="object-cover"
                      />
                    </div>
                    <span className="text-base text-foreground underline-offset-4 group-hover:underline">
                      {category}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>

        <section aria-labelledby="destacados-title" className="border-t border-border py-12 sm:py-16">
          <Container>
            {highlights.length > 0 ? (
              <>
                <SectionHeader
                  id="destacados-title" title="Destacados"
                  action={
                    <Link href="/productos" className={`${textLink} inline-flex min-h-11 items-center text-sm`}>
                      Ver todo
                    </Link>
                  }
                />
                <ul className={productGrid}>
                  {highlights.map((product) => (
                    <li key={product.slug}>
                      <ProductCard product={product} />
                    </li>
                  ))}
                </ul>
              </>
            ) : DEMO_MODE ? (
              <>
                <SectionHeader
                  id="destacados-title" title="Destacados"
                  action={<p className="text-sm text-muted-foreground">Vista previa del catálogo</p>}
                />
                <ul className={productGrid}>
                  {DEMO_PRODUCTS.filter((p) => p.photoPath)
                    .slice(0, 4)
                    .map((product) => (
                      <li key={product.slug}>
                        <DemoProductCard product={product} />
                      </li>
                    ))}
                </ul>
              </>
            ) : (
              <>
                <SectionHeader id="destacados-title" title="Destacados" />
                <EmptyState title="Estamos preparando el catálogo">
                  Muy pronto vas a encontrar aquí brasieres, panties, conjuntos, pijamas y batas.
                </EmptyState>
              </>
            )}
          </Container>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function Hero() {
  return (
    <section className="pt-4 sm:pt-6">
      <Container>
        <div className="relative overflow-hidden rounded-lg bg-secondary md:flex md:min-h-[30rem] md:items-center lg:min-h-[34rem]">
          <div className="relative aspect-[4/3] md:absolute md:inset-0 md:aspect-auto">
            <Image
              src="/images/editorial/hero.jpg"
              alt="Conjunto de lencería de encaje"
              fill
              preload
              fetchPriority="high"
              sizes="(min-width: 1280px) 1216px, 100vw"
              className="object-cover"
            />
          </div>
          <div className="relative px-5 py-8 sm:px-8 md:m-10 md:max-w-md md:rounded-lg md:bg-background/95 md:p-10 lg:m-14">
            <h1 className="font-display text-4xl font-medium leading-[1.1] text-foreground sm:text-5xl">
              Lencería pensada para ti
            </h1>
            <p className="mt-4 text-base text-muted-foreground sm:text-lg">
              Brasieres, panties, conjuntos, pijamas y batas. Encuentra tu talla y tu color, y
              recíbelos en un empaque sin marcas.
            </p>
            <Link href="/productos" className={`${primaryButton} mt-6 w-full sm:w-auto`}>
              Ver catálogo
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}

function TrustStrip() {
  const whatsapp = whatsappHref("Hola, tengo una pregunta sobre la tienda Íntimo y Casual.");
  const items: { icon: ReactNode; label: string; href?: string; external?: boolean }[] = [
    { icon: <BoxIcon />, label: "Empaque discreto", href: "/politicas/envios" },
    { icon: <TruckIcon />, label: "Envíos a toda Colombia", href: "/politicas/envios" },
    { icon: <LockIcon />, label: "Pago seguro con Wompi", href: "/politicas/pagos" },
    whatsapp
      ? { icon: <ChatIcon />, label: "Escríbenos por WhatsApp", href: whatsapp, external: true }
      : { icon: <ChatIcon />, label: "Escríbenos por WhatsApp" },
  ];

  return (
    <section aria-label="Por qué comprar aquí" className="pt-6 sm:pt-8">
      <Container>
        <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border lg:grid-cols-4">
          {items.map(({ icon, label, href, external }) => {
            const content = (
              <>
                <span className="text-primary">{icon}</span>
                <span>{label}</span>
              </>
            );
            const className =
              "flex h-full min-h-16 items-center gap-3 bg-card px-4 py-3 text-sm leading-snug text-foreground sm:px-5";
            return (
              <li key={label}>
                {href ? (
                  external ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className={`${className} hover:bg-secondary`}>
                      {content}
                    </a>
                  ) : (
                    <Link href={href} className={`${className} hover:bg-secondary`}>
                      {content}
                    </Link>
                  )
                ) : (
                  <div className={className}>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  className: "size-6 shrink-0",
};

function BoxIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5Z" />
      <path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" />
    </svg>
  );
}

function TruckIcon() {
  return (
    <svg {...iconProps}>
      <path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7" />
      <circle cx="6.5" cy="17.5" r="1.75" />
      <circle cx="17" cy="17.5" r="1.75" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 18.5 5.2 15A7.5 7.5 0 1 1 8.5 18Z" />
    </svg>
  );
}
