import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import type { ProductStatus } from "@/lib/supabase/types";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { ProductImage } from "@/components/product-image";
import { PhotoPicker } from "@/components/admin/photo-picker";
import {
  Field,
  Notice,
  PageHeader,
  Section,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
  textareaClass,
} from "@/components/admin/ui";
import { CategoryField, ProductDetailsFields } from "@/components/admin/product-details-fields";
import { productImagePath, validateProductImage } from "@/lib/product-images";
import {
  DETAILS_ERROR,
  SHIPPING_ERROR,
  parseProductDetails,
  parseVariantShipping,
} from "@/lib/product-form";
import { productImageUrl } from "@/lib/utils";

async function updateProduct(formData: FormData) {
  "use server";

  // Server Actions are public endpoints: check the admin role here too,
  // not only through RLS.
  const { supabase } = await requireAdmin();

  const idCheck = z.uuid().safeParse(formData.get("product_id"));
  if (!idCheck.success) redirect("/admin/productos");
  const productId = idCheck.data;
  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const status: ProductStatus =
    formData.get("status") === "draft"
      ? "draft"
      : formData.get("status") === "archived"
        ? "archived"
        : "published";
  const variantIds = String(formData.get("variant_ids") ?? "")
    .split(",")
    .filter((id) => z.uuid().safeParse(id).success);

  const details = parseProductDetails(formData);
  if (!details.success) {
    redirect(`/admin/productos/${productId}?error=${encodeURIComponent(DETAILS_ERROR)}`);
  }

  // Validate every variant before saving anything, so a typo doesn't leave
  // the product half-updated.
  const variantUpdates = variantIds.map((variantId) => {
    const shipping = parseVariantShipping(formData, variantId);
    if (!shipping.success) {
      redirect(`/admin/productos/${productId}?error=${encodeURIComponent(SHIPPING_ERROR)}`);
    }
    return { variantId, shipping: shipping.data };
  });

  const { error } = await supabase
    .from("products")
    .update({ name, category, description, status, ...details.data })
    .eq("id", productId);

  if (error) {
    redirect(
      `/admin/productos/${productId}?error=${encodeURIComponent(error.message)}`,
    );
  }

  for (const { variantId, shipping } of variantUpdates) {
    const price = Math.round(Number(formData.get(`price-${variantId}`) ?? 0));
    const stock = Math.round(Number(formData.get(`stock-${variantId}`) ?? 0));
    const active = formData.get(`active-${variantId}`) === "on";
    if (!Number.isFinite(price) || price < 0 || !Number.isFinite(stock) || stock < 0) {
      redirect(
        `/admin/productos/${productId}?error=${encodeURIComponent(
          "Precio y stock deben ser 0 o más.",
        )}`,
      );
    }

    await supabase
      .from("variants")
      .update({
        price_cop_minor: price * 100,
        stock_on_hand: stock,
        active,
        ...shipping,
      })
      .eq("id", variantId);
  }

  revalidatePath("/");
  revalidatePath("/productos");
  revalidatePath("/admin/productos");
  redirect("/admin/productos");
}

async function deleteProduct(formData: FormData) {
  "use server";

  const productId = String(formData.get("product_id"));
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("products").delete().eq("id", productId);

  // 23503 = foreign key violation: the product's variants appear on orders.
  // Archive instead so past orders keep their product references.
  if (error?.code === "23503") {
    await supabase
      .from("products")
      .update({ status: "archived" })
      .eq("id", productId);
    revalidatePath("/");
    revalidatePath("/productos");
    revalidatePath("/admin/productos");
    redirect(
      `/admin/productos/${productId}?error=${encodeURIComponent("Este producto tiene pedidos, así que se archivó en lugar de eliminarse.")}`,
    );
  }
  if (error) {
    redirect(
      `/admin/productos/${productId}?error=${encodeURIComponent(error.message)}`,
    );
  }

  revalidatePath("/");
  revalidatePath("/productos");
  revalidatePath("/admin/productos");
  redirect("/admin/productos");
}

function backToProduct(productId: string, params: Record<string, string>): never {
  revalidatePath("/");
  revalidatePath("/productos");
  revalidatePath("/admin/productos");
  revalidatePath(`/admin/productos/${productId}`);
  redirect(`/admin/productos/${productId}?${new URLSearchParams(params)}`);
}

async function addProductImage(formData: FormData) {
  "use server";

  const { supabase } = await requireAdmin();
  const idCheck = z.uuid().safeParse(formData.get("product_id"));
  if (!idCheck.success) redirect("/admin/productos");
  const productId = idCheck.data;

  const image = formData.get("image");
  if (!(image instanceof File) || image.size === 0) {
    backToProduct(productId, { error: "Elige una foto primero." });
  }
  const check = validateProductImage(image);
  if (!check.ok) backToProduct(productId, { error: check.error });

  const { data: product } = await supabase
    .from("products")
    .select("name, product_images(sort_order)")
    .eq("id", productId)
    .maybeSingle();
  if (!product) redirect("/admin/productos");

  const path = productImagePath(productId, check.extension);
  const { error: uploadError } = await supabase.storage
    .from("product-images")
    .upload(path, image, { contentType: check.contentType });
  if (uploadError) {
    backToProduct(productId, { error: "No se pudo subir la foto. Intenta de nuevo." });
  }

  const nextOrder =
    Math.max(-1, ...product.product_images.map((img) => img.sort_order)) + 1;
  const { error } = await supabase.from("product_images").insert({
    product_id: productId,
    path,
    sort_order: nextOrder,
    alt_text: product.name,
  });
  if (error) {
    // Don't leave an orphaned file behind if the row couldn't be saved.
    await supabase.storage.from("product-images").remove([path]);
    backToProduct(productId, { error: error.message });
  }

  backToProduct(productId, { ok: "Foto agregada." });
}

async function removeProductImage(formData: FormData) {
  "use server";

  const { supabase } = await requireAdmin();
  const productId = z.uuid().safeParse(formData.get("product_id"));
  const imageId = z.uuid().safeParse(formData.get("image_id"));
  if (!productId.success || !imageId.success) redirect("/admin/productos");

  const { data: image } = await supabase
    .from("product_images")
    .delete()
    .eq("id", imageId.data)
    .eq("product_id", productId.data)
    .select("path")
    .maybeSingle();

  if (image) {
    // Best effort: a leftover file is harmless, a missing row is not.
    await supabase.storage.from("product-images").remove([image.path]);
  }

  backToProduct(productId.data, { ok: "Foto quitada." });
}

export default async function EditProductPage({
  params,
  searchParams,
}: PageProps<"/admin/productos/[id]">) {
  const { id } = await params;
  const search = await searchParams;
  const error = typeof search.error === "string" ? search.error : null;
  const ok = typeof search.ok === "string" ? search.ok : null;

  const supabase = await createClient();
  const { data: product } = await supabase
    .from("products")
    .select(
      "id, name, category, description, status, material, care_instructions, size_guide, featured, variants(*), product_images(id, path, sort_order)",
    )
    .eq("id", id)
    .maybeSingle();

  if (!product) notFound();

  const images = [...product.product_images].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/admin/productos" className="text-base text-muted-foreground hover:text-foreground">
          ← Volver a productos
        </Link>
        <div className="mt-3">
          <PageHeader
            title={product.name}
            description="Cambia lo que necesites y toca “Guardar cambios”. Las fotos se guardan solas al subirlas."
          />
        </div>
      </div>

      <Notice error={error} ok={ok} />

      <Section
        title="Fotos"
        description={
          images.length > 0
            ? "La primera foto es la que se ve en la tienda."
            : "Este producto aún no tiene fotos. Agrega una para que se vea en la tienda."
        }
      >
        {images.length > 0 && (
          <ul className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {images.map((image, index) => (
              <li key={image.id} className="flex flex-col gap-2">
                <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-secondary">
                  <ProductImage
                    src={productImageUrl(image.path)}
                    alt={`Foto ${index + 1} de ${product.name}`}
                    fill
                    sizes="(min-width: 640px) 200px, 45vw"
                    className="object-cover"
                  />
                  {index === 0 && (
                    <span className="absolute left-2 top-2 rounded-full bg-card/95 px-3 py-1 text-sm font-medium text-card-foreground">
                      Principal
                    </span>
                  )}
                </div>
                <form action={removeProductImage}>
                  <input type="hidden" name="product_id" value={product.id} />
                  <input type="hidden" name="image_id" value={image.id} />
                  <ConfirmSubmitButton
                    confirmMessage="¿Quitar esta foto del producto?"
                    className={`${secondaryButtonClass} h-11 w-full px-4`}
                  >
                    Quitar foto
                  </ConfirmSubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={addProductImage}>
          <input type="hidden" name="product_id" value={product.id} />
          <PhotoPicker submitLabel="Subir esta foto" />
        </form>
      </Section>

      <form action={updateProduct} className="flex flex-col gap-5">
        <input type="hidden" name="product_id" value={product.id} />
        <input
          type="hidden"
          name="variant_ids"
          value={product.variants.map((v) => v.id).join(",")}
        />

        <Section title="Datos del producto">
          <div className="flex flex-col gap-5">
            <Field label="Nombre">
              <input name="name" required defaultValue={product.name} className={inputClass} />
            </Field>
            <CategoryField defaultValue={product.category} />
            <Field label="Descripción">
              <textarea
                name="description"
                rows={4}
                defaultValue={product.description}
                className={textareaClass}
              />
            </Field>
            <ProductDetailsFields defaults={product} />
            <Field label="¿Mostrar en la tienda?">
              <select name="status" defaultValue={product.status} className={inputClass}>
                <option value="published">Sí, visible en la tienda</option>
                <option value="draft">No, borrador (oculto)</option>
                <option value="archived">Archivado (ya no se vende)</option>
              </select>
            </Field>
          </div>
        </Section>

        {product.variants.length > 0 && (
          <Section
            title="Tallas, precio e inventario"
            description="Cada talla y color tiene su propio precio y unidades."
          >
            <ul className="flex flex-col gap-4">
              {product.variants.map((variant) => (
                <li key={variant.id} className="rounded-xl border border-border p-4">
                  <p className="text-lg font-medium text-card-foreground">
                    Talla {variant.size} · {variant.color}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-4">
                    <Field label="Precio en pesos">
                      <input
                        name={`price-${variant.id}`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        defaultValue={Math.round(variant.price_cop_minor / 100)}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Unidades">
                      <input
                        name={`stock-${variant.id}`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        defaultValue={variant.stock_on_hand}
                        className={inputClass}
                      />
                    </Field>
                  </div>
                  <label className="mt-3 flex min-h-12 items-center gap-3">
                    <input
                      name={`active-${variant.id}`}
                      type="checkbox"
                      defaultChecked={variant.active}
                      className="h-6 w-6 accent-primary"
                    />
                    <span className="text-base text-foreground">A la venta</span>
                  </label>
                  <details className="mt-2">
                    <summary className="flex min-h-12 cursor-pointer items-center text-base text-muted-foreground">
                      Peso y medidas del paquete (opcional)
                    </summary>
                    <div className="mt-3 grid grid-cols-2 gap-4">
                      <Field label="Peso (gramos)">
                        <input
                          name={`weight-${variant.id}`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={30000}
                          defaultValue={variant.weight_grams ?? ""}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Largo (cm)">
                        <input
                          name={`length-${variant.id}`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={150}
                          defaultValue={variant.length_cm ?? ""}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Ancho (cm)">
                        <input
                          name={`width-${variant.id}`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={150}
                          defaultValue={variant.width_cm ?? ""}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Alto (cm)">
                        <input
                          name={`height-${variant.id}`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={150}
                          defaultValue={variant.height_cm ?? ""}
                          className={inputClass}
                        />
                      </Field>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto sm:self-end`}>
          Guardar cambios
        </button>
      </form>

      <Section
        title="Eliminar producto"
        description="Si el producto ya tiene pedidos, se archiva en lugar de borrarse, para no perder el historial."
      >
        <form action={deleteProduct}>
          <input type="hidden" name="product_id" value={product.id} />
          <ConfirmSubmitButton
            confirmMessage={`¿Eliminar "${product.name}"? Esta acción no se puede deshacer.`}
            className={`${secondaryButtonClass} text-primary`}
          >
            Eliminar producto
          </ConfirmSubmitButton>
        </form>
      </Section>
    </div>
  );
}
