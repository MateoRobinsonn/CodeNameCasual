/**
 * Shared size tables, referenced by products.size_guide (migration 0005).
 * One table per kind of garment, so the seller keeps them in one place.
 *
 * TODO(seller): these are common Colombian lingerie measurements used as a
 * starting point. Confirm them against the brands/suppliers she actually
 * sells (sizes vary between manufacturers) before launch.
 */

export const SIZE_GUIDE_KEYS = ["brasier", "panty", "prenda"] as const;
export type SizeGuideKey = (typeof SIZE_GUIDE_KEYS)[number];

export type SizeGuide = {
  title: string;
  howToMeasure: string[];
  columns: string[];
  rows: string[][];
};

export const SIZE_GUIDES: Record<SizeGuideKey, SizeGuide> = {
  brasier: {
    title: "Guía de tallas de brasier",
    howToMeasure: [
      "Contorno bajo busto: mide justo debajo del busto, con la cinta firme y horizontal.",
      "Contorno de busto: mide por la parte más prominente, sin apretar.",
    ],
    columns: ["Talla", "Bajo busto (cm)", "Busto copa B (cm)", "Busto copa C (cm)"],
    rows: [
      ["32", "68–72", "83–85", "85–87"],
      ["34", "73–77", "88–90", "90–92"],
      ["36", "78–82", "93–95", "95–97"],
      ["38", "83–87", "98–100", "100–102"],
    ],
  },
  panty: {
    title: "Guía de tallas de panty",
    howToMeasure: [
      "Cintura: mide en la parte más angosta del torso.",
      "Cadera: mide en la parte más amplia, con los pies juntos.",
    ],
    columns: ["Talla", "Cintura (cm)", "Cadera (cm)"],
    rows: [
      ["S", "62–66", "88–92"],
      ["M", "67–72", "93–98"],
      ["L", "73–78", "99–104"],
      ["XL", "79–85", "105–110"],
    ],
  },
  prenda: {
    title: "Guía de tallas de prendas",
    howToMeasure: [
      "Busto: mide por la parte más prominente, sin apretar.",
      "Cintura: mide en la parte más angosta del torso.",
      "Cadera: mide en la parte más amplia, con los pies juntos.",
      "Si quedas entre dos tallas, elige la mayor para pijamas y batas.",
    ],
    columns: ["Talla", "Busto (cm)", "Cintura (cm)", "Cadera (cm)"],
    rows: [
      ["S", "84–88", "62–66", "88–92"],
      ["M", "89–94", "67–72", "93–98"],
      ["L", "95–100", "73–78", "99–104"],
      ["XL", "101–107", "79–85", "105–110"],
    ],
  },
};

export const SIZE_GUIDE_LABELS: Record<SizeGuideKey, string> = {
  brasier: "Brasieres (contorno y copa)",
  panty: "Panties (cintura y cadera)",
  prenda: "Prendas S a XL (bodies, conjuntos, pijamas, batas)",
};

export function isSizeGuideKey(value: unknown): value is SizeGuideKey {
  return typeof value === "string" && (SIZE_GUIDE_KEYS as readonly string[]).includes(value);
}
