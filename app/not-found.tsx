import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PageMain, pageTitle, primaryButton } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <PageMain className="flex flex-col items-start gap-4 py-16 sm:py-24">
        <h1 className={pageTitle}>No encontramos esta página</h1>
        <p className="max-w-prose text-muted-foreground">
          Puede que el producto ya no esté disponible o que el enlace esté
          incompleto.
        </p>
        <Link
          href="/productos"
          className={`${primaryButton} mt-2`}
        >
          Ver catálogo
        </Link>
      </PageMain>
      <SiteFooter />
    </>
  );
}
