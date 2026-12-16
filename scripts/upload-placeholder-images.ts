// Development helper: uploads the pictures for the seed catalog
// (supabase/seed.sql) to the product-images bucket, at the exact paths the
// seed's product_images rows point to. Without them Supabase Storage answers
// "Object not found" and the storefront shows its built-in line-art
// placeholder instead.
//
// What gets uploaded is listed in supabase/seed-images.json:
//   - "photo": a sample stock photo from supabase/seed-images/ (uploaded as
//     JPEG; credits in docs/CREDITOS-FOTOS.md);
//   - "silhouette"/"tone": a line-art PNG drawn by scripts/placeholder-art.ts.
// Older seeds used placeholder/... paths; any such row still in the database
// gets a plain gradient PNG, as before.
//
// Only missing files are uploaded; existing files are never overwritten, and
// nothing outside seed/ and placeholder/ is touched. Real photography uploaded
// from the admin panel lives under <product-id>/ and replaces these.
//
// Usage (after `npm run db:seed`):
//   npm run seed:images
//   (= node --env-file=.env.local scripts/upload-placeholder-images.ts)

import { readFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
import { createAdminClient } from "../lib/supabase/admin.ts";
import { lineArtPng, WIDTH, HEIGHT } from "./placeholder-art.ts";
import type { Silhouette, Tone } from "../lib/demo/silhouettes.ts";

const BUCKET = "product-images";
const repoRoot = new URL("../", import.meta.url);

type ManifestEntry = { photo: string } | { silhouette: Silhouette; tone: Tone };
const manifest: Record<string, ManifestEntry> = JSON.parse(
  readFileSync(new URL("supabase/seed-images.json", repoRoot), "utf8"),
).images;

// Top/bottom colours for legacy placeholder/ paths, in the storefront palette.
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

function fileFor(path: string, index: number): { body: Buffer; contentType: string } {
  const entry = manifest[path];
  if (entry && "photo" in entry) {
    return { body: readFileSync(new URL(entry.photo, repoRoot)), contentType: "image/jpeg" };
  }
  if (entry) {
    return { body: lineArtPng(entry.silhouette, entry.tone), contentType: "image/png" };
  }
  // Legacy placeholder/ row: the bucket allows image/png, and the stored
  // content type is what browsers go by, so a .jpg extension is harmless.
  return { body: gradientPng(PALETTES[index % PALETTES.length]), contentType: "image/png" };
}

async function listFolder(supabase: ReturnType<typeof createAdminClient>, folder: string) {
  const { data, error } = await supabase.storage.from(BUCKET).list(folder, { limit: 1000 });
  if (error) throw error;
  return data.map((f) => `${folder}/${f.name}`);
}

/** Parent folder of a storage path: "seed/v2/a.jpg" -> "seed/v2". */
const folderOf = (path: string) => path.slice(0, path.lastIndexOf("/"));

async function main() {
  const supabase = createAdminClient();

  const { data: rows, error } = await supabase
    .from("product_images")
    .select("path")
    .or("path.like.seed/%,path.like.placeholder/%")
    .order("path");
  if (error) throw error;

  // Storage lists one folder level at a time, so list every folder the rows
  // use (seed/, seed/v2/, placeholder/).
  const paths = [...new Set(rows.map((r) => r.path))];
  const present = new Set<string>();
  for (const folder of new Set(paths.map(folderOf))) {
    for (const p of await listFolder(supabase, folder)) present.add(p);
  }

  const missing = paths.filter((p) => !present.has(p));
  if (missing.length === 0) {
    console.log("All seed images already exist.");
    return;
  }

  for (const [i, path] of missing.entries()) {
    const { body, contentType } = fileFor(path, i);
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, body, { contentType, upsert: false });
    if (uploadError) throw new Error(`${path}: ${uploadError.message}`);
    console.log(`Uploaded ${path}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
