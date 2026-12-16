import Link from "next/link";
import { Container } from "@/components/ui";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { CATEGORY_ORDER, categoryHref } from "@/lib/categories";

const HELP_LINKS = [
  { href: "/preguntas-frecuentes", label: "Preguntas frecuentes" },
  { href: "/politicas/envios", label: "Envíos y devoluciones" },
  { href: "/politicas/pagos", label: "Pagos" },
  { href: "/politicas/privacidad", label: "Privacidad" },
  { href: "/politicas/terminos", label: "Términos" },
];

const linkClass = "inline-flex min-h-11 items-center text-foreground/80 hover:text-foreground hover:underline underline-offset-4 lg:min-h-9";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-secondary text-sm">
      <Container className="grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-10 lg:py-12">
        <div className="flex flex-col items-start gap-3 lg:col-span-5">
          <Link href="/" className="font-display text-xl font-medium text-foreground">
            Íntimo y Casual
          </Link>
          <p className="max-w-xs text-muted-foreground">
            Lencería y ropa interior con envíos discretos a toda Colombia.
          </p>
          <WhatsAppButton message="Hola, tengo una pregunta sobre la tienda Íntimo y Casual." />
        </div>

        <nav aria-label="Tienda" className="lg:col-span-3 lg:col-start-7">
          <h2 className="font-medium text-foreground">Tienda</h2>
          <ul className="mt-2 grid grid-cols-2 gap-x-6 sm:grid-cols-1">
            {CATEGORY_ORDER.map((category) => (
              <li key={category}>
                <Link href={categoryHref(category)} className={linkClass}>
                  {category}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Ayuda y políticas" className="lg:col-span-3">
          <h2 className="font-medium text-foreground">Ayuda</h2>
          <ul className="mt-2 grid grid-cols-2 gap-x-6 sm:grid-cols-1">
            {HELP_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={linkClass}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
      <div className="border-t border-border">
        <Container className="flex flex-col gap-1 py-5 text-muted-foreground sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} Íntimo y Casual</p>
          <p>Pago seguro con Wompi. Envíos con Inter Rapidísimo.</p>
        </Container>
      </div>
    </footer>
  );
}
