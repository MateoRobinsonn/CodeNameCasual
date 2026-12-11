import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { DEFAULT_RATE_KEY, DEPARTMENTS, isDepartment } from "@/lib/colombia";
import { formatCop } from "@/lib/utils";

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
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="font-display text-2xl text-foreground">Tarifas de envío</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Lo que se le cobra a la clienta por el envío con Inter Rapidísimo. Si
          un departamento no tiene tarifa y no hay tarifa general, la tienda no
          deja comprar hacia allá.
        </p>
      </div>

      {error && (
        <p className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-primary">
          {error}
        </p>
      )}
      {ok && (
        <p className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-card-foreground">
          {ok}
        </p>
      )}

      <section className="space-y-3 rounded-xl border border-border bg-card p-4">
        <h2 className="text-sm font-medium text-card-foreground">Tarifa general</h2>
        <p className="text-sm text-muted-foreground">
          {defaultRate
            ? `Actual: ${formatCop(defaultRate.rate_cop_minor)} para todos los departamentos sin tarifa propia.`
            : "Sin tarifa general: solo se puede comprar hacia los departamentos de la lista de abajo."}
        </p>
        <form action={saveRate} className="flex items-end gap-3">
          <input type="hidden" name="department" value={DEFAULT_RATE_KEY} />
          <RateInput defaultValue={defaultRate?.rate_cop_minor} />
          <SubmitButton>Guardar</SubmitButton>
        </form>
        {defaultRate && (
          <form action={deleteRate}>
            <input type="hidden" name="id" value={defaultRate.id} />
            <button type="submit" className="text-xs text-muted-foreground hover:text-primary">
              Quitar tarifa general
            </button>
          </form>
        )}
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-card p-4">
        <h2 className="text-sm font-medium text-card-foreground">
          Tarifas por departamento
        </h2>
        {departmentRates.length > 0 && (
          <ul className="divide-y divide-border text-sm">
            {departmentRates.map((r) => (
              <li key={r.id} className="flex items-center justify-between py-2">
                <span>{r.department}</span>
                <span className="flex items-center gap-4">
                  {formatCop(r.rate_cop_minor)}
                  <form action={deleteRate}>
                    <input type="hidden" name="id" value={r.id} />
                    <button type="submit" className="text-xs text-muted-foreground hover:text-primary">
                      Quitar
                    </button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        )}
        <form action={saveRate} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-xs text-muted-foreground">Departamento</span>
            <select
              name="department"
              required
              defaultValue=""
              className="h-11 rounded-lg border border-border bg-background px-3 text-sm"
            >
              <option value="" disabled>
                Elige uno
              </option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <RateInput />
          <SubmitButton>Agregar o actualizar</SubmitButton>
        </form>
      </section>
    </div>
  );
}

function RateInput({ defaultValue }: { defaultValue?: number }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">Tarifa (pesos)</span>
      <input
        name="rate"
        required
        inputMode="numeric"
        placeholder="15000"
        defaultValue={defaultValue !== undefined ? Math.round(defaultValue / 100) : undefined}
        className="h-11 w-32 rounded-lg border border-border bg-background px-3 text-sm"
      />
    </label>
  );
}

function SubmitButton({ children }: { children: string }) {
  return (
    <button
      type="submit"
      className="h-11 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground hover:opacity-90"
    >
      {children}
    </button>
  );
}
