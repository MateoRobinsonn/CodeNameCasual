// Development helper: the seed catalog (supabase/seed.sql) points at
// product-images/placeholder/*.jpg, but those files were never uploaded, so
// Supabase Storage answers 400 "Object not found" and next/image logs
// "upstream image response failed". This script generates soft gradient
// placeholders and uploads one for every product_images row under
// placeholder/ whose file is missing. Real photography uploaded from the
// admin replaces them; nothing outside placeholder/ is touched.
//
// Usage:
//   node --env-file=.env.local scripts/upload-placeholder-images.ts

import { deflateSync, crc32 } from "node:zlib";
import { createAdminClient } from "../lib/supabase/admin.ts";

const BUCKET = "product-images";
const WIDTH = 800;
const HEIGHT = 1000;

// Top/bottom colours per placeholder, cycling, in the storefront palette.
const PALETTES: [number[], number[]][] = [
  [[246, 223, 228], [214, 150, 170]], // blush → rose
  [[236, 226, 220], [92, 52, 72]], //   champagne → plum
  [[250, 232, 222], [201, 120, 120]], // peach → terracotta rose
];

function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** Minimal RGB PNG encoder: a vertical gradient with a soft centre glow. */
function gradientPng([top, bottom]: [number[], number[]]) {
  const row = WIDTH * 3 + 1;
  const raw = Buffer.alloc(row * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    raw[y * row] = 0; // filter: none
    const t = y / (HEIGHT - 1);
    for (let x = 0; x < WIDTH; x++) {
      const dx = (x - WIDTH / 2) / WIDTH;
      const dy = (y - HEIGHT * 0.42) / HEIGHT;
      const glow = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) * 2.4) * 0.35;
      for (let c = 0; c < 3; c++) {
        const base = top[c] + (bottom[c] - top[c]) * t;
        raw[y * row + 1 + x * 3 + c] = Math.round(base + (255 - base) * glow);
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(WIDTH, 0);
  ihdr.writeUInt32BE(HEIGHT, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function main() {
  const supabase = createAdminClient();

  const { data: rows, error } = await supabase
    .from("product_images")
    .select("path")
    .like("path", "placeholder/%")
    .order("path");
  if (error) throw error;

  const { data: existing, error: listError } = await supabase.storage
    .from(BUCKET)
    .list("placeholder", { limit: 1000 });
  if (listError) throw listError;
  const present = new Set(existing.map((f) => `placeholder/${f.name}`));

  const missing = [...new Set(rows.map((r) => r.path))].filter((p) => !present.has(p));
  if (missing.length === 0) {
    console.log("All placeholder images already exist.");
    return;
  }

  for (const [i, path] of missing.entries()) {
    const png = gradientPng(PALETTES[i % PALETTES.length]);
    // The bucket allows image/png; the stored content type is what browsers
    // and next/image go by, so the .jpg in the seeded path is harmless.
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, png, { contentType: "image/png", upsert: false });
    if (uploadError) throw new Error(`${path}: ${uploadError.message}`);
    console.log(`Uploaded ${path}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
