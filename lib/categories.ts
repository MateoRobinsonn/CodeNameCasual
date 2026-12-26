/**
 * Storefront categories, in the order chips, the header and the homepage
 * show them. products.category is free text (the admin suggests these
 * names); any other category the seller types still appears in the catalog
 * filter, after these. Kept free of server imports so client components
 * (the header inside client pages) can use it.
 */
export const CATEGORY_ORDER = [
  "Brasieres",
  "Panties",
  "Conjuntos",
  "Bodies",
  "Pijamas",
  "Batas",
] as const;

export function categoryHref(category: string) {
  return `/productos?categoria=${encodeURIComponent(category)}`;
}
