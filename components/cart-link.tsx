"use client";

import Link from "next/link";
import { useCart } from "@/components/cart-provider";

/** Bag icon with the item count. Its accessible name always starts with "Carrito". */
export function CartLink() {
  const { itemCount } = useCart();
  const label =
    itemCount > 0
      ? `Carrito, ${itemCount} ${itemCount === 1 ? "producto" : "productos"}`
      : "Carrito";

  return (
    <Link
      href="/carrito"
      aria-label={label}
      className="relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2.5 text-sm text-foreground transition-colors hover:bg-secondary sm:px-3"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinejoin="round"
        aria-hidden="true"
        className="size-6"
      >
        <path d="M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8Z" />
        <path d="M9 10V7a3 3 0 0 1 6 0v3" strokeLinecap="round" />
      </svg>
      <span className="hidden sm:inline">Carrito</span>
      {itemCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute right-0 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground sm:static sm:h-6 sm:min-w-6"
        >
          {itemCount}
        </span>
      )}
    </Link>
  );
}
