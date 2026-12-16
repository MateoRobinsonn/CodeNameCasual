import Link from "next/link";
import { WhatsAppButton } from "@/components/whatsapp-button";

const FOOTER_LINKS = [
  { href: "/preguntas-frecuentes", label: "Preguntas frecuentes" },
  { href: "/politicas/envios", label: "Envíos y devoluciones" },
  { href: "/politicas/pagos", label: "Pagos" },
  { href: "/politicas/privacidad", label: "Privacidad" },
  { href: "/politicas/terminos", label: "Términos" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-gradient-to-t from-accent/50 to-background">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 text-sm text-muted-foreground sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <p className="font-display text-base text-foreground">Íntimo y Casual</p>
          <p>Envíos discretos a todo Colombia.</p>
          <p>Pago seguro con Wompi.</p>
        </div>
        <nav aria-label="Ayuda y políticas">
          <ul className="grid grid-cols-2 gap-x-6 sm:grid-cols-1">
            {FOOTER_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-11 items-center hover:text-foreground"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-col gap-2 sm:items-end">
          <WhatsAppButton message="Hola, tengo una pregunta sobre la tienda Íntimo y Casual." />
        </div>
      </div>
    </footer>
  );
}
