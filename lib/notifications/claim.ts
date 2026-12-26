// Pure rules for claiming a notification row before sending it (no I/O, so
// the unit tests can check them directly).

/**
 * A row stays 'sending' only while one request talks to the provider (the
 * Resend call times out after 10 s). If it is still 'sending' after this
 * long, that request crashed or was killed mid-send, and another request may
 * claim it again. Long enough that a slow send is never taken over.
 */
export const STALE_CLAIM_MINUTES = 10;

export type ClaimableRow = {
  id: string;
  status: "pending" | "sending" | "sent" | "failed";
  attempts: number;
  updated_at: string;
};

export type ClaimDecision =
  | { action: "already_sent" }
  | { action: "in_progress" }
  | { action: "claim"; idempotencyKey: string }
  | { action: "reclaim_stale"; idempotencyKey: string; staleBefore: string };

export function staleClaimCutoff(now: Date = new Date()) {
  return new Date(now.getTime() - STALE_CLAIM_MINUTES * 60_000).toISOString();
}

/**
 * What to do with the row as it was just read. The caller still has to win
 * the conditional UPDATE (status, attempts and, for stale rows, updated_at
 * unchanged) before sending.
 *
 * The provider idempotency key is per attempt. A stale reclaim reuses the key
 * of the attempt that crashed: if that email actually went out, the provider
 * answers with the original message instead of sending a duplicate. A row
 * that failed with a known error gets a fresh key for its new attempt.
 */
export function decideClaim(row: ClaimableRow, now: Date = new Date()): ClaimDecision {
  if (row.status === "sent") return { action: "already_sent" };
  if (row.status === "sending") {
    const cutoff = staleClaimCutoff(now);
    if (new Date(row.updated_at).getTime() >= new Date(cutoff).getTime()) {
      return { action: "in_progress" };
    }
    return {
      action: "reclaim_stale",
      idempotencyKey: notificationIdempotencyKey(row.id, row.attempts),
      staleBefore: cutoff,
    };
  }
  return { action: "claim", idempotencyKey: notificationIdempotencyKey(row.id, row.attempts + 1) };
}

export function notificationIdempotencyKey(notificationId: string, attempt: number) {
  return `iyc-notification-${notificationId}-${attempt}`;
}
