import Link from "next/link";
import { CartLink } from "@/components/cart-link";
import { Container, inputClass } from "@/components/ui";
import { CATEGORY_ORDER, categoryHref } from "@/lib/categories";
import { cn } from "@/lib/utils";

/**
 * Compact sticky header. Phones: logo, search and cart on one row, category
 * chips scrolling sideways underneath. Laptops: everything on one row.
 * Static (no data fetching), so it never slows a page down.
 *
 * The catalog page has its own search and category filter, so it passes
 * catalogTools={false} to avoid showing the same controls twice.
 */
export function SiteHeader({ catalogTools = true }: { catalogTools?: boolean } = {}) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <Container className="flex flex-wrap items-center gap-x-6 lg:flex-nowrap">
        <Link
          href="/"
          className="flex min-h-14 shrink-0 items-center whitespace-nowrap font-display text-xl font-medium text-foreground lg:min-h-16 lg:text-2xl"
        >
          Íntimo y Casual
        </Link>

        {/* Not named "Categorías": that name belongs to the catalog's filter. */}
        <nav
          aria-label="Comprar por categoría"
          className={cn(
            "order-last -mx-4 w-[calc(100%+2rem)] overflow-x-auto scrollbar-none sm:-mx-6 sm:w-[calc(100%+3rem)] lg:order-none lg:mx-0 lg:block lg:w-auto lg:flex-1",
            !catalogTools && "hidden",
          )}
        >
          <ul className="flex gap-2 px-4 pb-3 sm:px-6 lg:gap-1 lg:px-0 lg:pb-0">
            <li>
              <HeaderCategoryLink href="/productos">Todo</HeaderCategoryLink>
            </li>
            {CATEGORY_ORDER.map((category) => (
              <li key={category}>
                <HeaderCategoryLink href={categoryHref(category)}>{category}</HeaderCategoryLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          {catalogTools && (
            <>
              <form action="/productos" method="get" role="search" className="hidden xl:block">
                <label htmlFor="header-search" className="sr-only">
                  Buscar en la tienda
                </label>
                <input
                  id="header-search"
                  type="search"
                  name="q"
                  maxLength={80}
                  placeholder="Buscar"
                  enterKeyHint="search"
                  className={cn(inputClass, "h-11 w-48 rounded-full")}
                />
              </form>
              <Link
                href="/productos#buscar"
                aria-label="Buscar en la tienda"
                className="inline-flex size-11 items-center justify-center rounded-full text-foreground hover:bg-secondary xl:hidden"
              >
                <SearchIcon />
              </Link>
            </>
          )}
          <CartLink />
        </div>
      </Container>
    </header>
  );
}

function HeaderCategoryLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-sm text-foreground transition-colors",
        // Phones: outlined chips. Laptops: quiet inline links.
        "border border-border bg-card hover:border-foreground/40",
        "lg:border-transparent lg:bg-transparent lg:px-3 lg:hover:border-transparent lg:hover:bg-secondary",
      )}
    >
      {children}
    </Link>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true" className="size-6">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" strokeLinecap="round" />
    </svg>
  );
}
