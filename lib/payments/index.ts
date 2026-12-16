import "server-only";
import { WompiProvider } from "@/lib/payments/wompi";
import { SimulatedProvider } from "@/lib/payments/simulated";
import type { PaymentProvider } from "@/lib/payments/types";

export type {
  PaymentProvider,
  CheckoutRequest,
  NormalizedPaymentEvent,
  NormalizedWebhookEvent,
} from "@/lib/payments/types";

/**
 * Which payment provider the store uses right now, or null when none is
 * available (the order page then shows "Pago en línea próximamente").
 *
 *   PAYMENT_PROVIDER=wompi      Wompi (needs the WOMPI_* variables)
 *   PAYMENT_PROVIDER=simulated  test-only provider, even in production builds
 *                               (e.g. a Vercel preview); refused next to live
 *                               pub_prod_ keys
 *   unset                       Wompi if WOMPI_PUBLIC_KEY is set; otherwise the
 *                               simulated provider, but only outside production
 */
export function getPaymentProvider(): PaymentProvider | null {
  const choice = process.env.PAYMENT_PROVIDER?.trim().toLowerCase();
  const hasWompi = Boolean(process.env.WOMPI_PUBLIC_KEY);

  if (choice === "wompi") return hasWompi ? new WompiProvider() : null;
  if (choice === "simulated") return simulatedOrNull();
  if (choice) {
    console.error(`Unknown PAYMENT_PROVIDER "${choice}"; online payment disabled.`);
    return null;
  }

  if (hasWompi) return new WompiProvider();
  if (process.env.NODE_ENV !== "production") return simulatedOrNull();
  return null;
}

function simulatedOrNull(): PaymentProvider | null {
  try {
    return new SimulatedProvider();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return null;
  }
}
