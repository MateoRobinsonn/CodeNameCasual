import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// `next dev` only trusts localhost. Opening the dev server from a phone at
// this laptop's network address (http://10.x.x.x:3000 or 192.168.x.x) makes
// Next block its dev assets/HMR and print the allowedDevOrigins warning.
// Allow this machine's own IPv4 addresses (recomputed on each start, so it
// follows you between Wi-Fi networks), plus any extra hostnames listed in
// DEV_ALLOWED_ORIGINS (comma-separated, e.g. a tunnel). Dev-only: the
// option has no effect on `next build` / production.
const lanAddresses = Object.values(networkInterfaces())
  .flatMap((addresses) => addresses ?? [])
  .filter((ni) => ni.family === "IPv4" && !ni.internal)
  .map((ni) => ni.address);
const extraDevOrigins = (process.env.DEV_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);

const supabaseProjectRef = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
  : undefined;

const nextConfig: NextConfig = {
  allowedDevOrigins: [...lanAddresses, ...extraDevOrigins],
  images: {
    remotePatterns: supabaseProjectRef
      ? [{ protocol: "https", hostname: supabaseProjectRef, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
  experimental: {
    // Matches the 5MB cap on the product-images storage bucket
    // (supabase/migrations/0002_storage.sql), plus headroom for the
    // rest of the product form's fields.
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
};

export default nextConfig;
