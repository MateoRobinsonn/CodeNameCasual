import Link from "next/link";
import { WhatsAppButton } from "@/components/whatsapp-button";

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-plum text-plum-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:grid-cols-[1.4fr_1fr_auto] sm:px-6">
        <div className="max-w-xs space-y-3">
          <p className="font-display text-3xl leading-none">
            Íntimo <span className="italic opacity-70">y</span> Casual
          </p>
          <p className="text-sm leading-relaxed opacity-75">
            Lencería y ropa interior con envío discreto a Colombia. Empaque sin
            marcas visibles.
          </p>
        </div>
        <nav aria-label="Políticas" className="flex flex-col gap-3 text-sm">
          <Link href="/politicas/privacidad" className="opacity-80 hover:opacity-100">
            Privacidad
          </Link>
          <Link href="/politicas/terminos" className="opacity-80 hover:opacity-100">
            Términos
          </Link>
          <Link href="/politicas/envios" className="opacity-80 hover:opacity-100">
            Envíos y devoluciones
          </Link>
        </nav>
        <div className="flex flex-col items-start gap-3 text-sm">
          <WhatsAppButton
            message="Hola, tengo una pregunta sobre un producto."
            className="inline-flex h-12 items-center rounded-full bg-plum-foreground px-6 font-semibold text-plum hover:opacity-90"
          />
        </div>
      </div>
    </footer>
  );
}
