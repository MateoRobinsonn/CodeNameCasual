import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6">
        <h1 className="font-display text-4xl text-foreground sm:text-5xl">
          No encontramos esta página
        </h1>
        <p className="text-muted-foreground">
          Puede que el producto ya no esté disponible o que el enlace esté
          incompleto.
        </p>
        <Link
          href="/productos"
          className="mt-2 inline-flex h-12 items-center rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Ver catálogo
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
