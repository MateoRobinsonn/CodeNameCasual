import { formatCop } from "@/lib/utils";
import type { EmailMessage, NotificationTemplate } from "@/lib/notifications/types";

export type TemplateOrder = {
  id: string;
  order_number: string;
  buyer_name: string;
  buyer_email: string;
  total_cop_minor: number;
  items: { product_name: string; size: string; color: string; quantity: number }[];
  shipment: { guide_number: string | null; tracking_url: string | null } | null;
};

export type TemplateLinks = {
  /** Buyer's private order status page. */
  orderStatusUrl: string;
  /** Admin order page (requires sign-in). */
  adminOrderUrl: string;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function itemLines(order: TemplateOrder) {
  return order.items.map(
    (i) => `${i.quantity} × ${i.product_name} (${i.size} · ${i.color})`,
  );
}

function layout(lines: string[], link?: { href: string; label: string }) {
  const body = lines.map((l) => `<p>${escapeHtml(l)}</p>`).join("");
  const button = link
    ? `<p><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></p>`
    : "";
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#222">${body}${button}</div>`;
}

/**
 * Email copy. Deliberately discreet: no product photos, and the subject
 * line never names the products. The seller email leaves out the buyer's
 * address; she sees it after signing in.
 */
export function renderTemplate(
  template: NotificationTemplate,
  order: TemplateOrder,
  links: TemplateLinks,
): Omit<EmailMessage, "to"> {
  switch (template) {
    case "order_shipped": {
      const guide = order.shipment?.guide_number ?? "";
      const tracking = order.shipment?.tracking_url;
      const lines = [
        `Hola ${order.buyer_name},`,
        `Tu pedido ${order.order_number} va en camino con Inter Rapidísimo.`,
        `Número de guía: ${guide}`,
        ...(tracking ? [`Rastrea tu envío: ${tracking}`] : []),
        "Gracias por comprar en Íntimo y Casual.",
      ];
      return {
        subject: `Tu pedido ${order.order_number} fue enviado`,
        text: [...lines, `Estado del pedido: ${links.orderStatusUrl}`].join("\n"),
        html: layout(lines, { href: links.orderStatusUrl, label: "Ver mi pedido" }),
      };
    }
    case "seller_order_paid": {
      const lines = [
        `Nuevo pedido pagado: ${order.order_number}`,
        `Total: ${formatCop(order.total_cop_minor)}`,
        ...itemLines(order),
      ];
      return {
        subject: `Pedido pagado ${order.order_number}`,
        text: [...lines, `Ver en el panel: ${links.adminOrderUrl}`].join("\n"),
        html: layout(lines, { href: links.adminOrderUrl, label: "Abrir pedido en el panel" }),
      };
    }
  }
}
