# Íntimo y Casual

Lencería y ropa interior — tienda en línea para una vendedora en Colombia,
precios en COP, pensada primero para Android Chrome. Ver [AGENTS.md](./AGENTS.md)
para el brief completo de producto y las reglas de negocio.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS v4 · Supabase (Postgres,
Auth, Storage) · Wompi Colombia (checkout hospedado)

## Estructura

```
app/                  storefront (Spanish routes) + /admin route group
components/           shared UI (header, footer, WhatsApp button)
lib/supabase/         browser/server/admin Supabase clients + generated types
lib/payments/         payment provider adapter (Wompi implementation)
supabase/migrations/  SQL schema + RLS policies
supabase/seed.sql     sample catalog for local dev
scripts/bootstrap-admin.ts   one-time admin user creation (no public signup)
scripts/upload-placeholder-images.ts   dev placeholder photos for the seed
tests/db/             database tests (PGlite)
tests/e2e/            Playwright page-stability smoke tests
.github/              CI workflow, Dependabot, PR template
```

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the Supabase values and
   `ORDER_LINK_SECRET`. Everything else is optional while developing.
3. `npm run db:push` to apply migrations to your linked Supabase project.
4. `npm run db:seed` loads 16 sample products (14 published, with sizes,
   colours, stock, one last-unit variant and one sold-out size) plus **demo**
   shipping rates, then `npm run seed:images` uploads their photos.
5. `npm run bootstrap-admin` to create the single admin user.
6. `npm run dev` and open http://localhost:3000. Admin panel at `/admin/login`.

With no Wompi keys, checkout uses the **simulated payment** page
(`/pago-simulado`, "Modo de pruebas: no se cobra dinero") with Aprobar /
Rechazar / Dejar pendiente buttons. It goes through the same processing as a
real Wompi webhook, so the whole flow (stock commit, emails, admin) can be
tried end to end. In `next dev` emails are printed to the terminal.

**Connecting the real services** (Wompi in the seller's name, Resend,
WhatsApp, Inter Rapidísimo, Vercel) is walked through step by step, in
Spanish, in [docs/CONFIGURACION.md](./docs/CONFIGURACION.md).

## What's built

- Catalog with category filter, search and sort; product pages with variant
  availability, size guide, material/care and discreet-packaging note;
  persistent cart.
- Checkout at `/finalizar-compra`: `create_order()` recomputes prices, stock
  and shipping in the database and holds stock for 30 minutes.
- Payments (migration 0004): provider adapter (`lib/payments`) with Wompi
  Web Checkout and a simulated provider. The Wompi webhook
  (`/api/pagos/wompi`) and the buyer's return both go through
  `apply_payment_event()`: idempotent per event, checks reference and amount,
  commits stock exactly once, extends holds for pending PSE/Nequi, flags late
  or duplicate payments for review, handles declines, voids and refunds.
  Buyers can retry a declined payment with a new reference.
- Buyer order page `/pedido/<número>?t=<token>` (HMAC link) with pay / retry
  / pending / paid / expired states.
- Admin: products (with photos, variants, featured, size guide), orders with
  payment timeline and review banner, cancel unpaid orders, manual
  fulfillment and Inter Rapidísimo guide entry, shipping rates.
- Email (Resend or console): buyer confirmation, seller "paid order" alert
  (no buyer address), buyer shipped email with guide number. Each is sent at
  most once per order; failed or stuck ones can be retried from the admin.
- Draft policy pages (privacy, terms, shipping/returns, payments) and FAQ,
  marked for review by a Colombian advisor; WhatsApp "Escríbenos" buttons;
  static CSP.
- `/api/cron/liberar-reservas` (Vercel Cron, daily) closes expired orders.
  Availability never depends on it: expired holds stop counting immediately.

Before launch: see the checklist in docs/CONFIGURACION.md (real Wompi keys,
legal review of the policies, real products and photos,
`NEXT_PUBLIC_DEMO_MODE=false`, a small live purchase and refund).

## Tests

| Command | What it checks |
| --- | --- |
| `npm run lint` / `npm run typecheck` | ESLint (Next rules) and TypeScript |
| `npm run test:unit` | Email templates (escaping, discretion), email provider selection and the send-once claim rules |
| `npm run test:db` | All migrations + seed in PGlite (in-process Postgres, no Docker): checkout, stock holds, expiry, RLS, order guards, catalog/seed, payment events (approve, duplicate, mismatch, decline, pending, late approval, refund), Wompi signatures |
| `npm run test:e2e` | Playwright page-stability smoke tests on a production build (port 3100), on an Android phone (Pixel 7) and a 1366px laptop: every buyer page loads, logs no browser errors and doesn't scroll sideways; plus 404s, admin access, security headers and add-to-cart |
| `npm run check` | All of the above, in CI order |

The first time, run `npx playwright install chromium`. Locally the e2e tests
read `.env.local` and run against your real catalog; in CI they run with no
secrets (empty catalog). `E2E_BASE_URL=https://… npm run test:e2e` points them
at an already deployed URL, such as a Vercel preview.

`npm run seed:images` uploads the seed catalog's **sample** stock photos
(`supabase/seed-images/`, stored under `seed/v2/…`) that are missing from
Storage (dev only). They must be replaced by the seller's own photos before
launch; credits are in [docs/CREDITOS-FOTOS.md](docs/CREDITOS-FOTOS.md).

## Development workflow

- `main` is what production deploys. Work on a branch, open a pull request,
  and merge only when the **CI** workflow (`.github/workflows/ci.yml`) is
  green: lint, types, `npm audit` (high and above), DB tests, production build
  and the smoke tests.
- One-time GitHub setup (Settings → Branches → add a rule for `main`):
  require a pull request, require the `checks` status check, block force
  pushes and deletions. Also turn on Dependabot alerts and secret scanning
  (Settings → Code security). Dependabot update PRs are configured in
  `.github/dependabot.yml`.
- On Vercel every PR gets a preview deployment; check it on a phone before
  merging. If a bad change still reaches production, use Instant Rollback to
  the previous deployment, then fix forward on a branch.
- Never edit a migration that has been applied to a Supabase project; add a
  new numbered one instead.
- Pages fail independently: `app/error.tsx` shows a retry screen inside the
  normal header and footer, and `app/global-error.tsx` covers the root layout.

## Security

- Secrets live only in `.env.local` (git-ignored) and the host's environment
  variables. Only `NEXT_PUBLIC_*` values reach the browser.
- Every Server Action that changes data calls `requireAdmin()` (`lib/auth.ts`)
  as well as relying on the database RLS policies.
- Uploaded photos are checked for type (JPG/PNG/WebP) and size (5 MB) and
  stored under server-generated paths (`lib/product-images.ts`).
- Responses send baseline security headers (`next.config.ts`). A static
  Content-Security-Policy is set there too (see the comment for why not nonces).
- Report vulnerabilities privately to the repository owner, not in a public
  issue.

## Accounts and setup outside this repo

Creating third-party accounts, verifying a merchant identity, and entering
production secrets isn't something that can be done from the repo. Create a
Supabase project, a Wompi merchant account, and a hosting project (Vercel or
similar), then fill in `.env.local` / the host's environment variables
accordingly.
