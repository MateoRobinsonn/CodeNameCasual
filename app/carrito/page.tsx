"use client";

import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ProductImage } from "@/components/product-image";
import { useCart } from "@/components/cart-provider";
import { formatCop, productImageUrl } from "@/lib/utils";

export default function CartPage() {
  const { items, subtotalCopMinor, updateQuantity, removeItem } = useCart();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="font-display text-4xl text-foreground sm:text-5xl">Carrito</h1>

        {items.length === 0 ? (
          <div className="mt-10 rounded-[1.25rem] bg-muted p-8 text-center">
            <p className="text-sm text-muted-foreground">
              Tu carrito está vacío.
            </p>
            <Link
              href="/productos"
              className="mt-4 inline-flex h-12 items-center rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Ver catálogo
            </Link>
          </div>
        ) : (
          <div className="mt-10 flex flex-col gap-8">
            <ul className="flex flex-col divide-y divide-border rounded-[1.25rem] border border-border bg-card">
              {items.map((item) => (
                <li key={item.variantId} className="flex gap-4 p-4">
                  <div className="relative h-28 w-[5.5rem] shrink-0 overflow-hidden rounded-xl bg-secondary">
                    <ProductImage
                      src={
                        item.imagePath ? productImageUrl(item.imagePath) : null
                      }
                      alt={item.productName}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <p className="text-sm text-card-foreground">
                        {item.productName}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {item.size} · {item.color}
                      </p>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.variantId, item.quantity - 1)
                          }
                          className="h-10 w-10 rounded-full border border-border text-sm text-foreground hover:bg-secondary"
                          aria-label="Reducir cantidad"
                        >
                          −
                        </button>
                        <span className="w-6 text-center text-sm text-foreground">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.variantId, item.quantity + 1)
                          }
                          className="h-10 w-10 rounded-full border border-border text-sm text-foreground hover:bg-secondary"
                          aria-label="Aumentar cantidad"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-sm font-medium text-card-foreground">
                        {formatCop(item.priceCopMinor * item.quantity)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(item.variantId)}
                    className="-mr-2 -mt-2 self-start rounded-full px-3 py-2 text-sm text-muted-foreground hover:text-primary"
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>

            <div className="flex flex-col gap-4 rounded-[1.25rem] border border-border bg-card p-5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-medium text-card-foreground">
                  {formatCop(subtotalCopMinor)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                El costo de envío se calcula en el siguiente paso.
              </p>
              <Link
                href="/finalizar-compra"
                className="flex h-14 items-center justify-center rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground shadow-[0_14px_30px_-14px_var(--primary)] hover:opacity-90"
              >
                Continuar
              </Link>
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
