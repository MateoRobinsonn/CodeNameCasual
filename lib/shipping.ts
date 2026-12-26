export const CARRIER_NAME = "Inter Rapidísimo";

/**
 * Inter Rapidísimo's public "Sigue tu envío" box, on their home page, where
 * anyone can type one or more guide numbers (12–13 digits).
 *
 * VERIFICAR (revisado 2026-12): their site has no deep link that takes the
 * guide number in the URL. The home page form POSTs the number to their own
 * /api/search_guia, receives an opaque internal id and only then redirects to
 * /api/tracking_redirect?guid=<id>; that id is not the guide number, so we
 * can't build it ourselves. Older paths such as /sigue-tu-envio/ return 404.
 * So by default we link to this page and show the guide number for the buyer
 * to copy. If Inter Rapidísimo publishes a URL that accepts the guide number,
 * set CARRIER_TRACKING_URL_TEMPLATE (with {guia}) and it takes precedence.
 * No carrier API integration, on purpose (see AGENTS.md).
 */
export const CARRIER_TRACKING_PAGE_URL = "https://www.interrapidisimo.com/";

const GUIDE_PLACEHOLDER = "{guia}";

/** CARRIER_TRACKING_URL_TEMPLATE if it is a usable https URL with {guia}. */
function trackingTemplate(): string | null {
  const template = process.env.CARRIER_TRACKING_URL_TEMPLATE?.trim();
  return template && template.startsWith("https://") && template.includes(GUIDE_PLACEHOLDER)
    ? template
    : null;
}

/**
 * Public tracking link for a guide number: the configured template with the
 * guide number filled in, or else the carrier's public tracking page (where
 * the buyer pastes the number). Always show the guide number next to it.
 */
export function carrierTrackingUrl(guideNumber: string): string {
  const template = trackingTemplate();
  return template
    ? template.replaceAll(GUIDE_PLACEHOLDER, encodeURIComponent(guideNumber.trim()))
    : CARRIER_TRACKING_PAGE_URL;
}

/** True when the tracking link opens the guide directly (template configured). */
export function carrierTrackingIsDeepLink(): boolean {
  return trackingTemplate() !== null;
}

export function siteUrl(path = "") {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}
