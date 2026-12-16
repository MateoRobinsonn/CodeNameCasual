-- Íntimo y Casual: payment processing (Phase 2).
--
-- What this migration adds and why:
--   1. Review flags on orders (needs_review, review_reason) for payments
--      that went through but can't simply be fulfilled: approved after the
--      stock was sold, paid twice, amount mismatch, paid after the seller
--      canceled. The admin panel shows a banner; the seller decides
--      (refund in the Wompi dashboard, or contact the buyer).
--      cancel_reason records why an order was canceled ('expired'/'admin').
--   2. payments.created_at, so payment attempts can be listed in order.
--   3. payment_events gains a few typed columns (reference, status, amount,
--      outcome, order/payment ids) so it doubles as the payment audit log
--      the admin timeline reads. payload keeps only minimal, non-sensitive
--      metadata chosen by the server (no card data, no buyer details).
--   4. apply_payment_event(): the single, idempotent entry point that turns a
--      provider-confirmed transaction state into order/payment/stock changes.
--      Webhook, return-URL reconciliation and the simulated provider all
--      call it through lib/payments/process.ts.
--   5. start_payment_attempt(): a new payment row (new unique reference) for
--      an order whose payment was declined, or whose pending payment was
--      created for another provider. Re-holds the stock if it was released.
--   6. cancel_unpaid_order(): lets the admin cancel an order that is still
--      waiting for payment; the existing trigger releases its stock hold.
--   7. release_expired_reservations() replaced: same behaviour as 0003, plus
--      it also closes declined orders once their payment window has passed,
--      and records cancel_reason = 'expired'. Resolves the TODO(Phase 2) in
--      0003: PENDING payments (PSE/Nequi) now extend the hold (see 4) instead
--      of expiring mid-payment, and late approvals are handled in (4).
--
-- Lock order, used everywhere to avoid deadlocks: orders row first, then its
-- payments rows, then variants (in id order, as in 0003).

-- ---------------------------------------------------------------------------
-- 1. Order review flags and cancel reason
-- ---------------------------------------------------------------------------

alter table orders
  add column needs_review boolean not null default false,
  add column review_reason text,
  add column cancel_reason text check (cancel_reason in ('expired', 'admin'));

-- Small partial index: the admin list asks "which orders need review?".
create index orders_needs_review_idx on orders(created_at desc) where needs_review;

-- ---------------------------------------------------------------------------
-- 2. Payment attempts get a creation time
-- ---------------------------------------------------------------------------

alter table payments
  add column created_at timestamptz not null default now();

-- ---------------------------------------------------------------------------
-- 3. payment_events as an audit log
-- ---------------------------------------------------------------------------

alter table payment_events
  add column order_id uuid references orders(id) on delete set null,
  add column payment_id uuid references payments(id) on delete set null,
  add column reference text,
  add column transaction_id text,
  add column status text,
  add column amount_cop_minor integer,
  add column outcome text;

alter table payment_events alter column payload set default '{}'::jsonb;

create index payment_events_order_id_idx on payment_events(order_id, created_at);
create index payment_events_payment_id_idx on payment_events(payment_id);

-- ---------------------------------------------------------------------------
-- 4. apply_payment_event
-- ---------------------------------------------------------------------------
--
-- Inputs come from trusted server code only, after it verified the webhook
-- signature or fetched the transaction from the provider's API with the
-- private key. p_status is one of: approved, declined, pending, voided,
-- refunded, error. p_event_id must be stable for "the same fact", e.g.
-- '<transaction id>:<STATUS>' so a webhook and a return-URL lookup of the
-- same approval collapse into one event.
--
-- Returns one of:
--   'duplicate'          event already processed; nothing changed
--   'unknown_reference'  no payment with that reference for that provider
--   'amount_mismatch'    approved amount/currency differs from what we asked
--                        for: not marked paid, order flagged for review
--   'paid'               approved; stock committed; order is now paid
--   'already_paid'       approved again for a payment already approved
--   'paid_needs_review'  approved, money taken, but the order can't simply be
--                        shipped (stock sold meanwhile, double payment, or the
--                        seller had canceled): flagged for manual review
--   'pending'            provider says still in progress (PSE/Nequi); hold
--                        extended
--   'declined'           declined/error; hold released if no other attempt
--                        is still open
--   'refunded'           voided/refunded after approval
--   'ignored'            stale or out-of-order update (e.g. 'pending' after
--                        'approved'); recorded but no state change
create function apply_payment_event(
  p_provider text,
  p_event_id text,
  p_reference text,
  p_transaction_id text,
  p_status text,
  p_amount_cop_minor integer,
  p_metadata jsonb
) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  -- How long a PENDING (PSE/Nequi) payment keeps the stock held from now,
  -- and the absolute cap counted from order creation, so a payment stuck in
  -- "pending" at the bank can't hold stock forever.
  c_pending_hold constant interval := interval '60 minutes';
  c_pending_cap constant interval := interval '3 hours';

  v_event_id uuid;
  v_processed timestamptz;
  v_order_id uuid;
  v_order orders%rowtype;
  v_payment payments%rowtype;
  v_outcome text;
  v_commit text;
  v_currency text := coalesce(p_metadata ->> 'currency', 'COP');
  v_reason text;
begin
  if p_status not in ('approved', 'declined', 'pending', 'voided', 'refunded', 'error') then
    raise exception 'invalid payment status %', p_status;
  end if;
  if coalesce(p_event_id, '') = '' or coalesce(p_reference, '') = '' then
    raise exception 'event id and reference are required';
  end if;

  -- 4a. Idempotency. The unique (provider, event_id) index makes a second,
  -- concurrent delivery of the same event wait here until the first one
  -- commits, then see it as processed.
  insert into payment_events (provider, event_id, reference, transaction_id, status,
                              amount_cop_minor, payload)
  values (p_provider, p_event_id, p_reference, p_transaction_id, p_status,
          p_amount_cop_minor,
          -- Only a whitelisted set of short, non-sensitive keys is kept.
          coalesce((
            select jsonb_object_agg(key, left(value #>> '{}', 100))
              from jsonb_each(coalesce(p_metadata, '{}'::jsonb))
             where key in ('source', 'currency', 'payment_method_type', 'environment', 'sent_at')
          ), '{}'::jsonb))
  on conflict (provider, event_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    select id, processed_at into v_event_id, v_processed
      from payment_events
     where provider = p_provider and event_id = p_event_id
       for update;
    if v_processed is not null then
      return 'duplicate';
    end if;
    -- Recorded before but not processed (an earlier delivery with an unknown
    -- reference): try again now.
  end if;

  -- 4b. Find and lock the order, then its payment row (see lock order above).
  select order_id into v_order_id
    from payments
   where provider_reference = p_reference and provider = p_provider;

  if v_order_id is null then
    -- Left unprocessed so a later redelivery is evaluated again.
    update payment_events set outcome = 'unknown_reference' where id = v_event_id;
    return 'unknown_reference';
  end if;

  select * into v_order from orders where id = v_order_id for update;
  select * into v_payment from payments
   where provider_reference = p_reference and provider = p_provider
     for update;

  update payment_events
     set order_id = v_order.id, payment_id = v_payment.id
   where id = v_event_id;

  -- Remember the provider's transaction id (the latest one for this reference).
  if p_transaction_id is not null
     and v_payment.provider_transaction_id is distinct from p_transaction_id
     and v_payment.status <> 'approved' then
    update payments set provider_transaction_id = p_transaction_id where id = v_payment.id;
  end if;

  -- 4c. Approved -----------------------------------------------------------
  if p_status = 'approved' then
    if v_payment.status = 'approved' then
      v_outcome := 'already_paid';

    elsif v_payment.status in ('voided', 'refunded') then
      -- A refunded payment can't become approved again; something is off.
      v_outcome := 'ignored';

    elsif p_amount_cop_minor is distinct from v_payment.amount_cop_minor
          or v_currency <> 'COP' then
      -- Never mark paid on an amount we didn't ask for. The integrity
      -- signature should make this impossible; if it happens, a person must
      -- look at it (the buyer may have been charged).
      update orders
         set needs_review = true,
             review_reason = format(
               'El pago %s llegó aprobado por %s %s, pero el pedido es por %s COP. No se marcó como pagado.',
               p_reference, p_amount_cop_minor, v_currency, v_payment.amount_cop_minor)
       where id = v_order.id;
      v_outcome := 'amount_mismatch';

    elsif v_order.payment_status = 'approved' then
      -- Another attempt for this order was already approved: the buyer paid
      -- twice. Keep the money trail correct and ask the seller to refund one.
      update payments set status = 'approved', provider_transaction_id = p_transaction_id
       where id = v_payment.id;
      update orders
         set needs_review = true,
             review_reason = format(
               'La clienta pagó dos veces este pedido (referencia %s). Reembolsa uno de los pagos desde Wompi.',
               p_reference)
       where id = v_order.id;
      v_outcome := 'paid_needs_review';

    else
      -- Deduct stock exactly once. Works for late approvals too: if the hold
      -- expired but the units are still available, it commits normally.
      v_commit := commit_order_inventory(v_order.id);

      update payments set status = 'approved', provider_transaction_id = p_transaction_id
       where id = v_payment.id;
      -- Other open attempts of the same order can no longer be used.
      update payments set status = 'expired'
       where order_id = v_order.id and id <> v_payment.id and status = 'pending';

      if v_commit in ('committed', 'already_committed') then
        update orders
           set payment_status = 'approved',
               fulfillment_status = 'paid',
               cancel_reason = null
         where id = v_order.id;

        if v_order.cancel_reason = 'admin' then
          -- Seller canceled while the buyer was still paying. Stock was
          -- available, so the order is fulfillable, but she should know.
          update orders
             set needs_review = true,
                 review_reason = 'Cancelaste este pedido, pero la clienta alcanzó a pagarlo. '
                   || 'Puedes enviarlo normalmente o reembolsar el pago desde Wompi.'
           where id = v_order.id;
          v_outcome := 'paid_needs_review';
        else
          v_outcome := 'paid';
        end if;
      else
        -- 'insufficient_stock': the hold expired and the units were sold to
        -- someone else. The money was taken, so record the payment as
        -- approved, but the order can't be shipped: cancel fulfillment and
        -- flag it. Stock is untouched, so it can never go negative.
        update orders
           set payment_status = 'approved',
               fulfillment_status = 'canceled',
               needs_review = true,
               review_reason = 'El pago se aprobó después de que venció la reserva y el producto ya se vendió. '
                 || 'Contacta a la clienta y reembolsa el pago desde Wompi.'
         where id = v_order.id;
        v_outcome := 'paid_needs_review';
      end if;
    end if;

  -- 4d. Pending (PSE / Nequi still in progress) ------------------------------
  elsif p_status = 'pending' then
    if v_payment.status = 'pending' then
      -- Extend only holds that are still alive: reviving an expired hold
      -- could promise units someone else has bought since.
      update inventory_reservations
         set expires_at = greatest(
               expires_at,
               least(now() + c_pending_hold, v_order.created_at + c_pending_cap))
       where order_id = v_order.id
         and status = 'active'
         and expires_at > now();
      v_outcome := 'pending';
    elsif v_payment.status = 'expired' then
      -- We already gave up on it (order expired or attempt superseded), but
      -- it is still in progress at the bank. Nothing to hold any more; if it
      -- is approved later, the approval branch handles it.
      v_outcome := 'pending';
    else
      v_outcome := 'ignored';  -- already final (approved/declined/voided): stale
    end if;

  -- 4e. Declined / error ----------------------------------------------------
  elsif p_status in ('declined', 'error') then
    if v_payment.status in ('pending', 'expired') then
      update payments set status = 'declined' where id = v_payment.id;
      -- Only decline the order if no other attempt is still open, e.g. the
      -- buyer already started a retry with a new reference.
      if v_order.fulfillment_status = 'awaiting_payment'
         and v_order.payment_status = 'pending'
         and not exists (select 1 from payments
                          where order_id = v_order.id and status = 'pending') then
        -- orders_release_reservations (0003) releases the hold on this change.
        update orders set payment_status = 'declined' where id = v_order.id;
      end if;
      v_outcome := 'declined';
    else
      v_outcome := 'ignored';
    end if;

  -- 4f. Voided / refunded ---------------------------------------------------
  -- Wompi reports VOIDED for card payments annulled after approval; refunds
  -- made later appear the same way to us. Choice made here:
  --   * The payment becomes voided/refunded and the order's fulfillment
  --     becomes 'refunded' (unless another approved attempt still pays it).
  --   * Committed stock goes back on the shelf only if the order had not
  --     shipped yet (paid/preparing). If it already shipped or was delivered,
  --     the goods are with the buyer: stock is left alone and the order is
  --     flagged so the seller adjusts stock by hand if they come back.
  else
    if v_payment.status = 'approved' then
      update payments set status = p_status::payment_status where id = v_payment.id;

      if exists (select 1 from payments where order_id = v_order.id and status = 'approved') then
        -- A double payment was refunded; the order is still paid by the other.
        update orders
           set review_reason = coalesce(review_reason, '') || ' Se reembolsó el pago ' || p_reference || '.'
         where id = v_order.id;
      else
        if v_order.fulfillment_status in ('paid', 'preparing')
           and exists (select 1 from inventory_reservations
                        where order_id = v_order.id and status = 'committed') then
          perform 1 from variants v
            where v.id in (select r.variant_id from inventory_reservations r where r.order_id = v_order.id)
            order by v.id
            for update;
          perform set_config('app.stock_reason', 'payment_' || p_status, true);
          perform set_config('app.stock_order_id', v_order.id::text, true);
          update variants v
             set stock_on_hand = v.stock_on_hand + r.quantity
            from inventory_reservations r
           where r.order_id = v_order.id and r.variant_id = v.id and r.status = 'committed';
          update inventory_reservations
             set status = 'released', resolved_at = now()
           where order_id = v_order.id and status = 'committed';
          perform set_config('app.stock_reason', '', true);
          perform set_config('app.stock_order_id', '', true);
        elsif v_order.fulfillment_status in ('shipped', 'delivered') then
          update orders
             set needs_review = true,
                 review_reason = 'El pago se reembolsó después de enviar el pedido. '
                   || 'Si la clienta devuelve los productos, súmalos de nuevo al inventario.'
           where id = v_order.id;
        end if;

        update orders
           set payment_status = p_status::payment_status,
               fulfillment_status = 'refunded'
         where id = v_order.id;
      end if;
      v_outcome := 'refunded';

    elsif v_payment.status in ('pending', 'expired') then
      -- Voided before it was ever approved: same as a decline.
      update payments set status = 'declined' where id = v_payment.id;
      if v_order.fulfillment_status = 'awaiting_payment'
         and v_order.payment_status = 'pending'
         and not exists (select 1 from payments
                          where order_id = v_order.id and status = 'pending') then
        update orders set payment_status = 'declined' where id = v_order.id;
      end if;
      v_outcome := 'declined';
    else
      v_outcome := 'ignored';
    end if;
  end if;

  update payment_events
     set outcome = v_outcome, processed_at = now()
   where id = v_event_id;

  return v_outcome;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. start_payment_attempt
-- ---------------------------------------------------------------------------
--
-- Creates a new payment row with a new unique reference for an order that is
-- still waiting for payment, so the buyer can try again after a decline (a
-- provider won't accept a reused reference). Also used when the pending
-- payment row was created for a different provider than the active one.
-- Raises: order_not_payable, payment_in_progress, too_many_attempts,
--         payment_window_closed, insufficient_stock:<variant id>
create function start_payment_attempt(
  p_order_id uuid,
  p_provider text,
  p_reference text,
  p_reservation_minutes integer default 30
) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order orders%rowtype;
  v_line record;
begin
  if p_reservation_minutes not between 5 and 120 then
    raise exception 'invalid reservation window';
  end if;

  select * into v_order from orders where id = p_order_id for update;
  if not found
     or v_order.fulfillment_status <> 'awaiting_payment'
     or v_order.payment_status not in ('pending', 'declined') then
    raise exception 'order_not_payable';
  end if;

  perform 1 from payments where order_id = p_order_id order by id for update;

  -- A PSE/Nequi payment the provider reported as pending may still complete;
  -- a second attempt now could charge the buyer twice.
  if exists (select 1 from payments
              where order_id = p_order_id and status = 'pending'
                and provider_transaction_id is not null) then
    raise exception 'payment_in_progress';
  end if;

  -- Each attempt can extend the hold, so cap them.
  if (select count(*) from payments where order_id = p_order_id) >= 5 then
    raise exception 'too_many_attempts';
  end if;

  -- Retrying is only possible inside the original payment window (the
  -- latest hold expiry, even if the hold was released by a decline).
  if coalesce((select max(expires_at) from inventory_reservations
                where order_id = p_order_id), '-infinity') <= now() then
    raise exception 'payment_window_closed';
  end if;

  -- Re-hold the stock. Holds released by a decline must be re-checked
  -- against current availability, under the same variant locks create_order
  -- uses.
  perform 1 from variants v
    where v.id in (select r.variant_id from inventory_reservations r where r.order_id = p_order_id)
    order by v.id
    for update;

  for v_line in
    select r.variant_id, r.quantity from inventory_reservations r
     where r.order_id = p_order_id and not (r.status = 'active' and r.expires_at > now())
  loop
    if v_line.quantity > variant_available(v_line.variant_id, p_order_id) then
      raise exception 'insufficient_stock:%', v_line.variant_id;
    end if;
  end loop;

  update inventory_reservations
     set status = 'active',
         resolved_at = null,
         expires_at = greatest(
           case when status = 'active' then expires_at else now() end,
           now() + make_interval(mins => p_reservation_minutes))
   where order_id = p_order_id;

  -- Earlier attempts that never reached the provider are superseded.
  update payments set status = 'expired'
   where order_id = p_order_id and status = 'pending';

  update orders set payment_status = 'pending' where id = p_order_id;

  insert into payments (order_id, provider, provider_reference, status, amount_cop_minor)
  values (p_order_id, p_provider, p_reference, 'pending', v_order.total_cop_minor);

  return 'created';
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. cancel_unpaid_order (admin)
-- ---------------------------------------------------------------------------
--
-- Callable from the admin's browser session; checks is_admin() itself because
-- it is SECURITY DEFINER (guard_order_update would otherwise refuse the
-- awaiting_payment -> canceled transition for browser roles). Only orders
-- with no approved payment can be canceled. The release trigger frees the
-- stock hold. If the buyer still completes a payment afterwards,
-- apply_payment_event pays the order if stock allows and flags it for review.
create function cancel_unpaid_order(p_order_id uuid) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order orders%rowtype;
begin
  -- current_user is the function owner here (SECURITY DEFINER), so the
  -- caller is identified from the request JWT: the admin, or server code
  -- using the service role key.
  if not ((select is_admin()) or coalesce(auth.jwt() ->> 'role', '') = 'service_role') then
    raise exception 'not authorized';
  end if;

  select * into v_order from orders where id = p_order_id for update;
  if not found then
    raise exception 'order not found';
  end if;
  if v_order.fulfillment_status <> 'awaiting_payment' or v_order.payment_status = 'approved' then
    raise exception 'order_not_cancelable';
  end if;

  update payments set status = 'expired'
   where order_id = p_order_id and status = 'pending';

  update orders
     set fulfillment_status = 'canceled',
         payment_status = case when payment_status = 'pending' then 'expired'::payment_status
                               else payment_status end,
         cancel_reason = 'admin'
   where id = p_order_id;

  -- Holds are released by orders_release_reservations; call it explicitly as
  -- well so this function does not depend on trigger details.
  perform release_order_reservations(p_order_id);

  return 'canceled';
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. release_expired_reservations (replaces 0003's version)
-- ---------------------------------------------------------------------------
--
-- Same contract (returns how many orders it closed). Two cases:
--   a. Pending orders whose stock hold ran out: payment expired, order
--      canceled (the trigger releases the holds). Holds for PENDING PSE/Nequi
--      payments were extended by apply_payment_event, so they aren't cut off
--      mid-payment.
--   b. Declined orders (hold already released) whose payment window has
--      passed without a successful retry: order canceled.
-- A late approval for either is still handled by apply_payment_event.
create or replace function release_expired_reservations() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_count integer;
  v_declined integer;
begin
  with expired as (
    select distinct r.order_id
      from inventory_reservations r
      join orders o on o.id = r.order_id
     where r.status = 'active'
       and r.expires_at <= now()
       and o.payment_status = 'pending'
       and o.fulfillment_status = 'awaiting_payment'
       -- some other line of the order may have been extended; only expire
       -- once no active hold is still running
       and not exists (select 1 from inventory_reservations r2
                        where r2.order_id = r.order_id and r2.status = 'active'
                          and r2.expires_at > now())
  ), updated as (
    update orders o
       set payment_status = 'expired', fulfillment_status = 'canceled',
           cancel_reason = 'expired'
      from expired e
     where o.id = e.order_id
    returning o.id
  )
  select count(*) into v_count from updated;

  with closed as (
    update orders o
       set fulfillment_status = 'canceled', cancel_reason = 'expired'
     where o.fulfillment_status = 'awaiting_payment'
       and o.payment_status = 'declined'
       and coalesce((select max(r.expires_at) from inventory_reservations r
                      where r.order_id = o.id), '-infinity') <= now()
    returning o.id
  )
  select count(*) into v_declined from closed;

  update payments p
     set status = 'expired'
    from orders o
   where o.id = p.order_id
     and o.payment_status = 'expired'
     and p.status = 'pending';

  return v_count + v_declined;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Grants
-- ---------------------------------------------------------------------------
-- Supabase grants EXECUTE on new public functions to anon/authenticated by
-- default; payment processing is for trusted server code (service role) only.
revoke execute on function apply_payment_event(text, text, text, text, text, integer, jsonb) from public, anon, authenticated;
revoke execute on function start_payment_attempt(uuid, text, text, integer) from public, anon, authenticated;
revoke execute on function cancel_unpaid_order(uuid) from public, anon;
grant execute on function apply_payment_event(text, text, text, text, text, integer, jsonb) to service_role;
grant execute on function start_payment_attempt(uuid, text, text, integer) to service_role;
-- authenticated: the function itself refuses anyone but the admin.
grant execute on function cancel_unpaid_order(uuid) to authenticated, service_role;
