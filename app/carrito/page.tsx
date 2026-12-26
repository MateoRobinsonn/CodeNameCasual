"use client";

import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductImage } from "@/components/product-image";
import { useCart } from "@/components/cart-provider";
import { EmptyState, PageMain, card, pageTitle, primaryButton } from "@/components/ui";
import { cn, formatCop, productImageUrl } from "@/lib/utils";

const stepButton =
  "inline-flex size-11 items-center justify-center rounded-full text-lg text-foreground hover:bg-secondary";

export default function CartPage() {
  const { items, itemCount, subtotalCopMinor, updateQuantity, removeItem } = useCart();

  return (
    <>
      <SiteHeader />
      <PageMain>
        <h1 className={pageTitle}>Carrito</h1>

        {items.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              title="Tu carrito está vacío"
              action={
                <Link href="/productos" className={primaryButton}>
                  Ver catálogo
                </Link>
              }
            >
              Elige tu talla y color en el catálogo y agrégalos aquí.
            </EmptyState>
          </div>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-start">
            <ul className={cn(card, "divide-y divide-border lg:col-span-8")}>
              {items.map((item) => (
                <li key={item.variantId} className="flex gap-4 p-4 sm:p-5">
                  <div className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden rounded-lg bg-secondary sm:w-24">
                    <ProductImage
                      src={item.imagePath ? productImageUrl(item.imagePath) : null}
                      alt=""
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link href={`/productos/${item.productSlug}`} className="text-base text-card-foreground underline-offset-4 hover:underline">
                          {item.productName}
                        </Link>
                        <p className="text-sm text-muted-foreground">
                          Talla {item.size}, {item.color}
                        </p>
                      </div>
                      <span className="shrink-0 text-base font-medium text-card-foreground">
                        {formatCop(item.priceCopMinor * item.quantity)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center rounded-full border border-border">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          className={stepButton}
                          aria-label="Reducir cantidad"
                        >
                          −
                        </button>
                        <span className="w-6 text-center text-base text-foreground">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          className={stepButton}
                          aria-label="Aumentar cantidad"
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.variantId)}
                        className="inline-flex min-h-11 items-center px-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <section aria-labelledby="resumen-title" className={cn(card, "flex flex-col gap-4 p-5 lg:sticky lg:top-24 lg:col-span-4")}>
              <h2 id="resumen-title" className="text-lg font-medium text-card-foreground">
                Resumen
              </h2>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  Subtotal ({itemCount} {itemCount === 1 ? "producto" : "productos"})
                </span>
                <span className="font-medium text-card-foreground">{formatCop(subtotalCopMinor)}</span>
              </div>
              <p className="text-sm text-muted-foreground">
                El costo de envío se calcula en el siguiente paso.
              </p>
              <Link href="/finalizar-compra" className={cn(primaryButton, "w-full")}>
                Continuar
              </Link>
              <p className="text-sm text-muted-foreground">
                Enviamos en un paquete neutro, sin logos.
              </p>
            </section>
          </div>
        )}
      </PageMain>
      <SiteFooter />
    </>
  );
}
