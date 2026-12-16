import { WompiProvider } from "@/lib/payments/wompi";
import { processPaymentEvent } from "@/lib/payments/process";

/**
 * Wompi events (webhook) endpoint. Configure in the Wompi dashboard as
 * https://<site>/api/pagos/wompi for each environment.
 *
 * Wompi treats any answer other than 200 as a failed delivery and retries
 * (3 times within 24 hours), so:
 *   200  processed, duplicate, unknown reference or an event type we ignore
 *   401  checksum doesn't match (not from Wompi, or wrong events secret)
 *   400  body isn't a valid event
 *   500  transient problem (database down): Wompi retries later
 *   503  Wompi isn't configured on this deployment
 * Nothing in the body is trusted until the checksum is verified.
 */

const MAX_BODY_BYTES = 64 * 1024;

export async function POST(request: Request) {
  if (!process.env.WOMPI_EVENTS_SECRET || !process.env.WOMPI_PUBLIC_KEY) {
    return Response.json({ error: "not_configured" }, { status: 503 });
  }
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return Response.json({ error: "too_large" }, { status: 413 });
  }

  const rawBody = await request.text();
  if (rawBody.length > MAX_BODY_BYTES) {
    return Response.json({ error: "too_large" }, { status: 413 });
  }

  const provider = new WompiProvider();
  if (!provider.verifyWebhookSignature(rawBody, request.headers)) {
    console.warn("Wompi webhook: invalid checksum");
    return Response.json({ error: "invalid_signature" }, { status: 401 });
  }

  let event;
  try {
    event = provider.parseWebhookEvent(rawBody);
  } catch (error) {
    console.error("Wompi webhook: malformed event", error);
    return Response.json({ error: "malformed" }, { status: 400 });
  }
  if (!event) {
    // A signed event type we don't act on (e.g. nequi_token.updated).
    return Response.json({ ok: true, outcome: "ignored" });
  }

  try {
    const { outcome } = await processPaymentEvent(provider.name, event, "webhook");
    return Response.json({ ok: true, outcome });
  } catch (error) {
    console.error("Wompi webhook: processing failed", error);
    return Response.json({ error: "retry_later" }, { status: 500 });
  }
}
