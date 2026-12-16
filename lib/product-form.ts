import { z } from "zod";
import { SIZE_GUIDE_KEYS } from "@/lib/size-guides";

/*
 * Validation for the product-detail fields from migration 0005, shared by the
 * admin "new product" and "edit product" Server Actions. The limits mirror
 * the CHECK constraints in supabase/migrations/0005_product_details.sql, so a
 * bad value gets a friendly message here instead of a database error.
 */

const text = (max: number) => z.string().trim().max(max);

export const productDetailsSchema = z.object({
  material: text(500),
  care_instructions: text(1000),
  // "" in the form = no size guide.
  size_guide: z.enum(SIZE_GUIDE_KEYS).nullable(),
  featured: z.boolean(),
});

export type ProductDetailsInput = z.infer<typeof productDetailsSchema>;

/** Reads the detail fields from a product form. */
export function parseProductDetails(formData: FormData) {
  const sizeGuide = String(formData.get("size_guide") ?? "");
  return productDetailsSchema.safeParse({
    material: String(formData.get("material") ?? ""),
    care_instructions: String(formData.get("care_instructions") ?? ""),
    size_guide: sizeGuide === "" ? null : sizeGuide,
    featured: formData.get("featured") === "on",
  });
}

// Empty input = not measured (null).
const optionalWhole = (max: number) =>
  z.preprocess(
    (value) => (value === "" || value == null ? null : Number(value)),
    z.number().int().min(1).max(max).nullable(),
  );

export const variantShippingSchema = z.object({
  weight_grams: optionalWhole(30000),
  length_cm: optionalWhole(150),
  width_cm: optionalWhole(150),
  height_cm: optionalWhole(150),
});

/** Reads one variant's optional weight/dimensions (fields suffixed with its id). */
export function parseVariantShipping(formData: FormData, variantId: string) {
  return variantShippingSchema.safeParse({
    weight_grams: formData.get(`weight-${variantId}`),
    length_cm: formData.get(`length-${variantId}`),
    width_cm: formData.get(`width-${variantId}`),
    height_cm: formData.get(`height-${variantId}`),
  });
}

export const DETAILS_ERROR =
  "Revisa material (máx. 500 letras), cuidados (máx. 1000) y la guía de tallas.";
export const SHIPPING_ERROR =
  "Peso y medidas deben ser números enteros: peso de 1 a 30000 g, medidas de 1 a 150 cm. Déjalos vacíos si no los sabes.";
