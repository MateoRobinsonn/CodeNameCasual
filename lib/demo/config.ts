/**
 * DEMO_MODE (env NEXT_PUBLIC_DEMO_MODE, on unless set to "false") controls
 * one thing: what the homepage shows when the database has NO published
 * products (CI runs without Supabase, or a fresh project before
 * `npm run db:seed`).
 *
 *   on  → a "Vista previa" showcase of placeholder pieces (lib/demo/products.ts).
 *         They are not links, show no price and can't be added to the cart.
 *   off → a plain "Aún no hay productos publicados" message.
 *
 * As soon as there is at least one published product, the homepage is built
 * only from real database products (featured + one section per category),
 * whatever this flag says. The purchasable sample catalog is supabase/seed.sql,
 * not this flag. Set NEXT_PUBLIC_DEMO_MODE=false in production so an empty or
 * unreachable catalog never shows placeholder pieces to real buyers.
 */
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

if (DEMO_MODE && process.env.NODE_ENV === "production") {
  console.warn(
    "[demo] NEXT_PUBLIC_DEMO_MODE is not \"false\" in production — if the catalog is ever empty, the homepage will show placeholder showcase pieces.",
  );
}
