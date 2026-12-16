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

const isProd = process.env.NODE_ENV === "production";

// Content-Security-Policy: a static header, the "Without Nonces" option in
// node_modules/next/dist/docs/app/guides/content-security-policy.md.
// A nonce-based CSP would force every page into dynamic rendering (no static
// pages, no CDN cache) for little gain here: the site renders no
// user-supplied HTML and loads no third-party scripts. Scripts are therefore
// limited to our own origin plus the inline bootstrap scripts Next emits
// ('unsafe-inline'). Revisit (nonces via proxy.ts) if third-party scripts
// such as analytics or a chat widget are ever added.
//
// Supabase: only this project's own origin (Storage images, auth/data calls
// from the browser). When the URL isn't known at build time (CI, demo mode)
// nothing is loaded from Supabase anyway, so the wildcard is a safe fallback.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)
  : undefined;
const supabaseOrigin = supabaseUrl?.origin ?? "https://*.supabase.co";
const supabaseRealtime = supabaseUrl
  ? `${supabaseUrl.protocol === "https:" ? "wss" : "ws"}://${supabaseUrl.host}`
  : "wss://*.supabase.co";

// Wompi: the buyer leaves for Wompi's hosted checkout with a full-page
// redirect (lib/payments/wompi.ts). form-action also governs redirects that
// follow a form submission (e.g. a Server Action posted before JavaScript
// loads that answers with a redirect), so Wompi's checkout origin is listed
// there. No Wompi script, iframe or fetch runs on our pages; if a Wompi JS
// widget is ever added, extend script-src/frame-src/connect-src too.
const WOMPI_CHECKOUT_ORIGIN = "https://checkout.wompi.co";

const cspDirectives = [
  "default-src 'self'",
  // 'unsafe-eval' only in dev: Next/React's Fast Refresh and error-overlay
  // stack-trace reconstruction use eval(), but — per React's own warning —
  // never in a production build, so prod stays without it.
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  // blob: lets the admin photo picker preview a photo before uploading it.
  `img-src 'self' data: blob: ${supabaseOrigin}`,
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseOrigin} ${supabaseRealtime}`,
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  `form-action 'self' ${WOMPI_CHECKOUT_ORIGIN}`,
  "object-src 'none'",
  "manifest-src 'self'",
];
// Dev serves plain HTTP; upgrade-insecure-requests would make the browser
// rewrite every asset/navigation request to https:// and fail to connect.
if (isProd) cspDirectives.push("upgrade-insecure-requests");
const contentSecurityPolicy = cspDirectives.join("; ");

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
  async headers() {
    const headers = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Content-Security-Policy", value: contentSecurityPolicy },
    ];
    // HSTS tells the browser to remember "always use HTTPS for this host" —
    // sending it from the plain-HTTP dev server breaks localhost until that
    // policy expires/is cleared. Vercel serves production over HTTPS, so
    // this only ever reaches real browsers there.
    if (isProd) {
      headers.unshift({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" });
    }
    return [{ source: "/:path*", headers }];
  },
};

export default nextConfig;
