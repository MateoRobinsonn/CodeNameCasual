import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { DEFAULT_RATE_KEY, DEPARTMENTS, isDepartment } from "@/lib/colombia";
import { formatCop } from "@/lib/utils";
import {
  Field,
  Notice,
  PageHeader,
  Section,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/admin/ui";

const pesos = z
  .string()
  .trim()
  .regex(/^\d{1,7}$/, "Escribe la tarifa en pesos, sin puntos ni signos (máximo 9.999.999).");

function done(params: Record<string, string>): never {
  revalidatePath("/admin/envios");
  revalidatePath("/finalizar-compra");
  redirect(`/admin/envios?${new URLSearchParams(params)}`);
}

async function saveRate(formData: FormData) {
  "use server";
  const { supabase } = await requireAdmin();

  const department = String(formData.get("department") ?? "");
  if (department !== DEFAULT_RATE_KEY && !isDepartment(department)) {
    done({ error: "Departamento no válido." });
  }
  const rate = pesos.safeParse(formData.get("rate") ?? "");
  if (!rate.success) done({ error: rate.error.issues[0].message });

  const { error } = await supabase
    .from("shipping_rates")
    .upsert(
      { department, rate_cop_minor: Number(rate.data) * 100 },
      { onConflict: "department" },
    );
  if (error) done({ error: error.message });
  done({ ok: "Tarifa guardada." });
}

async function deleteRate(formData: FormData) {
  "use server";
  const { supabase } = await requireAdmin();
  const id = z.uuid().parse(formData.get("id"));
  const { error } = await supabase.from("shipping_rates").delete().eq("id", id);
  if (error) done({ error: error.message });
  done({ ok: "Tarifa eliminada." });
}

export default async function ShippingRatesPage({
  searchParams,
}: PageProps<"/admin/envios">) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  const { supabase } = await requireAdmin();
  const search = await searchParams;
  const error = typeof search.error === "string" ? search.error : null;
  const ok = typeof search.ok === "string" ? search.ok : null;

  const { data: rates } = await supabase
    .from("shipping_rates")
    .select("id, department, rate_cop_minor")
    .order("department");

  const defaultRate = rates?.find((r) => r.department === DEFAULT_RATE_KEY);
  const departmentRates = rates?.filter((r) => r.department !== DEFAULT_RATE_KEY) ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Envíos"
        description="Lo que se le cobra a la clienta por el envío con Inter Rapidísimo. Si un departamento no tiene tarifa y no hay tarifa general, la tienda no deja comprar hacia allá."
      />

      <Notice error={error} ok={ok} />

      <Section
        title="Tarifa general"
        description={
          defaultRate
            ? `Ahora: ${formatCop(defaultRate.rate_cop_minor)} para todos los departamentos sin tarifa propia.`
            : "Sin tarifa general: solo se puede comprar hacia los departamentos de la lista de abajo."
        }
      >
        <form action={saveRate} className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <input type="hidden" name="department" value={DEFAULT_RATE_KEY} />
          <RateInput defaultValue={defaultRate?.rate_cop_minor} />
          <button type="submit" className={primaryButtonClass}>
            Guardar
          </button>
        </form>
        {defaultRate && (
          <form action={deleteRate} className="mt-4">
            <input type="hidden" name="id" value={defaultRate.id} />
            <button type="submit" className={`${secondaryButtonClass} text-primary`}>
              Quitar tarifa general
            </button>
          </form>
        )}
      </Section>

      <Section
        title="Tarifas por departamento"
        description="Úsalas si algún departamento cuesta distinto a la tarifa general."
      >
        {departmentRates.length > 0 && (
          <ul className="mb-5 divide-y divide-border">
            {departmentRates.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-base">
                <span className="font-medium">{r.department}</span>
                <span className="flex items-center gap-4">
                  {formatCop(r.rate_cop_minor)}
                  <form action={deleteRate}>
                    <input type="hidden" name="id" value={r.id} />
                    <button type="submit" className={`${secondaryButtonClass} h-11 px-4 text-primary`}>
                      Quitar
                    </button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        )}
        <form action={saveRate} className="flex flex-col gap-4">
          <Field label="Departamento">
            <select name="department" required defaultValue="" className={inputClass}>
              <option value="" disabled>
                Elige uno
              </option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
          <RateInput />
          <button type="submit" className={`${primaryButtonClass} sm:self-start`}>
            Agregar o actualizar
          </button>
        </form>
      </Section>
    </div>
  );
}

function RateInput({ defaultValue }: { defaultValue?: number }) {
  return (
    <Field label="Tarifa en pesos" hint="Sin puntos. Ejemplo: 15000.">
      <input
        name="rate"
        required
        inputMode="numeric"
        defaultValue={defaultValue !== undefined ? Math.round(defaultValue / 100) : undefined}
        className={`${inputClass} sm:w-48`}
      />
    </Field>
  );
}
