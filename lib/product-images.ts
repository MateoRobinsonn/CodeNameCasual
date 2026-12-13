import "server-only";
import { randomUUID } from "node:crypto";

/** Mirrors the product-images bucket rules in supabase/migrations/0002_storage.sql. */
const MAX_BYTES = 5 * 1024 * 1024;
const EXTENSION_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type ValidatedImage =
  | { ok: true; extension: string; contentType: string }
  | { ok: false; error: string };

/** Checks an uploaded product photo against the bucket's type and size rules. */
export function validateProductImage(file: File): ValidatedImage {
  const extension = EXTENSION_BY_MIME[file.type];
  if (!extension) {
    return { ok: false, error: "La foto debe ser JPG, PNG o WebP." };
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, error: "La foto debe pesar máximo 5 MB." };
  }
  return { ok: true, extension, contentType: file.type };
}

/**
 * Storage path for a product photo, generated entirely server-side. Never
 * derive it from the browser-supplied file name.
 */
export function productImagePath(productId: string, extension: string) {
  return `${productId}/${randomUUID()}.${extension}`;
}
