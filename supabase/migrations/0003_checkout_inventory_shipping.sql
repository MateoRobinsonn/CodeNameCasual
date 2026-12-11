-- Íntimo y Casual: checkout, inventory reservation, shipping rates, audit.
--
-- What this migration adds and why:
--   1. shipping_rates: admin-configured rate per department, with a '*' row as
--      the default/flat rate. Checkout refuses to create an order when no rate
--      applies, so the site never charges a shipping fee nobody set.
--   2. inventory_reservations: stock held for an order while the buyer pays.
--      Available stock = stock_on_hand - active, unexpired reservations.
--      stock_on_hand stays the physical count the seller edits; it is only
--      decremented once, when a payment is confirmed (commit_order_inventory).
--   3. stock_movements: append-only audit log of every stock_on_hand change.
--   4. create_order(): one transaction that locks the variant rows, checks
--      availability, recomputes prices and shipping from the database (never
--      from the browser), and writes the order, item snapshots, reservations
--      and pending payment row. Row locks make concurrent checkouts for the
--      last unit serialize: exactly one wins.
--   5. Tighter order RLS: the admin can read orders and update fulfillment
--      fields, but cannot insert/delete orders or change payment status or
--      totals from the browser. Payment state comes only from server code
--      running with the service role (the payment webhook, Phase 2).

-- ---------------------------------------------------------------------------
-- 1. Shipping rates
-- ---------------------------------------------------------------------------

create table shipping_rates (
  id uuid primary key default gen_random_uuid(),
  -- A department name from lib/colombia.ts, or '*' for the default rate.
  department text not null unique,
  rate_cop_minor integer not null check (rate_cop_minor >= 0),
  updated_at timestamptz not null default now()
);

create trigger shipping_rates_set_updated_at before update on shipping_rates
  for each row execute function set_updated_at();

alter table shipping_rates enable row level security;

create policy "public read shipping rates" on shipping_rates
  for select using (true);

create policy "admin write shipping rates" on shipping_rates
  for all using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------------------
-- 2. Inventory reservations
-- ---------------------------------------------------------------------------

create type reservation_status as enum ('active', 'committed', 'released');

create table inventory_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  -- restrict: a variant that was ever ordered can't be hard-deleted; archive
  -- the product instead so receipts keep their snapshots.
  variant_id uuid not null references variants(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  status reservation_status not null default 'active',
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (order_id, variant_id)
);

create index inventory_reservations_active_idx
  on inventory_reservations(variant_id, expires_at)
  where status = 'active';

alter table inventory_reservations enable row level security;

-- Read-only for the admin; only the security-definer functions below write.
create policy "admin read reservations" on inventory_reservations
  for select using (is_admin());

-- ---------------------------------------------------------------------------
-- 3. Stock audit log
-- ---------------------------------------------------------------------------

create table stock_movements (
  id bigint generated always as identity primary key,
  variant_id uuid not null references variants(id) on delete cascade,
  order_id uuid references orders(id) on delete set null,
  delta integer not null,
  stock_after integer not null,
  reason text not null,
  actor uuid,
  created_at timestamptz not null default now()
);

create index stock_movements_variant_id_idx on stock_movements(variant_id);

alter table stock_movements enable row level security;

create policy "admin read stock movements" on stock_movements
  for select using (is_admin());

-- Callers that change stock for a specific reason set these per-transaction:
--   set_config('app.stock_reason', 'order_paid', true)
--   set_config('app.stock_order_id', '<uuid>', true)
-- Anything else (the product editor) is logged as 'initial_stock'/'admin_edit'.
create function log_stock_movement() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_delta integer;
  v_reason text;
  v_order uuid;
begin
  v_delta := new.stock_on_hand - case when tg_op = 'INSERT' then 0 else old.stock_on_hand end;
  if tg_op = 'UPDATE' and v_delta = 0 then
    return new;
  end if;

  v_reason := coalesce(
    nullif(current_setting('app.stock_reason', true), ''),
    case when tg_op = 'INSERT' then 'initial_stock' else 'admin_edit' end
  );
  v_order := nullif(current_setting('app.stock_order_id', true), '')::uuid;

  insert into stock_movements (variant_id, order_id, delta, stock_after, reason, actor)
  values (new.id, v_order, v_delta, new.stock_on_hand, v_reason, auth.uid());

  return new;
end;
$$;

create trigger variants_log_stock
  after insert or update of stock_on_hand on variants
  for each row execute function log_stock_movement();

-- ---------------------------------------------------------------------------
-- 4. Orders, shipments, notifications: schema additions
-- ---------------------------------------------------------------------------

create sequence order_number_seq start 1001;

alter table orders
  alter column order_number set default 'IYC-' || nextval('order_number_seq');

create index orders_created_at_idx on orders(created_at desc);
create index orders_buyer_email_idx on orders(buyer_email, created_at);
create index orders_buyer_phone_idx on orders(buyer_phone, created_at);

alter table shipments
  add constraint shipments_order_id_key unique (order_id),
  add column shipped_at timestamptz,
  add column updated_at timestamptz not null default now();

create trigger shipments_set_updated_at before update on shipments
  for each row execute function set_updated_at();

-- 'sending' lets exactly one request claim a notification before calling the
-- provider, so a double-clicked "save" can't send the same email twice.
alter type notification_status add value if not exists 'sending';

alter table notifications
  add column attempts integer not null default 0,
  add column last_error text;

-- ---------------------------------------------------------------------------
-- 5. Order RLS: read + limited update for the admin, nothing else
-- ---------------------------------------------------------------------------

drop policy "admin manage orders" on orders;
drop policy "admin manage order items" on order_items;
drop policy "admin manage payments" on payments;
drop policy "admin manage shipments" on shipments;
drop policy "admin manage notifications" on notifications;
drop policy "admin manage payment events" on payment_events;

create policy "admin read orders" on orders
  for select using (is_admin());
create policy "admin update orders" on orders
  for update using (is_admin()) with check (is_admin());

create policy "admin read order items" on order_items
  for select using (is_admin());

create policy "admin read payments" on payments
  for select using (is_admin());

create policy "admin read shipments" on shipments
  for select using (is_admin());
create policy "admin insert shipments" on shipments
  for insert with check (is_admin());
create policy "admin update shipments" on shipments
  for update using (is_admin()) with check (is_admin());

create policy "admin read notifications" on notifications
  for select using (is_admin());

create policy "admin read payment events" on payment_events
  for select using (is_admin());

-- Browser sessions (anon/authenticated) may only move fulfillment forward
-- along the seller's manual steps, and may never touch payment status,
-- totals or the order number. Trusted server code (service role, which is
-- what the payment webhook uses) and direct SQL are not restricted here.
create function guard_order_update() returns trigger
language plpgsql set search_path = public as $$
begin
  if coalesce(auth.role(), '') not in ('anon', 'authenticated') then
    return new;
  end if;

  if new.payment_status is distinct from old.payment_status then
    raise exception 'payment_status can only be changed by the payment provider integration';
  end if;

  if new.order_number is distinct from old.order_number
     or new.subtotal_cop_minor is distinct from old.subtotal_cop_minor
     or new.shipping_cop_minor is distinct from old.shipping_cop_minor
     or new.total_cop_minor is distinct from old.total_cop_minor
     or new.created_at is distinct from old.created_at then
    raise exception 'order totals and identifiers are read-only';
  end if;

  -- Keep in sync with ADMIN_TRANSITIONS in lib/orders/status.ts.
  if new.fulfillment_status is distinct from old.fulfillment_status
     and not (
       (old.fulfillment_status = 'paid' and new.fulfillment_status in ('preparing', 'shipped'))
       or (old.fulfillment_status = 'preparing' and new.fulfillment_status = 'shipped')
       or (old.fulfillment_status = 'shipped' and new.fulfillment_status = 'delivered')
     ) then
    raise exception 'invalid fulfillment transition % -> %',
      old.fulfillment_status, new.fulfillment_status;
  end if;

  return new;
end;
$$;

create trigger orders_guard_update before update on orders
  for each row execute function guard_order_update();

-- Release held stock whenever an order stops waiting for payment without
-- being paid (declined/expired/voided payment, or canceled).
create function release_order_reservations(p_order_id uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  update inventory_reservations
     set status = 'released', resolved_at = now()
   where order_id = p_order_id and status = 'active';
$$;

create function release_reservations_on_order_change() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (new.payment_status is distinct from old.payment_status
        and new.payment_status in ('declined', 'expired', 'voided'))
     or (new.fulfillment_status is distinct from old.fulfillment_status
        and new.fulfillment_status in ('canceled', 'refunded')) then
    perform release_order_reservations(new.id);
  end if;
  return new;
end;
$$;

create trigger orders_release_reservations after update on orders
  for each row execute function release_reservations_on_order_change();

-- ---------------------------------------------------------------------------
-- 6. Checkout functions
-- ---------------------------------------------------------------------------

-- Stock a buyer can still take: physical stock minus everyone else's holds.
create function variant_available(p_variant_id uuid, p_exclude_order uuid default null)
returns integer
language sql stable security definer set search_path = public, pg_temp as $$
  select v.stock_on_hand - coalesce((
    select sum(r.quantity)
      from inventory_reservations r
     where r.variant_id = v.id
       and r.status = 'active'
       and r.expires_at > now()
       and (p_exclude_order is null or r.order_id <> p_exclude_order)
  ), 0)::integer
  from variants v
  where v.id = p_variant_id;
$$;

-- Public: availability for published, active variants only.
create function get_available_stock(p_variant_ids uuid[])
returns table (variant_id uuid, available integer)
language sql stable security definer set search_path = public, pg_temp as $$
  select v.id, greatest(variant_available(v.id), 0)
    from variants v
    join products p on p.id = v.product_id
   where v.id = any(p_variant_ids)
     and v.active
     and p.status = 'published';
$$;

-- Marks unpaid orders whose holds have run out as expired/canceled, which
-- releases their stock through orders_release_reservations.
-- TODO(Phase 2): when Wompi reports a payment as PENDING (PSE, Nequi), extend
-- the hold instead of letting it expire mid-payment, and handle an approval
-- that arrives after expiry (commit_order_inventory returns
-- 'insufficient_stock' if the stock was sold meanwhile).
create function release_expired_reservations() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_count integer;
begin
  with expired as (
    select distinct r.order_id
      from inventory_reservations r
      join orders o on o.id = r.order_id
     where r.status = 'active'
       and r.expires_at <= now()
       and o.payment_status = 'pending'
  ), updated as (
    update orders o
       set payment_status = 'expired', fulfillment_status = 'canceled'
      from expired e
     where o.id = e.order_id
    returning o.id
  )
  select count(*) into v_count from updated;

  update payments p
     set status = 'expired'
    from orders o
   where o.id = p.order_id
     and o.payment_status = 'expired'
     and p.status = 'pending';

  return v_count;
end;
$$;

-- Creates a pending order. Everything that affects money is read from the
-- database. Raises with a machine-readable message on failure:
--   invalid_items, invalid_buyer, too_many_pending_orders,
--   variant_unavailable:<id>, insufficient_stock:<id>, shipping_not_configured
create function create_order(
  p_items jsonb,               -- [{"variant_id": uuid, "quantity": int}, ...]
  p_buyer jsonb,               -- name, phone, email, department, municipality, address, notes
  p_provider text,
  p_payment_reference text,
  p_reservation_minutes integer default 30
)
returns table (
  order_id uuid,
  order_number text,
  subtotal_cop_minor integer,
  shipping_cop_minor integer,
  total_cop_minor integer
)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order_id uuid;
  v_order_number text;
  v_subtotal integer := 0;
  v_shipping integer;
  v_email text := lower(trim(p_buyer ->> 'email'));
  v_phone text := trim(p_buyer ->> 'phone');
  v_department text := trim(p_buyer ->> 'department');
  v_line record;
  v_available integer;
  v_lines jsonb;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0
     or jsonb_array_length(p_items) > 20 then
    raise exception 'invalid_items';
  end if;

  if coalesce(trim(p_buyer ->> 'name'), '') = '' or coalesce(v_email, '') = ''
     or coalesce(v_phone, '') = '' or coalesce(v_department, '') = ''
     or coalesce(trim(p_buyer ->> 'municipality'), '') = ''
     or coalesce(trim(p_buyer ->> 'address'), '') = '' then
    raise exception 'invalid_buyer';
  end if;

  if p_reservation_minutes not between 5 and 120 then
    raise exception 'invalid reservation window';
  end if;

  -- Free up stock held by abandoned checkouts before checking availability.
  perform release_expired_reservations();

  -- Each pending order holds stock, so cap how many one buyer can open.
  if (select count(*) from orders o
       where o.payment_status = 'pending'
         and o.created_at > now() - interval '30 minutes'
         and (o.buyer_email = v_email or o.buyer_phone = v_phone)) >= 3 then
    raise exception 'too_many_pending_orders';
  end if;

  -- Merge duplicate lines, validate quantities.
  select coalesce(jsonb_agg(jsonb_build_object('variant_id', s.variant_id, 'quantity', s.quantity)), '[]'::jsonb)
    into v_lines
    from (
      select (item ->> 'variant_id')::uuid as variant_id,
             sum((item ->> 'quantity')::integer)::integer as quantity
        from jsonb_array_elements(p_items) as item
       group by 1
    ) s;

  if exists (select 1 from jsonb_to_recordset(v_lines) as l(variant_id uuid, quantity integer)
              where l.variant_id is null or l.quantity is null or l.quantity < 1 or l.quantity > 10) then
    raise exception 'invalid_items';
  end if;

  -- Lock the variant rows in a fixed order so concurrent checkouts for the
  -- same items queue up behind each other instead of overselling.
  perform 1 from variants v
    where v.id in (select l.variant_id from jsonb_to_recordset(v_lines) as l(variant_id uuid, quantity integer))
    order by v.id
    for update;

  for v_line in
    select l.variant_id, l.quantity, v.id as found_id, v.active, v.price_cop_minor,
           p.status as product_status
      from jsonb_to_recordset(v_lines) as l(variant_id uuid, quantity integer)
      left join variants v on v.id = l.variant_id
      left join products p on p.id = v.product_id
     order by l.variant_id
  loop
    if v_line.found_id is null or not v_line.active or v_line.product_status <> 'published' then
      raise exception 'variant_unavailable:%', v_line.variant_id;
    end if;

    v_available := variant_available(v_line.variant_id);
    if v_line.quantity > v_available then
      raise exception 'insufficient_stock:%', v_line.variant_id;
    end if;

    v_subtotal := v_subtotal + v_line.price_cop_minor * v_line.quantity;
  end loop;

  select r.rate_cop_minor into v_shipping
    from shipping_rates r
   where r.department in (v_department, '*')
   order by (r.department = '*')  -- department-specific rate wins
   limit 1;

  if v_shipping is null then
    raise exception 'shipping_not_configured';
  end if;

  insert into orders (
    buyer_name, buyer_phone, buyer_email, buyer_department, buyer_municipality,
    buyer_address, buyer_notes, subtotal_cop_minor, shipping_cop_minor, total_cop_minor
  ) values (
    trim(p_buyer ->> 'name'), v_phone, v_email, v_department,
    trim(p_buyer ->> 'municipality'), trim(p_buyer ->> 'address'),
    nullif(trim(coalesce(p_buyer ->> 'notes', '')), ''),
    v_subtotal, v_shipping, v_subtotal + v_shipping
  )
  returning orders.id, orders.order_number into v_order_id, v_order_number;

  insert into order_items (order_id, variant_id, sku, product_name, size, color, price_cop_minor, quantity)
  select v_order_id, v.id, v.sku, p.name, v.size, v.color, v.price_cop_minor, l.quantity
    from jsonb_to_recordset(v_lines) as l(variant_id uuid, quantity integer)
    join variants v on v.id = l.variant_id
    join products p on p.id = v.product_id;

  insert into inventory_reservations (order_id, variant_id, quantity, expires_at)
  select v_order_id, l.variant_id, l.quantity,
         now() + make_interval(mins => p_reservation_minutes)
    from jsonb_to_recordset(v_lines) as l(variant_id uuid, quantity integer);

  insert into payments (order_id, provider, provider_reference, status, amount_cop_minor)
  values (v_order_id, p_provider, p_payment_reference, 'pending', v_subtotal + v_shipping);

  return query select v_order_id, v_order_number, v_subtotal, v_shipping, v_subtotal + v_shipping;
end;
$$;

-- Called once a payment is confirmed by the provider (Phase 2 webhook).
-- Deducts stock exactly once. Returns:
--   'committed'          stock deducted now
--   'already_committed'  a previous call already did it (duplicate webhook)
--   'insufficient_stock' the hold expired and the stock was sold meanwhile;
--                        nothing changed, the order needs manual review/refund
create function commit_order_inventory(p_order_id uuid) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_line record;
begin
  perform 1 from orders where id = p_order_id for update;
  if not found then
    raise exception 'order not found';
  end if;

  if exists (select 1 from inventory_reservations
              where order_id = p_order_id and status = 'committed') then
    return 'already_committed';
  end if;

  perform 1 from variants v
    where v.id in (select r.variant_id from inventory_reservations r where r.order_id = p_order_id)
    order by v.id
    for update;

  for v_line in
    select r.variant_id, r.quantity from inventory_reservations r
     where r.order_id = p_order_id
  loop
    if v_line.quantity > variant_available(v_line.variant_id, p_order_id) then
      return 'insufficient_stock';
    end if;
  end loop;

  perform set_config('app.stock_reason', 'order_paid', true);
  perform set_config('app.stock_order_id', p_order_id::text, true);

  update variants v
     set stock_on_hand = v.stock_on_hand - r.quantity
    from inventory_reservations r
   where r.order_id = p_order_id and r.variant_id = v.id;

  update inventory_reservations
     set status = 'committed', resolved_at = now()
   where order_id = p_order_id;

  perform set_config('app.stock_reason', '', true);
  perform set_config('app.stock_order_id', '', true);

  return 'committed';
end;
$$;

-- Supabase grants EXECUTE on new public functions to anon/authenticated by
-- default. Only the availability lookup is meant for the browser.
revoke execute on function create_order(jsonb, jsonb, text, text, integer) from public, anon, authenticated;
revoke execute on function commit_order_inventory(uuid) from public, anon, authenticated;
revoke execute on function release_expired_reservations() from public, anon, authenticated;
revoke execute on function release_order_reservations(uuid) from public, anon, authenticated;
revoke execute on function variant_available(uuid, uuid) from public, anon, authenticated;
grant execute on function create_order(jsonb, jsonb, text, text, integer) to service_role;
grant execute on function commit_order_inventory(uuid) to service_role;
grant execute on function release_expired_reservations() to service_role;
grant execute on function get_available_stock(uuid[]) to anon, authenticated, service_role;
