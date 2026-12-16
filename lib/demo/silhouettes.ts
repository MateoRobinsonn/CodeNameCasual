/**
 * Line-art garment silhouettes (SVG path data on a 100×100 canvas) and the
 * soft pink gradients behind them. Shared by:
 *   - components/demo/lingerie-placeholder.tsx, which draws them as SVG in
 *     the storefront whenever a product has no photo (or it fails to load);
 *   - scripts/upload-placeholder-images.ts, which rasterises the same shapes
 *     into PNG placeholders for the seeded catalog (`npm run seed:images`).
 *
 * Keep this file free of imports so the Node script can load it directly.
 */

export type Silhouette = "bra" | "brief" | "bodysuit" | "robe" | "set" | "pajama";
export type Tone = "blush" | "cream" | "sage" | "terracotta";

export type SilhouettePart = {
  d: string;
  /** Optional placement: point' = point * scale + (dx, dy). */
  scale?: number;
  dx?: number;
  dy?: number;
};

const BRA = [
  "M34 20l4 22M66 20l-4 22",
  "M20 56c2-9 9-14 18-14 6 0 10 5 12 12",
  "M80 56c-2-9-9-14-18-14-6 0-10 5-12 12",
  "M20 56l2 8h56l2-8",
  "M50 54v10",
];

const BRIEF = [
  "M18 32h64",
  "M19 36h62",
  "M18 32l3 10c10 2 19 10 23 26h12c4-16 13-24 23-26l3-10",
];

export const SILHOUETTES: Record<Silhouette, SilhouettePart[]> = {
  bra: BRA.map((d) => ({ d })),
  brief: BRIEF.map((d) => ({ d })),
  bodysuit: [
    { d: "M36 12v14M64 12v14" },
    { d: "M36 26c4 6 24 6 28 0" },
    { d: "M36 26c-4 10-4 22 0 30-2 8-6 14-10 18 8 2 16 8 20 16h8c4-8 12-14 20-16-4-4-8-10-10-18 4-8 4-20 0-30" },
  ],
  // Kimono robe: wide sleeves, crossed lapels, tied belt.
  robe: [
    { d: "M40 14 22 22 10 46l10 4 8-14v54h44V36l8 14 10-4-12-24-18-8" },
    { d: "M40 14l14 34M60 14 48 40" },
    { d: "M28 56h44M50 56l-6 14M50 56l4 14" },
  ],
  // A matching set: a smaller bra above a smaller brief.
  set: [
    ...BRA.map((d) => ({ d, scale: 0.7, dx: 15, dy: -10 })),
    ...BRIEF.map((d) => ({ d, scale: 0.6, dx: 20, dy: 36 })),
  ],
  // Camisole top and shorts.
  pajama: [
    { d: "M38 10v10M62 10v10" },
    { d: "M38 20c4 4 20 4 24 0l6 26H32Z" },
    { d: "M30 56h40l4 30H54l-4-14-4 14H26Z" },
    { d: "M30 61h40" },
  ],
};

/** Gradient stops (top-left → bottom-right), all pink-to-white. */
export const TONE_STOPS: Record<Tone, [string, string, string]> = {
  blush: ["#f6c6cc", "#fbe3e6", "#ffffff"],
  cream: ["#fbe9eb", "#fdf4f5", "#ffffff"],
  sage: ["#f3d2d8", "#fcebed", "#ffffff"],
  terracotta: ["#eeb3bd", "#f8dbdf", "#ffffff"],
};

/** Which silhouette stands in for a product of each storefront category. */
export function silhouetteForCategory(category: string): Silhouette {
  const key = category
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
  if (key.startsWith("brasier") || key.startsWith("bralette")) return "bra";
  if (key.startsWith("pant") || key.startsWith("tanga")) return "brief";
  if (key.startsWith("conjunto")) return "set";
  if (key.startsWith("bod")) return "bodysuit";
  if (key.startsWith("pijama") || key.startsWith("piyama")) return "pajama";
  if (key.startsWith("bata")) return "robe";
  return "set";
}

/** A stable tone per product so a grid of placeholders isn't uniform. */
export function toneForKey(key: string): Tone {
  const tones: Tone[] = ["blush", "cream", "sage", "terracotta"];
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return tones[hash % tones.length];
}
