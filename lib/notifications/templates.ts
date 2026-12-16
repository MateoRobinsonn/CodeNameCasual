// Email copy for order notifications: HTML (inline styles, table layout, so
// Gmail on Android renders it) plus a plain-text version.
//
// Deliberately discreet: no product photos, and subjects and preview text
// never name or describe the products. The seller email leaves out the
// buyer's address and phone; she sees them after signing in to the panel.
//
// This file has no server-only or "@/" imports so the unit tests
// (tests/unit/notifications.test.ts) can load it directly with Node.
import { formatCop } from "../utils.ts";
import type { EmailMessage, NotificationTemplate } from "./types.ts";

export type TemplateOrder = {
  id: string;
  order_number: string;
  buyer_name: string;
  buyer_email: string;
  subtotal_cop_minor?: number;
  shipping_cop_minor?: number;
  total_cop_minor: number;
  items: {
    product_name: string;
    size: string;
    color: string;
    quantity: number;
    /** Unit price snapshot. */
    price_cop_minor?: number;
  }[];
  shipment: { guide_number: string | null; tracking_url: string | null } | null;
};

export type TemplateLinks = {
  /** Buyer's private order status page. */
  orderStatusUrl: string;
  /** Admin order page (requires sign-in). */
  adminOrderUrl: string;
};

export type RenderedEmail = Omit<EmailMessage, "to" | "idempotencyKey">;

const BRAND = "Íntimo y Casual";
const CARRIER = "Inter Rapidísimo";

const COLOR = {
  page: "#fdfaf7",
  card: "#ffffff",
  text: "#2a2420",
  muted: "#6b5d55",
  border: "#ece0da",
  soft: "#f7f0ec",
  primary: "#c81e3a",
  onPrimary: "#ffffff",
};
const FONT = "Arial,Helvetica,sans-serif";
const DISPLAY_FONT = "Georgia,'Times New Roman',serif";

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Only http(s) links make it into an email; anything else is dropped. */
function safeUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function firstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || "";
}

function greeting(order: TemplateOrder) {
  const name = firstName(order.buyer_name);
  return name ? `¡Hola, ${name}!` : "¡Hola!";
}

function variantLabel(item: TemplateOrder["items"][number]) {
  return [item.size && `Talla ${item.size}`, item.color && `Color ${item.color}`]
    .filter(Boolean)
    .join(" · ");
}

function unitCount(order: TemplateOrder) {
  return order.items.reduce((sum, i) => sum + i.quantity, 0);
}

// ---------------------------------------------------------------------------
// HTML building blocks (all values passed in are escaped here)
// ---------------------------------------------------------------------------

function paragraph(text: string, opts: { muted?: boolean; small?: boolean } = {}) {
  const color = opts.muted ? COLOR.muted : COLOR.text;
  const size = opts.small ? "14px" : "16px";
  return `<p style="margin:0 0 16px;font-family:${FONT};font-size:${size};line-height:1.55;color:${color}">${escapeHtml(text)}</p>`;
}

function heading(text: string) {
  return `<h1 style="margin:0 0 16px;font-family:${DISPLAY_FONT};font-size:24px;line-height:1.3;font-weight:normal;color:${COLOR.text}">${escapeHtml(text)}</h1>`;
}

function subheading(text: string) {
  return `<h2 style="margin:24px 0 12px;font-family:${FONT};font-size:16px;line-height:1.4;font-weight:bold;color:${COLOR.text}">${escapeHtml(text)}</h2>`;
}

function button(href: string, label: string, variant: "primary" | "secondary" = "primary") {
  const bg = variant === "primary" ? COLOR.primary : COLOR.card;
  const fg = variant === "primary" ? COLOR.onPrimary : COLOR.primary;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 16px"><tr><td style="border-radius:8px;background:${bg};border:2px solid ${COLOR.primary}"><a href="${escapeHtml(href)}" target="_blank" style="display:inline-block;padding:14px 24px;font-family:${FONT};font-size:16px;font-weight:bold;line-height:1.2;color:${fg};text-decoration:none;border-radius:8px">${escapeHtml(label)}</a></td></tr></table>`;
}

function itemsTable(order: TemplateOrder, opts: { prices: boolean }) {
  const rows = order.items
    .map((item) => {
      const price =
        opts.prices && item.price_cop_minor !== undefined
          ? `<td align="right" valign="top" style="padding:12px 0;border-bottom:1px solid ${COLOR.border};font-family:${FONT};font-size:15px;color:${COLOR.text};white-space:nowrap">${escapeHtml(formatCop(item.price_cop_minor * item.quantity))}</td>`
          : "";
      return `<tr><td valign="top" style="padding:12px 12px 12px 0;border-bottom:1px solid ${COLOR.border};font-family:${FONT}"><div style="font-size:15px;line-height:1.4;color:${COLOR.text}">${escapeHtml(item.product_name)}</div><div style="font-size:14px;line-height:1.4;color:${COLOR.muted}">${escapeHtml(variantLabel(item))}</div></td><td valign="top" align="right" style="padding:12px 12px 12px 0;border-bottom:1px solid ${COLOR.border};font-family:${FONT};font-size:15px;color:${COLOR.text};white-space:nowrap">× ${item.quantity}</td>${price}</tr>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 0 8px">${rows}</table>`;
}

function totalsTable(order: TemplateOrder) {
  const row = (label: string, value: number, strong = false) =>
    `<tr><td style="padding:4px 0;font-family:${FONT};font-size:${strong ? "16px" : "15px"};color:${strong ? COLOR.text : COLOR.muted};${strong ? "font-weight:bold;" : ""}">${escapeHtml(label)}</td><td align="right" style="padding:4px 0;font-family:${FONT};font-size:${strong ? "16px" : "15px"};color:${COLOR.text};${strong ? "font-weight:bold;" : ""}white-space:nowrap">${escapeHtml(formatCop(value))}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 0 16px">${
    order.subtotal_cop_minor !== undefined ? row("Subtotal", order.subtotal_cop_minor) : ""
  }${order.shipping_cop_minor !== undefined ? row("Envío", order.shipping_cop_minor) : ""}${row(
    "Total",
    order.total_cop_minor,
    true,
  )}</table>`;
}

function highlightBox(label: string, value: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px"><tr><td style="padding:16px;background:${COLOR.soft};border-radius:8px;font-family:${FONT}"><div style="font-size:14px;line-height:1.4;color:${COLOR.muted}">${escapeHtml(label)}</div><div style="font-size:22px;line-height:1.4;font-weight:bold;letter-spacing:1px;color:${COLOR.text}">${escapeHtml(value)}</div></td></tr></table>`;
}

function steps(items: string[]) {
  const rows = items
    .map(
      (text, i) =>
        `<tr><td valign="top" style="padding:0 12px 12px 0;font-family:${FONT};font-size:15px;font-weight:bold;color:${COLOR.primary}">${i + 1}.</td><td valign="top" style="padding:0 0 12px;font-family:${FONT};font-size:15px;line-height:1.5;color:${COLOR.text}">${escapeHtml(text)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 8px">${rows}</table>`;
}

/** Full HTML document around the body. `preheader` is the inbox preview text. */
function shell(params: { title: string; preheader: string; body: string; footer: string }) {
  return `<!DOCTYPE html>
<html lang="es-CO">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>${escapeHtml(params.title)}</title>
</head>
<body style="margin:0;padding:0;background:${COLOR.page};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${escapeHtml(params.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLOR.page}">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td align="center" style="padding:0 0 16px;font-family:${DISPLAY_FONT};font-size:22px;color:${COLOR.primary}">${escapeHtml(BRAND)}</td></tr>
<tr><td style="background:${COLOR.card};border:1px solid ${COLOR.border};border-radius:12px;padding:28px 20px">
${params.body}
</td></tr>
<tr><td align="center" style="padding:16px 8px 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${COLOR.muted}">${escapeHtml(params.footer)}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

const BUYER_FOOTER = `${BRAND} · Recibes este correo porque hiciste un pedido en nuestra tienda.`;
const SELLER_FOOTER = `${BRAND} · Aviso automático de la tienda.`;

// ---------------------------------------------------------------------------
// Plain text helpers
// ---------------------------------------------------------------------------

function textItems(order: TemplateOrder, prices: boolean) {
  return order.items.map((i) => {
    const variant = variantLabel(i);
    const price =
      prices && i.price_cop_minor !== undefined ? ` — ${formatCop(i.price_cop_minor * i.quantity)}` : "";
    return `- ${i.quantity} × ${i.product_name}${variant ? ` (${variant})` : ""}${price}`;
  });
}

function textTotals(order: TemplateOrder) {
  return [
    ...(order.subtotal_cop_minor !== undefined ? [`Subtotal: ${formatCop(order.subtotal_cop_minor)}`] : []),
    ...(order.shipping_cop_minor !== undefined ? [`Envío: ${formatCop(order.shipping_cop_minor)}`] : []),
    `Total: ${formatCop(order.total_cop_minor)}`,
  ];
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

function orderConfirmed(order: TemplateOrder, links: TemplateLinks): RenderedEmail {
  const n = order.order_number;
  const subject = `Pedido ${n} confirmado`;
  const preheader = "Recibimos tu pago. Te contamos los siguientes pasos.";
  const orderUrl = safeUrl(links.orderStatusUrl);
  const intro = `Recibimos tu pago y tu pedido ${n} quedó confirmado. ¡Gracias por comprar con nosotros!`;
  const next = [
    "Preparamos tu pedido con mucho cuidado.",
    `Lo enviamos con ${CARRIER} a la dirección que nos diste.`,
    "Cuando salga, te escribimos a este correo con el número de guía para que puedas rastrearlo.",
  ];
  const privateNote =
    "Guarda este correo: el enlace es personal y te permite consultar tu pedido en cualquier momento.";

  const html = shell({
    title: subject,
    preheader,
    footer: BUYER_FOOTER,
    body: [
      heading(greeting(order)),
      paragraph(intro),
      subheading(`Tu pedido ${n}`),
      itemsTable(order, { prices: true }),
      totalsTable(order),
      subheading("¿Qué sigue?"),
      steps(next),
      orderUrl ? button(orderUrl, "Ver mi pedido") : "",
      paragraph(privateNote, { muted: true, small: true }),
    ].join("\n"),
  });

  const text = [
    greeting(order),
    "",
    intro,
    "",
    `Tu pedido ${n}:`,
    ...textItems(order, true),
    "",
    ...textTotals(order),
    "",
    "¿Qué sigue?",
    ...next.map((s, i) => `${i + 1}. ${s}`),
    "",
    ...(orderUrl ? [`Ver mi pedido: ${orderUrl}`, ""] : []),
    privateNote,
    "",
    BRAND,
  ].join("\n");

  return { subject, text, html };
}

function orderShipped(order: TemplateOrder, links: TemplateLinks): RenderedEmail {
  const n = order.order_number;
  const subject = `Pedido ${n} enviado`;
  const preheader = "Ya va en camino. Aquí tienes tu número de guía.";
  const guide = order.shipment?.guide_number?.trim() || "Pendiente";
  const trackingUrl = safeUrl(order.shipment?.tracking_url);
  const orderUrl = safeUrl(links.orderStatusUrl);
  const intro = `Tu pedido ${n} ya va en camino con ${CARRIER}.`;
  const trackingHint = trackingUrl
    ? "Con el botón de abajo puedes ver dónde va tu paquete."
    : `Puedes consultar el estado del envío con este número de guía en la página de ${CARRIER}.`;
  const thanks = "Gracias por comprar con nosotros. Si tienes alguna pregunta, escríbenos con el botón «Escríbenos» de la tienda.";

  const html = shell({
    title: subject,
    preheader,
    footer: BUYER_FOOTER,
    body: [
      heading(greeting(order)),
      paragraph(intro),
      highlightBox(`Número de guía (${CARRIER})`, guide),
      paragraph(trackingHint),
      trackingUrl ? button(trackingUrl, "Rastrear mi envío") : "",
      orderUrl ? button(orderUrl, "Ver mi pedido", trackingUrl ? "secondary" : "primary") : "",
      paragraph(thanks, { muted: true, small: true }),
    ].join("\n"),
  });

  const text = [
    greeting(order),
    "",
    intro,
    "",
    `Número de guía (${CARRIER}): ${guide}`,
    trackingHint,
    ...(trackingUrl ? [`Rastrear mi envío: ${trackingUrl}`] : []),
    ...(orderUrl ? [`Ver mi pedido: ${orderUrl}`] : []),
    "",
    thanks,
    "",
    BRAND,
  ].join("\n");

  return { subject, text, html };
}

function sellerOrderPaid(order: TemplateOrder, links: TemplateLinks): RenderedEmail {
  const n = order.order_number;
  const units = unitCount(order);
  const subject = `Nuevo pedido pagado ${n}`;
  const preheader = `${units} ${units === 1 ? "unidad" : "unidades"} por preparar.`;
  const adminUrl = safeUrl(links.adminOrderUrl);
  const intro = `El pago del pedido ${n} fue aprobado. Ya lo puedes preparar.`;
  const privacy =
    "La dirección y el teléfono de la clienta están en el panel (debes iniciar sesión).";

  // No buyer name, address or phone here on purpose (see AGENTS.md).
  const html = shell({
    title: subject,
    preheader,
    footer: SELLER_FOOTER,
    body: [
      heading("Nuevo pedido pagado"),
      paragraph(intro),
      highlightBox("Pedido", n),
      subheading(`Productos (${units} ${units === 1 ? "unidad" : "unidades"})`),
      itemsTable(order, { prices: false }),
      totalsTable(order),
      adminUrl ? button(adminUrl, "Abrir pedido en el panel") : "",
      paragraph(privacy, { muted: true, small: true }),
    ].join("\n"),
  });

  const text = [
    "Nuevo pedido pagado",
    "",
    intro,
    "",
    `Pedido: ${n}`,
    `Productos (${units} ${units === 1 ? "unidad" : "unidades"}):`,
    ...textItems(order, false),
    "",
    ...textTotals(order),
    "",
    ...(adminUrl ? [`Abrir pedido en el panel: ${adminUrl}`, ""] : []),
    privacy,
  ].join("\n");

  return { subject, text, html };
}

export function renderTemplate(
  template: NotificationTemplate,
  order: TemplateOrder,
  links: TemplateLinks,
): RenderedEmail {
  switch (template) {
    case "order_confirmed":
      return orderConfirmed(order, links);
    case "order_shipped":
      return orderShipped(order, links);
    case "seller_order_paid":
      return sellerOrderPaid(order, links);
  }
}
