"use client";

import Link from "next/link";
import { useEffect } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PageMain, pageTitle, primaryButton, secondaryButton } from "@/components/ui";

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
      <PageMain className="flex flex-col items-start gap-4 py-16 sm:py-24">
        <h1 className={pageTitle}>Esta página no cargó</h1>
        <p className="max-w-prose text-muted-foreground">
          Tuvimos un problema mostrando esta página. Intenta de nuevo, o sigue
          viendo el catálogo mientras lo resolvemos.
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className={primaryButton}
          >
            Intentar de nuevo
          </button>
          <Link
            href="/productos"
            className={secondaryButton}
          >
            Ver catálogo
          </Link>
        </div>
      </PageMain>
      <SiteFooter />
    </>
  );
}
