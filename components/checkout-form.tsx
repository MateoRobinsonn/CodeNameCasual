"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/cart-provider";
import { placeOrder, type CheckoutState } from "@/app/finalizar-compra/actions";
import { DEPARTMENTS, shippingRateFor } from "@/lib/colombia";
import { EmptyState, card, inputClass, primaryButton } from "@/components/ui";
import { cn, formatCop } from "@/lib/utils";

const initialState: CheckoutState = { status: "idle" };
const stepTitle = "font-display text-xl font-medium text-foreground sm:text-2xl";

export function CheckoutForm({
  rates,
}: {
  rates: { department: string; rate_cop_minor: number }[];
}) {
  const router = useRouter();
  const { items, subtotalCopMinor, clear } = useCart();
  const [state, formAction, pending] = useActionState(placeOrder, initialState);
  const [department, setDepartment] = useState("");

  useEffect(() => {
    if (state.status === "ok") {
      clear();
      router.replace(state.redirectTo);
    }
  }, [state, clear, router]);

  if (state.status === "ok") {
    return (
      <p className="mt-8 text-muted-foreground">Creando tu pedido…</p>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mt-8">
        <EmptyState
          title="Tu carrito está vacío"
          action={
            <Link href="/productos" className={primaryButton}>
              Ver catálogo
            </Link>
          }
        >
          Agrega productos al carrito para finalizar la compra.
        </EmptyState>
      </div>
    );
  }

  const shipping = department ? shippingRateFor(department, rates) : null;
  const noRate = department !== "" && shipping === null;
  const errors = state.status === "error" ? state.fieldErrors ?? {} : {};
  const values = state.status === "error" ? state.values : {};
  const unavailable =
    state.status === "error" ? state.unavailableVariantIds ?? [] : [];

  const itemsPayload = JSON.stringify(
    items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
  );

  return (
    <form action={formAction} className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-start">
      <input type="hidden" name="items" value={itemsPayload} />

      <div className="flex flex-col gap-8 lg:col-span-7">
        <section className={cn(card, "flex flex-col gap-4 p-5 sm:p-6")}>
          <h2 className={stepTitle}>Tus datos</h2>
          <Field label="Nombre completo" error={errors.name}>
            <input
              name="name"
              required
              autoComplete="name"
              defaultValue={values.name}
              className={inputClass}
            />
          </Field>
          <Field label="Celular" error={errors.phone}>
            <input
              name="phone"
              required
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="300 123 4567"
              defaultValue={values.phone}
              className={inputClass}
            />
          </Field>
          <Field label="Correo electrónico" error={errors.email}>
            <input
              name="email"
              required
              type="email"
              autoComplete="email"
              defaultValue={values.email}
              className={inputClass}
            />
          </Field>
        </section>

        <section className={cn(card, "flex flex-col gap-4 p-5 sm:p-6")}>
          <h2 className={stepTitle}>Dirección de envío</h2>
          <Field label="Departamento" error={errors.department}>
            <select
              name="department"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className={inputClass}
            >
              <option value="" disabled>
                Elige tu departamento
              </option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Municipio o ciudad" error={errors.municipality}>
            <input
              name="municipality"
              required
              autoComplete="address-level2"
              defaultValue={values.municipality}
              className={inputClass}
            />
          </Field>
          <Field label="Dirección" error={errors.address}>
            <input
              name="address"
              required
              autoComplete="street-address"
              placeholder="Calle 10 # 20-30, apto 401"
              defaultValue={values.address}
              className={inputClass}
            />
          </Field>
          <Field label="Indicaciones para la entrega (opcional)" error={errors.notes}>
            <textarea
              name="notes"
              rows={2}
              maxLength={300}
              defaultValue={values.notes}
              className={cn(inputClass, "h-auto py-3")}
            />
          </Field>
        </section>
      </div>

      <div className="flex flex-col gap-6 lg:sticky lg:top-24 lg:col-span-5">
        <section className={cn(card, "flex flex-col gap-3 p-5 sm:p-6")}>
          <h2 className={stepTitle}>Resumen</h2>
          <ul className="flex flex-col gap-2 text-sm">
            {items.map((item) => (
              <li
                key={item.variantId}
                className={cn(
                  "flex justify-between gap-4",
                  unavailable.includes(item.variantId) && "text-primary",
                )}
              >
                <span>
                  {item.quantity} × {item.productName}{" "}
                  <span className="text-muted-foreground">
                    ({item.size} · {item.color})
                  </span>
                  {unavailable.includes(item.variantId) && " — sin unidades suficientes"}
                </span>
                <span>{formatCop(item.priceCopMinor * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-1 border-t border-border pt-3 text-sm">
            <Row label="Subtotal" value={formatCop(subtotalCopMinor)} />
            <Row
              label="Envío (Inter Rapidísimo)"
              value={
                shipping !== null
                  ? formatCop(shipping)
                  : noRate
                    ? "No disponible"
                    : "Elige tu departamento"
              }
            />
            {shipping !== null && (
              <Row
                label="Total"
                value={formatCop(subtotalCopMinor + shipping)}
                strong
              />
            )}
          </div>
          {noRate && (
            <p className="text-sm text-primary">
              Todavía no enviamos a este departamento desde la tienda en línea.
              Escríbenos por WhatsApp y te ayudamos.
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Confirmamos precios, unidades y envío al crear el pedido. Tus
            productos quedan reservados 30 minutos mientras pagas. Empaque
            discreto, sin marcas visibles.
          </p>
        </section>

        <label className="flex items-start gap-3 text-sm text-foreground">
          <input
            name="accept"
            type="checkbox"
            required
            defaultChecked={values.accept === "on"}
            className="mt-0.5 h-5 w-5 accent-primary"
          />
          <span>
            Acepto los{" "}
            <Link href="/politicas/terminos" className="underline" target="_blank">
              términos
            </Link>{" "}
            y la{" "}
            <Link href="/politicas/privacidad" className="underline" target="_blank">
              política de privacidad
            </Link>
            , y autorizo el uso de mis datos para gestionar este pedido.
          </span>
        </label>
        {errors.accept && <p className="-mt-4 text-sm text-primary">{errors.accept}</p>}

        {state.status === "error" && (
          <p
            role="alert"
            className="rounded-lg border border-primary/30 bg-accent px-4 py-3 text-sm text-primary"
          >
            {state.message}
          </p>
        )}

        <button
          type="submit"
          disabled={pending || noRate}
          className={cn(primaryButton, "min-h-14 w-full")}
        >
          {pending ? "Creando pedido…" : "Confirmar pedido"}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
      {error && <span className="text-sm text-primary">{error}</span>}
    </label>
  );
}

function Row({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex justify-between",
        strong ? "pt-1 text-base font-medium text-card-foreground" : "text-muted-foreground",
      )}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
