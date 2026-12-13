export const CARRIER_NAME = "Inter Rapidísimo";

/**
 * Public tracking link for a guide number, built from
 * CARRIER_TRACKING_URL_TEMPLATE (e.g. "https://.../rastreo?guia={guia}").
 * TODO: confirm Inter Rapidísimo's current public tracking URL and set the
 * template; until then, links are omitted and the admin can paste one by hand.
 */
export function carrierTrackingUrl(guideNumber: string): string | null {
  const template = process.env.CARRIER_TRACKING_URL_TEMPLATE;
  if (!template || !template.includes("{guia}")) return null;
  return template.replace("{guia}", encodeURIComponent(guideNumber));
}

export function siteUrl(path = "") {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}
