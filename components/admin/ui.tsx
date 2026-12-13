import type { ReactNode } from "react";
import type { StatusTone } from "@/lib/orders/status";
import { cn } from "@/lib/utils";

/*
 * Building blocks for the seller panel. The panel is used by one person,
 * mostly on her phone, so everything here favours readability over density:
 * 16px+ text, 48px touch targets, one column on phones, and every section
 * says in plain words what it is for.
 */

export const inputClass =
  "h-12 w-full rounded-xl border border-border bg-card px-4 text-base text-card-foreground placeholder:text-muted-foreground/70";

export const textareaClass =
  "w-full rounded-xl border border-border bg-card px-4 py-3 text-base text-card-foreground";

export const primaryButtonClass =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-base font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40";

export const secondaryButtonClass =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border bg-card px-6 text-base font-medium text-foreground hover:bg-secondary";

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-3xl text-foreground">{title}</h1>
        {description && (
          <p className="mt-2 max-w-prose text-base text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

export function Section({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-[1.25rem] border border-border bg-card p-5 sm:p-6",
        className,
      )}
    >
      <h2 className="text-lg font-semibold text-card-foreground">{title}</h2>
      {description && (
        <p className="mt-1 text-base text-muted-foreground">{description}</p>
      )}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-base font-medium text-foreground">{label}</span>
      {children}
      {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
    </label>
  );
}

/** Feedback after a save: `error` for problems, `ok` for confirmations. */
export function Notice({ error, ok }: { error?: string | null; ok?: string | null }) {
  if (error) {
    return (
      <p
        role="alert"
        className="rounded-xl border border-primary/40 bg-primary/10 px-4 py-3 text-base text-primary"
      >
        {error}
      </p>
    );
  }
  if (ok) {
    return (
      <p
        role="status"
        className="rounded-xl border border-emerald-600/30 bg-emerald-50 px-4 py-3 text-base text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200"
      >
        {ok}
      </p>
    );
  }
  return null;
}

export type BadgeTone = StatusTone;

const BADGE_TONES: Record<BadgeTone, string> = {
  // Needs the seller to do something.
  action: "bg-primary text-primary-foreground",
  // Nothing to do yet; the store is waiting on someone else.
  waiting:
    "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  // Finished or live.
  done: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200",
  // Not active: canceled, archived, draft.
  off: "bg-muted text-muted-foreground",
};

export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-3 py-1 text-sm font-medium",
        BADGE_TONES[tone],
      )}
    >
      {children}
    </span>
  );
}
