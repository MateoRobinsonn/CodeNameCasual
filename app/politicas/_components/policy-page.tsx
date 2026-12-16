import type { ReactNode } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PageMain, pageTitle, sectionTitle } from "@/components/ui";
import { cn } from "@/lib/utils";

/**
 * Layout for the policy pages and the FAQ: readable column, a visible draft
 * notice at the top, and a "last updated" line. Policy text here is a draft
 * for the seller to review with a Colombian advisor before launch; it must
 * not be treated as legal advice (AGENTS.md: "Do not invent legal or tax
 * rules in code").
 */
const POLICY_LINKS = [
  { href: "/preguntas-frecuentes", label: "Preguntas frecuentes" },
  { href: "/politicas/envios", label: "Envíos y devoluciones" },
  { href: "/politicas/pagos", label: "Pagos" },
  { href: "/politicas/privacidad", label: "Privacidad" },
  { href: "/politicas/terminos", label: "Términos" },
];

export function PolicyPage({
  title,
  intro,
  updated,
  draft = true,
  path,
  children,
}: {
  title: string;
  intro?: ReactNode;
  /** Shown as "Última actualización". */
  updated: string;
  /** Show the "borrador" notice (policy pages: always until reviewed). */
  draft?: boolean;
  /** This page's own path, to mark it in the side navigation. */
  path?: string;
  children: ReactNode;
}) {
  return (
    <>
      <SiteHeader />
      <PageMain>
        <div className="grid gap-10 lg:grid-cols-12">
          <article className="min-w-0 lg:col-span-8 lg:col-start-5">
            {draft && <DraftNotice />}
            <h1 className={pageTitle}>{title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">Última actualización: {updated}</p>
            {intro && <div className="mt-6 max-w-prose text-lg leading-relaxed text-foreground">{intro}</div>}
            <div className="mt-10 flex max-w-prose flex-col gap-10">{children}</div>
          </article>

          <nav
            aria-label="Otras políticas"
            className="border-t border-border pt-6 lg:row-start-1 lg:col-span-3 lg:col-start-1 lg:border-t-0 lg:pt-0"
          >
            <h2 className="text-sm font-medium text-foreground">Ayuda</h2>
            <ul className="mt-2 flex flex-col lg:sticky lg:top-24">
              {POLICY_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={path === link.href ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center border-l-2 pl-4 text-sm transition-colors",
                      path === link.href
                        ? "border-primary font-medium text-foreground"
                        : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground",
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </PageMain>
      <SiteFooter />
    </>
  );
}

function DraftNotice() {
  return (
    <div
      role="note"
      className="mb-8 max-w-prose rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950"
    >
      <p className="font-semibold">Borrador para revisión</p>
      <p className="mt-1">
        Este texto es un borrador y debe revisarse con un asesor jurídico en Colombia antes del
        lanzamiento de la tienda. Los datos marcados como{" "}
        <mark className="rounded bg-amber-100 px-1 font-semibold text-amber-950">[POR COMPLETAR]</mark>{" "}
        aún no están definidos.
      </p>
    </div>
  );
}

/** A section with an h2 heading and prose body. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 text-base leading-relaxed text-foreground">
      <h2 className={sectionTitle}>{title}</h2>
      {children}
    </section>
  );
}

export function List({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-muted-foreground">{children}</ul>;
}

/**
 * Merchant-specific information that isn't decided yet. Rendered as a clearly
 * visible "[POR COMPLETAR: …]" so it can't go live unnoticed.
 */
export function Pending({ children }: { children: ReactNode }) {
  return (
    <mark className="rounded bg-amber-100 px-1 font-semibold text-amber-950">
      [POR COMPLETAR: {children}]
    </mark>
  );
}

/** A point the Colombian advisor must confirm before launch. */
export function AdvisorNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md border-l-4 border-amber-400 bg-amber-50/70 px-4 py-2 text-sm text-amber-950">
      <span className="font-semibold">Para revisar con el asesor: </span>
      {children}
    </p>
  );
}
