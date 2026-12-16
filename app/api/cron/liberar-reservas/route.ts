import { createHash, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Scheduled clean-up (vercel.json cron): closes unpaid orders whose stock
 * hold ran out, and declined orders whose payment window passed, so their
 * status is current. Availability never depends on this running: expired
 * holds stop counting the moment they expire, and checkout and the admin
 * order list call the same function.
 *
 * Vercel Cron sends "Authorization: Bearer $CRON_SECRET" when CRON_SECRET is
 * set in the project. Without CRON_SECRET this endpoint refuses everything.
 */
function authorized(header: string | null) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16 || !header) return false;
  // Hash both sides so the comparison is constant-time regardless of length.
  const a = createHash("sha256").update(header).digest();
  const b = createHash("sha256").update(`Bearer ${secret}`).digest();
  return timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  if (!authorized(request.headers.get("authorization"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data, error } = await createAdminClient().rpc("release_expired_reservations");
  if (error) {
    console.error("release_expired_reservations failed:", error.message);
    return Response.json({ error: "failed" }, { status: 500 });
  }
  return Response.json({ ok: true, closedOrders: data });
}
