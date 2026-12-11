import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * Server-side admin check for Server Actions and admin pages. RLS enforces
 * the same rule in the database; this stops unauthorized calls before they
 * reach it and before any service-role work (e.g. sending notifications).
 * app_metadata is only writable with the service role, so a user can't
 * grant it to themselves.
 */
export async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.app_metadata?.role !== "admin") {
    throw new Error("No autorizado");
  }

  return { supabase, user };
}
