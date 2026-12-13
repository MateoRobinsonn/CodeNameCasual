"use client";

import Link from "next/link";
import { useEffect } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

// Catches a crash in any single page so the rest of the store keeps working:
// the buyer sees this message with the normal header and footer instead of a
// blank screen.
export default function PageError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    // Production errors only carry a digest; match it in the server logs.
    console.error(error);
  }, [error]);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6">
        <h1 className="font-display text-4xl text-foreground sm:text-5xl">
          Esta página no cargó
        </h1>
        <p className="text-muted-foreground">
          Tuvimos un problema mostrando esta página. Intenta de nuevo, o sigue
          viendo el catálogo mientras lo resolvemos.
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex h-12 items-center rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Intentar de nuevo
          </button>
          <Link
            href="/productos"
            className="inline-flex h-12 items-center rounded-full border border-foreground/20 px-7 text-sm font-semibold text-foreground hover:bg-secondary"
          >
            Ver catálogo
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
