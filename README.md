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
```

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the Supabase and Wompi
   values (see "Accounts and setup outside this repo" below).
3. `npm run db:push` to apply migrations to your linked Supabase project
   (or `npm run db:start` first if you're using the local Supabase stack).
4. `npm run db:seed` to load sample products.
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

`npm run test:db` runs all migrations and the seed in PGlite (in-process
Postgres, no Docker) and checks checkout, stock holds, expiry, RLS and the
order guards.

## Accounts and setup outside this repo

Creating third-party accounts, verifying a merchant identity, and entering
production secrets isn't something that can be done from the repo. Create a
Supabase project, a Wompi merchant account, and a hosting project (Vercel or
similar), then fill in `.env.local` / the host's environment variables
accordingly.
