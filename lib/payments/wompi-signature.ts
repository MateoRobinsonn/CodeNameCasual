// Pure Wompi signature helpers (no env, no server-only import) so they can be
// unit-tested with plain Node: tests/payments/wompi-signature.test.mjs checks
// them against the worked examples in Wompi's docs.
//
// Verified against docs.wompi.co (Colombia) in December 2026:
//   * Web Checkout "signature:integrity" = SHA-256 hex of
//     <reference><amount-in-cents><currency>[<expiration-time>]<integrity secret>
//     https://docs.wompi.co/docs/colombia/widget-checkout-web/
//   * Event checksum = SHA-256 hex of the values named in
//     signature.properties (paths inside `data`, in order), then the event's
//     `timestamp`, then the events secret. Compared case-insensitively; the
//     same value is also sent in the X-Event-Checksum header.
//     https://docs.wompi.co/docs/colombia/eventos/
import { createHash, timingSafeEqual } from "node:crypto";

const sha256Hex = (value: string) =>
  createHash("sha256").update(value, "utf8").digest("hex");

export function wompiIntegritySignature(params: {
  reference: string;
  amountInCents: number;
  currency: string;
  integritySecret: string;
  expirationTime?: string;
}): string {
  return sha256Hex(
    `${params.reference}${params.amountInCents}${params.currency}${params.expirationTime ?? ""}${params.integritySecret}`,
  );
}

type WompiEventEnvelope = {
  data?: unknown;
  timestamp?: unknown;
  signature?: { properties?: unknown; checksum?: unknown };
};

function valueAtPath(obj: unknown, path: string): string {
  const value = path
    .split(".")
    .reduce<unknown>(
      (acc, key) =>
        acc && typeof acc === "object" ? (acc as Record<string, unknown>)[key] : undefined,
      obj,
    );
  return value === undefined || value === null ? "" : String(value);
}

/** The string that gets hashed (docs' "Paso 3"), or null if the event lacks the fields. */
export function wompiEventChecksumInput(event: WompiEventEnvelope, eventsSecret: string): string | null {
  const properties = event.signature?.properties;
  if (!Array.isArray(properties) || properties.length === 0) return null;
  if (!properties.every((p) => typeof p === "string" && /^[A-Za-z0-9_.]+$/.test(p))) return null;
  if (typeof event.timestamp !== "number" && typeof event.timestamp !== "string") return null;

  const values = (properties as string[]).map((p) => valueAtPath(event.data, p)).join("");
  return `${values}${event.timestamp}${eventsSecret}`;
}

/** The checksum Wompi would send for this event, or null if it lacks the fields. */
export function wompiEventChecksum(event: WompiEventEnvelope, eventsSecret: string): string | null {
  const input = wompiEventChecksumInput(event, eventsSecret);
  return input === null ? null : sha256Hex(input);
}

/** Constant-time comparison of the computed checksum with the received one(s). */
export function verifyWompiEventChecksum(
  event: WompiEventEnvelope,
  eventsSecret: string,
  headerChecksum?: string | null,
): boolean {
  const expected = wompiEventChecksum(event, eventsSecret);
  const received = event.signature?.checksum;
  if (!expected || typeof received !== "string") return false;

  const matches = (candidate: string) => {
    const a = Buffer.from(expected.toLowerCase());
    const b = Buffer.from(candidate.toLowerCase());
    return a.length === b.length && timingSafeEqual(a, b);
  };
  if (!matches(received)) return false;
  // If the header is present it must agree with the body.
  return headerChecksum ? matches(headerChecksum) : true;
}
