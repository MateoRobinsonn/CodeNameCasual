-- 0006: notifications.updated_at, for recovering stuck email claims.
--
-- lib/notifications claims a row (pending/failed -> 'sending') before it
-- calls the email provider, so two requests can't send the same email. If the
-- server crashes or times out mid-send, the row stays 'sending' forever and is
-- never retried. created_at can't tell us how old the claim is (a row may sit
-- 'pending' for days before it's claimed), so we record when the row last
-- changed. A 'sending' row whose updated_at is older than a few minutes is
-- treated as abandoned and may be claimed again (see STALE_CLAIM_MINUTES in
-- lib/notifications/claim.ts).
--
-- Existing rows get now() as their starting value, which is safe: a row that
-- is already stuck becomes retryable once the stale window has passed.

alter table notifications
  add column updated_at timestamptz not null default now();

-- Reuses set_updated_at() from 0001, like products/variants/orders/shipments.
create trigger notifications_set_updated_at before update on notifications
  for each row execute function set_updated_at();
