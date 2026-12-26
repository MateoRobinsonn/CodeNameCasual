import { randomUUID } from "node:crypto";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { productImagePath, validateProductImage } from "@/lib/product-images";
import { DETAILS_ERROR, parseProductDetails } from "@/lib/product-form";
import type { ProductStatus } from "@/lib/supabase/types";
import { slugify } from "@/lib/utils";
import { PhotoPicker } from "@/components/admin/photo-picker";
import { CategoryField, ProductDetailsFields } from "@/components/admin/product-details-fields";
import {
  Field,
  Notice,
  PageHeader,
  Section,
  inputClass,
  primaryButtonClass,
  textareaClass,
} from "@/components/admin/ui";

async function createProduct(formData: FormData) {
  "use server";

  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const status: ProductStatus =
    formData.get("status") === "draft" ? "draft" : "published";
  const size = String(formData.get("size") ?? "").trim();
  const color = String(formData.get("color") ?? "").trim();
  const priceCop = Math.round(Number(formData.get("price") ?? 0));
  const stock = Math.round(Number(formData.get("stock") ?? 0));
  const image = formData.get("image");

  // Server Actions are public endpoints: check the admin role here too,
  // not only through RLS.
  const { supabase } = await requireAdmin();

  if (!name || !category || !size || !color || !(priceCop > 0)) {
    redirect(
      `/admin/productos/nuevo?error=${encodeURIComponent(
        "Completa nombre, categoría, talla, color y precio.",
      )}`,
    );
  }

  const details = parseProductDetails(formData);
  if (!details.success) {
    redirect(`/admin/productos/nuevo?error=${encodeURIComponent(DETAILS_ERROR)}`);
  }

  if (!Number.isFinite(stock) || stock < 0) {
    redirect(
      `/admin/productos/nuevo?error=${encodeURIComponent(
        "El stock debe ser 0 o más.",
      )}`,
    );
  }

  // Validate the photo before creating anything, so a bad file doesn't
  // leave a product behind without its image.
  const photo = image instanceof File && image.size > 0 ? image : null;
  const photoCheck = photo ? validateProductImage(photo) : null;
  if (photoCheck && !photoCheck.ok) {
    redirect(`/admin/productos/nuevo?error=${encodeURIComponent(photoCheck.error)}`);
  }

  const baseSlug = slugify(name);

  let product;
  for (const slug of [baseSlug, `${baseSlug}-${randomUUID().slice(0, 4)}`]) {
    const { data, error } = await supabase
      .from("products")
      .insert({ name, slug, category, description, status, ...details.data })
      .select("id, slug")
      .single();

    if (!error) {
      product = data;
      break;
    }
    if (error.code !== "23505") {
      redirect(
        `/admin/productos/nuevo?error=${encodeURIComponent(error.message)}`,
      );
    }
  }

  if (!product) {
    redirect(
      `/admin/productos/nuevo?error=${encodeURIComponent(
        "No se pudo crear el producto. Intenta con otro nombre.",
      )}`,
    );
  }

  const sku = `${baseSlug}-${size}`.toUpperCase().replace(/[^A-Z0-9]+/g, "-");
  await supabase.from("variants").insert({
    product_id: product.id,
    sku,
    size,
    color,
    price_cop_minor: priceCop * 100,
    stock_on_hand: stock,
    active: true,
  });

  if (photo && photoCheck?.ok) {
    const path = productImagePath(product.id, photoCheck.extension);
    const { error: uploadError } = await supabase.storage
      .from("product-images")
      .upload(path, photo, { contentType: photoCheck.contentType });

    if (!uploadError) {
      await supabase.from("product_images").insert({
        product_id: product.id,
        path,
        sort_order: 0,
        alt_text: name,
      });
    }
  }

  revalidatePath("/");
  revalidatePath("/productos");
  revalidatePath("/admin/productos");
  redirect("/admin/productos");
}

export default async function NewProductPage({
  searchParams,
}: PageProps<"/admin/productos/nuevo">) {
  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/admin/productos" className="text-base text-muted-foreground hover:text-foreground">
          ← Volver a productos
        </Link>
        <div className="mt-3">
          <PageHeader
            title="Agregar producto"
            description="Llena estos tres pasos y toca “Guardar producto”. Después podrás agregar más fotos y tallas."
          />
        </div>
      </div>

      <Notice error={error} />

      <form action={createProduct} className="flex flex-col gap-5">
        <Section
          title="1. Foto"
          description="La primera foto es la que se ve en la tienda. Puedes agregarla ahora o después."
        >
          <PhotoPicker />
        </Section>

        <Section title="2. Datos del producto">
          <div className="flex flex-col gap-5">
            <Field label="Nombre" hint="Así lo verán las clientas. Ejemplo: Conjunto encaje rosa.">
              <input name="name" required className={inputClass} />
            </Field>
            <CategoryField />
            <Field label="Descripción (opcional)" hint="Cómo es la prenda y cómo queda.">
              <textarea name="description" rows={4} className={textareaClass} />
            </Field>
            <ProductDetailsFields />
            <Field label="¿Mostrar en la tienda?">
              <select name="status" defaultValue="published" className={inputClass}>
                <option value="published">Sí, mostrarlo ya</option>
                <option value="draft">No, guardarlo como borrador</option>
              </select>
            </Field>
          </div>
        </Section>

        <Section title="3. Talla, color y precio">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Talla" hint="Ejemplo: S, M, L o Única.">
              <input name="size" required className={inputClass} />
            </Field>
            <Field label="Color">
              <input name="color" required className={inputClass} />
            </Field>
            <Field label="Precio en pesos" hint="Sin puntos. Ejemplo: 89000.">
              <input name="price" type="number" inputMode="numeric" min={1} required className={inputClass} />
            </Field>
            <Field label="Unidades disponibles">
              <input
                name="stock"
                type="number"
                inputMode="numeric"
                min={0}
                defaultValue={0}
                className={inputClass}
              />
            </Field>
          </div>
        </Section>

        <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto sm:self-end`}>
          Guardar producto
        </button>
      </form>
    </div>
  );
}
