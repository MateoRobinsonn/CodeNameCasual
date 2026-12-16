import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { ProductCardData } from "@/components/product-card";
import { isSizeGuideKey, type SizeGuideKey } from "@/lib/size-guides";

/**
 * Storefront categories, in the order chips and homepage sections show them.
 * products.category is free text (the admin suggests these names); any other
 * category the seller types still appears, after these.
 */
export const CATEGORY_ORDER = [
  "Brasieres",
  "Panties",
  "Conjuntos",
  "Bodies",
  "Pijamas",
  "Batas",
] as const;

export const SORT_OPTIONS = [
  { value: "nuevos", label: "Más nuevos" },
  { value: "precio-asc", label: "Menor precio" },
  { value: "precio-desc", label: "Mayor precio" },
] as const;
export type CatalogSort = (typeof SORT_OPTIONS)[number]["value"];

export function isCatalogSort(value: unknown): value is CatalogSort {
  return SORT_OPTIONS.some((option) => option.value === value);
}

type VariantRow = {
  id: string;
  sku: string;
  size: string;
  color: string;
  price_cop_minor: number;
  stock_on_hand: number;
  active: boolean;
};

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  material: string;
  care_instructions: string;
  size_guide: string | null;
  featured: boolean;
  created_at: string;
  product_images: { path: string; alt_text: string; sort_order: number }[];
  variants: VariantRow[];
};

const PRODUCT_COLUMNS =
  "id, slug, name, description, category, material, care_instructions, size_guide, featured, created_at, product_images(path, alt_text, sort_order), variants(id, sku, size, color, price_cop_minor, stock_on_hand, active)";

export type CatalogProduct = ProductCardData & {
  category: string;
  featured: boolean;
  createdAt: string;
  /** Lower-cased, accent-free text that ?q= searches match against. */
  searchText: string;
};

const LETTER_SIZES = ["XXS", "XS", "S", "S/M", "M", "M/L", "L", "L/XL", "XL", "XXL", "XXXL"];

/** Sort key for sizes: S < M < L < XL, 32B < 34B < 34C < 36C, then text. */
export function sizeRank(size: string): [number, string] {
  const upper = size.trim().toUpperCase();
  const letter = LETTER_SIZES.indexOf(upper);
  if (letter >= 0) return [letter, ""];
  const bra = upper.match(/^(\d{2,3})\s*([A-Z]*)$/);
  if (bra) return [100 + Number(bra[1]), bra[2]];
  return [1000, upper];
}

function compareSizes(a: string, b: string) {
  const [ra, sa] = sizeRank(a);
  const [rb, sb] = sizeRank(b);
  return ra - rb || sa.localeCompare(sb, "es");
}

export function normalizeSearch(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** Units that can be sold now: stock minus other buyers' unpaid checkouts. */
async function availableStock(
  supabase: Awaited<ReturnType<typeof createClient>>,
  variantIds: string[],
) {
  if (variantIds.length === 0) return new Map<string, number>();
  const { data } = await supabase.rpc("get_available_stock", {
    p_variant_ids: variantIds,
  });
  return new Map((data ?? []).map((a) => [a.variant_id, a.available]));
}

function toCatalogProduct(product: ProductRow, available: Map<string, number>): CatalogProduct {
  const image = [...product.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
  const active = product.variants.filter((v) => v.active);
  const prices = active.map((v) => v.price_cop_minor);

  return {
    slug: product.slug,
    name: product.name,
    category: product.category,
    featured: product.featured,
    createdAt: product.created_at,
    imagePath: image?.path ?? null,
    imageAlt: image?.alt_text ?? null,
    priceFromCopMinor: prices.length ? Math.min(...prices) : null,
    soldOut: !active.some((v) => (available.get(v.id) ?? 0) > 0),
    searchText: normalizeSearch(
      [
        product.name,
        product.category,
        product.description,
        product.material,
        ...new Set(active.map((v) => v.color)),
      ].join(" "),
    ),
  };
}

/**
 * Every published product, newest first. Cached per request, so the homepage
 * and catalog can call it more than once. The catalog is small (one seller),
 * so filtering, search and sorting happen in getCatalog() instead of one
 * query per combination. Revisit with Postgres full-text search if it grows
 * past a few hundred products.
 */
export const getPublishedProducts = cache(async (): Promise<CatalogProduct[]> => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(PRODUCT_COLUMNS)
    .eq("status", "published")
    .order("created_at", { ascending: false });

  const products = (data as ProductRow[] | null) ?? [];
  const available = await availableStock(
    supabase,
    products.flatMap((p) => p.variants.filter((v) => v.active).map((v) => v.id)),
  );
  return products.map((p) => toCatalogProduct(p, available));
});

/** Categories that have published products, in CATEGORY_ORDER first. */
export function categoriesOf(products: { category: string }[]) {
  const present = [...new Set(products.map((p) => p.category))];
  const known = CATEGORY_ORDER.filter((c) => present.includes(c));
  const others = present
    .filter((c) => !(CATEGORY_ORDER as readonly string[]).includes(c))
    .sort((a, b) => a.localeCompare(b, "es"));
  return [...known, ...others];
}

export async function getCatalog({
  q,
  category,
  sort,
}: {
  q?: string;
  category?: string;
  sort: CatalogSort;
}) {
  const all = await getPublishedProducts();
  const categories = categoriesOf(all);
  const activeCategory = category && categories.includes(category) ? category : undefined;
  const words = normalizeSearch(q ?? "").split(/\s+/).filter(Boolean);

  const products = all
    .filter((p) => !activeCategory || p.category === activeCategory)
    .filter((p) => words.every((word) => p.searchText.includes(word)));

  const price = (p: CatalogProduct) => p.priceFromCopMinor ?? Number.MAX_SAFE_INTEGER;
  if (sort === "precio-asc") products.sort((a, b) => price(a) - price(b));
  if (sort === "precio-desc") products.sort((a, b) => price(b) - price(a));
  // "nuevos" keeps the query's created_at desc order.

  return { products, categories, activeCategory, total: all.length };
}

export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProductBySlug>>>;

/** One published product with its images in order and per-variant availability. */
export const getProductBySlug = cache(async (slug: string) => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(PRODUCT_COLUMNS)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (!data) return null;

  const product = data as ProductRow;

  // stock_on_hand is the physical count; subtract stock held by other
  // buyers' unpaid checkouts so the page doesn't offer units already taken.
  const available = await availableStock(
    supabase,
    product.variants.map((v) => v.id),
  );

  const sizeGuide: SizeGuideKey | null = isSizeGuideKey(product.size_guide)
    ? product.size_guide
    : null;

  return {
    ...product,
    size_guide: sizeGuide,
    variants: product.variants
      .map((v) => ({ ...v, stock_on_hand: available.get(v.id) ?? 0 }))
      .sort((a, b) => compareSizes(a.size, b.size) || a.color.localeCompare(b.color, "es")),
    product_images: [...product.product_images].sort(
      (a, b) => a.sort_order - b.sort_order,
    ),
  };
});
