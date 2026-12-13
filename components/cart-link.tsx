"use client";

import Link from "next/link";
import { useCart } from "@/components/cart-provider";

export function CartLink() {
  const { itemCount } = useCart();

  return (
    <Link
      href="/carrito"
      className="flex items-center gap-2 rounded-full px-4 py-2.5 transition-colors hover:bg-secondary"
    >
      Carrito
      {itemCount > 0 && (
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
          {itemCount}
        </span>
      )}
    </Link>
  );
}
