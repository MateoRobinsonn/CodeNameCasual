import type { ReactNode } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

/**
 * Layout for the policy pages and the FAQ: readable column, a visible draft
 * notice at the top, and a "last updated" line. Policy text here is a draft
 * for the seller to review with a Colombian advisor before launch; it must
 * not be treated as legal advice (AGENTS.md: "Do not invent legal or tax
 * rules in code").
 */
export function PolicyPage({
  title,
  intro,
  updated,
  draft = true,
  children,
}: {
  title: string;
  intro?: ReactNode;
  /** Shown as "Última actualización". */
  updated: string;
  /** Show the "borrador" notice (policy pages: always until reviewed). */
  draft?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {draft && <DraftNotice />}
        <h1 className="font-display text-4xl text-foreground sm:text-5xl">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Última actualización: {updated}</p>
        {intro && <div className="mt-6 text-base leading-relaxed text-foreground/85">{intro}</div>}
        <div className="mt-8 flex flex-col gap-8">{children}</div>
        <nav
          aria-label="Otras políticas"
          className="mt-12 flex flex-wrap gap-x-5 gap-y-3 border-t border-border pt-6 text-sm"
        >
          <PolicyLink href="/politicas/privacidad">Privacidad</PolicyLink>
          <PolicyLink href="/politicas/terminos">Términos</PolicyLink>
          <PolicyLink href="/politicas/envios">Envíos y devoluciones</PolicyLink>
          <PolicyLink href="/politicas/pagos">Pagos</PolicyLink>
          <PolicyLink href="/preguntas-frecuentes">Preguntas frecuentes</PolicyLink>
        </nav>
      </main>
      <SiteFooter />
    </>
  );
}

function PolicyLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}

function DraftNotice() {
  return (
    <div
      role="note"
      className="mb-8 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950"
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
    <section className="flex flex-col gap-3 text-base leading-relaxed text-foreground/85">
      <h2 className="font-display text-2xl text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export function List({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-primary">{children}</ul>;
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
    <p className="rounded-lg border-l-4 border-amber-400 bg-amber-50/70 px-4 py-2 text-sm text-amber-950">
      <span className="font-semibold">Para revisar con el asesor: </span>
      {children}
    </p>
  );
}
