import Link from "next/link";
import { CartLink } from "@/components/cart-link";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:h-20 sm:px-6">
        <Link
          href="/"
          className="font-display text-2xl leading-none text-foreground sm:text-[1.7rem]"
        >
          Íntimo <span className="italic text-muted-foreground">y</span> Casual
        </Link>
        <nav className="flex items-center gap-1 text-[0.95rem] font-medium text-foreground sm:gap-2">
          <Link
            href="/productos"
            className="rounded-full px-4 py-2.5 transition-colors hover:bg-secondary"
          >
            Catálogo
          </Link>
          <CartLink />
        </nav>
      </div>
    </header>
  );
}
