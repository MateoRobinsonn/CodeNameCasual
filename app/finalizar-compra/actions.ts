"use server";

import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPaymentProvider } from "@/lib/payments";
import { isDepartment } from "@/lib/colombia";
import { orderStatusPath } from "@/lib/orders/access";

/** How long stock stays held for a buyer who hasn't paid yet. */
const RESERVATION_MINUTES = 30;

export type CheckoutState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      /** What the buyer typed, so the form can be refilled after React resets it. */
      values: Partial<Record<CheckoutField, string>>;
      fieldErrors?: Partial<Record<CheckoutField, string>>;
      /** Variants that ran out or were unpublished; the cart highlights them. */
      unavailableVariantIds?: string[];
    }
  | { status: "ok"; redirectTo: string };

type CheckoutField =
  | "name"
  | "phone"
  | "email"
  | "department"
  | "municipality"
  | "address"
  | "notes"
  | "accept";

const FIELD_MESSAGES: Record<CheckoutField, string> = {
  name: "Escribe tu nombre completo.",
  phone: "Escribe un celular colombiano válido (10 dígitos).",
  email: "Escribe un correo válido.",
  department: "Elige tu departamento.",
  municipality: "Escribe tu municipio o ciudad.",
  address: "Escribe tu dirección completa.",
  notes: "Las indicaciones son demasiado largas.",
  accept: "Debes aceptar los términos y la política de privacidad.",
};

const schema = z.object({
  items: z
    .array(
      z.object({
        variant_id: z.uuid(),
        quantity: z.number().int().min(1).max(10),
      }),
    )
    .min(1)
    .max(20),
  name: z.string().trim().min(3).max(120),
  // Accepts "300 123 4567", "+57 3001234567", "3001234567"; stored as 10 digits.
  phone: z
    .string()
    .transform((v) => v.replace(/[\s\-()]/g, "").replace(/^\+?57(?=\d{10}$)/, ""))
    .pipe(z.string().regex(/^\d{10}$/)),
  email: z.email().max(200),
  department: z.string().refine(isDepartment),
  municipality: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(200),
  notes: z.string().trim().max(300),
  accept: z.literal("on"),
});

function parseItems(raw: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(raw ?? "[]"));
  } catch {
    return [];
  }
}

export async function placeOrder(
  _prev: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  const values = Object.fromEntries(
    (Object.keys(FIELD_MESSAGES) as CheckoutField[]).map((f) => [
      f,
      String(formData.get(f) ?? "").slice(0, 300),
    ]),
  ) as Partial<Record<CheckoutField, string>>;

  const parsed = schema.safeParse({
    items: parseItems(formData.get("items")),
    name: formData.get("name") ?? "",
    phone: formData.get("phone") ?? "",
    email: String(formData.get("email") ?? "").trim(),
    department: formData.get("department") ?? "",
    municipality: formData.get("municipality") ?? "",
    address: formData.get("address") ?? "",
    notes: formData.get("notes") ?? "",
    accept: formData.get("accept") ?? "",
  });

  if (!parsed.success) {
    const fieldErrors: Partial<Record<CheckoutField, string>> = {};
    let itemsInvalid = false;
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "items") itemsInvalid = true;
      else if (typeof field === "string" && field in FIELD_MESSAGES) {
        fieldErrors[field as CheckoutField] = FIELD_MESSAGES[field as CheckoutField];
      }
    }
    return {
      status: "error",
      values,
      message: itemsInvalid
        ? "Tu carrito no es válido. Revisa las cantidades (máximo 10 por producto)."
        : "Revisa los datos marcados.",
      fieldErrors,
    };
  }

  const input = parsed.data;
  // With no provider configured the order is still created (stock held) and
  // the order page says online payment is coming soon; a payment attempt
  // for the real provider is created later by start_payment_attempt.
  const providerName = getPaymentProvider()?.name ?? "none";
  const db = createAdminClient();

  // Prices, stock and shipping are recomputed inside create_order from the
  // database; the browser only says which variants and how many.
  const { data, error } = await db.rpc("create_order", {
    p_items: input.items,
    p_buyer: {
      name: input.name,
      phone: input.phone,
      email: input.email,
      department: input.department,
      municipality: input.municipality,
      address: input.address,
      notes: input.notes,
    },
    p_provider: providerName,
    p_payment_reference: `iyc_${randomBytes(12).toString("hex")}`,
    p_reservation_minutes: RESERVATION_MINUTES,
  });

  if (error || !data?.[0]) {
    return { ...mapCheckoutError(error?.message ?? ""), values };
  }

  const order = data[0];
  return {
    status: "ok",
    redirectTo: orderStatusPath(order.order_number, order.order_id),
  };
}

function mapCheckoutError(
  message: string,
): Omit<Extract<CheckoutState, { status: "error" }>, "values"> {
  const unavailable = message.match(
    /(?:insufficient_stock|variant_unavailable):([0-9a-f-]{36})/,
  );
  if (unavailable) {
    return {
      status: "error",
      message:
        "Uno de tus productos ya no tiene unidades suficientes. Ajusta tu carrito e intenta de nuevo.",
      unavailableVariantIds: [unavailable[1]],
    };
  }
  if (message.includes("shipping_not_configured")) {
    return {
      status: "error",
      message:
        "Todavía no tenemos tarifa de envío para tu departamento. Escríbenos por WhatsApp y te ayudamos.",
      fieldErrors: { department: "Sin tarifa de envío configurada." },
    };
  }
  if (message.includes("too_many_pending_orders")) {
    return {
      status: "error",
      message:
        "Ya tienes pedidos recientes esperando pago. Termina uno de ellos o espera 30 minutos.",
    };
  }
  console.error("create_order failed:", message);
  return {
    status: "error",
    message: "No pudimos crear tu pedido. Intenta de nuevo en un momento.",
  };
}
