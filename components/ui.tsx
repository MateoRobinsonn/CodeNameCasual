import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * Storefront design system. Every buyer-facing page builds from these so the
 * grid, spacing and controls stay identical from page to page.
 *
 *   Grid       one container: max-w-7xl, gutters 16 / 24 / 32px.
 *   Rhythm     page top/bottom 32px (phone) / 48px; sections 48px / 64px;
 *              heading-to-content 24px; stacked blocks 16 / 24px.
 *   Shape      containers (images, cards, panels) radius 8px;
 *              controls (buttons, chips, inputs) fully rounded.
 *   Type       Bodoni Moda for page and section headings only;
 *              Jost for everything else.
 */

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8", className)}>{children}</div>;
}

/** <main> with the shared page padding. */
export function PageMain({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <main className="flex-1">
      <Container className={cn("py-8 sm:py-12", className)}>{children}</Container>
    </main>
  );
}

export const pageTitle = "font-display text-3xl font-medium leading-tight text-foreground sm:text-4xl";
export const sectionTitle = "font-display text-2xl font-medium leading-snug text-foreground sm:text-[1.75rem]";
export const blockTitle = "text-lg font-medium text-foreground";

const buttonBase =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40";
export const primaryButton = cn(buttonBase, "bg-primary text-primary-foreground hover:bg-primary/90");
export const secondaryButton = cn(
  buttonBase,
  "border border-foreground/25 bg-card text-foreground hover:border-foreground/50",
);
export const textLink = "text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground";

export const card = "rounded-lg border border-border bg-card";
export const inputClass =
  "h-12 w-full rounded-lg border border-border bg-card px-4 text-base text-card-foreground placeholder:text-muted-foreground focus:border-foreground/50 focus:outline-2 focus:outline-offset-0 focus:outline-ring/30";

export const chipBase =
  "inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm transition-colors";
export const chipIdle = "border-border bg-card text-foreground hover:border-foreground/40";
export const chipActive = "border-foreground bg-foreground text-background";

/** Page heading row: title (+ optional description) and optional actions. */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        <h1 className={pageTitle}>{title}</h1>
        {description && <p className="mt-2 max-w-prose text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

/** Section heading row with an optional "Ver todo" style link on the right. */
export function SectionHeader({ id, title, action }: { id?: string; title: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <h2 id={id} className={sectionTitle}>
        {title}
      </h2>
      {action}
    </div>
  );
}

/** Intentional empty state: a short message and one next step. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-border bg-secondary px-6 py-12 text-center">
      <p className="font-display text-xl font-medium text-foreground">{title}</p>
      {children && <div className="mt-2 max-w-md text-muted-foreground">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
