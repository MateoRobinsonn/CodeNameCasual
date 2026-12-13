import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Buyers see their order at /pedido/<order_number>?t=<token>. Order numbers
 * are sequential, so the token is what keeps one buyer from reading another
 * buyer's order. It's an HMAC of the order id with a server secret: nothing
 * extra is stored, and the same link can be rebuilt later for emails.
 */
function secret() {
  const value = process.env.ORDER_LINK_SECRET;
  if (!value || value.length < 32) {
    throw new Error(
      "Missing ORDER_LINK_SECRET (at least 32 characters). See .env.example.",
    );
  }
  return value;
}

export function orderAccessToken(orderId: string) {
  return createHmac("sha256", secret())
    .update(`order:${orderId}`)
    .digest("base64url")
    .slice(0, 32);
}

export function verifyOrderAccessToken(orderId: string, token: string) {
  const expected = Buffer.from(orderAccessToken(orderId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function orderStatusPath(orderNumber: string, orderId: string) {
  return `/pedido/${encodeURIComponent(orderNumber)}?t=${orderAccessToken(orderId)}`;
}
