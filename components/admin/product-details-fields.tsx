import { Field, inputClass, textareaClass } from "@/components/admin/ui";
import { CATEGORY_ORDER } from "@/lib/catalog";
import { SIZE_GUIDE_KEYS, SIZE_GUIDE_LABELS } from "@/lib/size-guides";

/** Category input with the storefront's usual categories as suggestions. */
export function CategoryField({ defaultValue }: { defaultValue?: string }) {
  return (
    <Field label="Categoría" hint="Elige una de la lista o escribe una nueva.">
      <input
        name="category"
        required
        list="product-categories"
        defaultValue={defaultValue}
        autoComplete="off"
        className={inputClass}
      />
      <datalist id="product-categories">
        {CATEGORY_ORDER.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>
    </Field>
  );
}

/** Material, care, size guide and "featured" (migration 0005). */
export function ProductDetailsFields({
  defaults,
}: {
  defaults?: {
    material?: string;
    care_instructions?: string;
    size_guide?: string | null;
    featured?: boolean;
  };
}) {
  return (
    <>
      <Field label="Material (opcional)" hint="Ejemplo: Encaje 90% nylon, 10% elastano.">
        <textarea
          name="material"
          rows={2}
          maxLength={500}
          defaultValue={defaults?.material ?? ""}
          className={textareaClass}
        />
      </Field>
      <Field label="Cuidados (opcional)" hint="Ejemplo: Lavar a mano con agua fría. Secar a la sombra.">
        <textarea
          name="care_instructions"
          rows={3}
          maxLength={1000}
          defaultValue={defaults?.care_instructions ?? ""}
          className={textareaClass}
        />
      </Field>
      <Field label="Guía de tallas" hint="La tabla de medidas que verá la clienta en el producto.">
        <select name="size_guide" defaultValue={defaults?.size_guide ?? ""} className={inputClass}>
          <option value="">Sin guía (por ejemplo, talla única)</option>
          {SIZE_GUIDE_KEYS.map((key) => (
            <option key={key} value={key}>
              {SIZE_GUIDE_LABELS[key]}
            </option>
          ))}
        </select>
      </Field>
      <label className="flex min-h-12 items-center gap-3">
        <input
          name="featured"
          type="checkbox"
          defaultChecked={defaults?.featured ?? false}
          className="h-6 w-6 accent-primary"
        />
        <span className="text-base text-foreground">Destacar en la página de inicio</span>
      </label>
    </>
  );
}
