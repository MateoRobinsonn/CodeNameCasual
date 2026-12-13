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
2. Copy `.env.example` to `.env.local` and fill in the Supabase and Wompi
   values (see "Accounts and setup outside this repo" below).
3. `npm run db:push` to apply migrations to your linked Supabase project
   (or `npm run db:start` first if you're using the local Supabase stack).
4. `npm run db:seed` to load sample products, then `npm run seed:images` for
   their placeholder photos.
5. `npm run bootstrap-admin` to create the single admin user.
6. Sign in at `/admin/login` and set at least one shipping rate in `/admin/envios`;
   checkout refuses orders when no rate applies.
7. `npm run dev` and open http://localhost:3000. Admin panel at `/admin/login`.

Without `.env.local` configured, the storefront still renders (catalog shows
an empty state) but `/admin` will say Supabase isn't configured.

## What's built vs. what's next

Built:
- Catalog, product pages, persistent cart, admin product editor (steps 1–2).
- Checkout at `/finalizar-compra`: short Colombian address form, shipping
  shown before confirming. `create_order()` (migration 0003) recomputes
  prices, stock and shipping in the database and holds the stock for 30
  minutes. Concurrent checkouts for the last unit are serialized by row locks.
- Buyer order page at `/pedido/<número>?t=<token>` (HMAC link, nothing
  guessable).
- Admin: orders list/detail (`/admin/pedidos`), guide number entry, manual
  fulfillment steps (paid → preparing → shipped → delivered), shipping rates
  (`/admin/envios`). Payment status and totals are read-only for the admin,
  enforced in the database.
- Notification plumbing with one-send-per-order deduplication. No email
  provider is connected yet, so notifications stay "pending" (visible and
  retryable on the admin order page).

Next (needs outside accounts, see AGENTS.md):
- Phase 2: Wompi sandbox checkout + verified webhook → mark paid,
  `commit_order_inventory()`, seller "order paid" email.
- Phase 3: email provider, WhatsApp number, policy text.

## Tests

| Command | What it checks |
| --- | --- |
| `npm run lint` / `npm run typecheck` | ESLint (Next rules) and TypeScript |
| `npm run test:db` | All migrations + seed in PGlite (in-process Postgres, no Docker): checkout, stock holds, expiry, RLS and order guards |
| `npm run test:e2e` | Playwright page-stability smoke tests on a production build (port 3100), on an Android phone (Pixel 7) and a 1366px laptop: every buyer page loads, logs no browser errors and doesn't scroll sideways; plus 404s, admin access, security headers and add-to-cart |
| `npm run check` | All of the above, in CI order |

The first time, run `npx playwright install chromium`. Locally the e2e tests
read `.env.local` and run against your real catalog; in CI they run with no
secrets (empty catalog). `E2E_BASE_URL=https://… npm run test:e2e` points them
at an already deployed URL, such as a Vercel preview.

`npm run seed:images` uploads soft placeholder photos for seeded
`placeholder/…` image paths that are missing from Storage (dev only).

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
- Responses send baseline security headers (`next.config.ts`). A full script
  Content-Security-Policy is a TODO once the Wompi checkout domains are final.
- Report vulnerabilities privately to the repository owner, not in a public
  issue.

## Accounts and setup outside this repo

Creating third-party accounts, verifying a merchant identity, and entering
production secrets isn't something that can be done from the repo. Create a
Supabase project, a Wompi merchant account, and a hosting project (Vercel or
similar), then fill in `.env.local` / the host's environment variables
accordingly.
