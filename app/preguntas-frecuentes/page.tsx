import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { CARRIER_TRACKING_PAGE_URL } from "@/lib/shipping";
import { Pending, PolicyPage, Section } from "../politicas/_components/policy-page";

export const metadata: Metadata = {
  title: "Preguntas frecuentes · Íntimo y Casual",
  description: "Envíos, tallas, empaque discreto, pagos y cambios en Íntimo y Casual.",
};

const linkClass = "text-primary underline underline-offset-4";

/** One question; native <details> so it works without JavaScript. */
function Faq({ question, children }: { question: string; children: ReactNode }) {
  return (
    <details className="group rounded-lg border border-border bg-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 font-medium text-foreground [&::-webkit-details-marker]:hidden">
        {question}
        <span
          aria-hidden="true"
          className="text-xl leading-none text-muted-foreground transition-transform group-open:rotate-45"
        >
          +
        </span>
      </summary>
      <div className="flex flex-col gap-2 border-t border-border px-4 pb-4 pt-3 text-foreground">{children}</div>
    </details>
  );
}

export default function FaqPage() {
  return (
    <PolicyPage
      path="/preguntas-frecuentes"
      title="Preguntas frecuentes"
      updated="borrador, diciembre de 2026"
      intro={<p>Lo que más nos preguntan. Si no encuentras tu respuesta, escríbenos.</p>}
    >
      <Section title="Envíos">
        <Faq question="¿A dónde hacen envíos?">
          <p>
            A los municipios de Colombia que cubre Inter Rapidísimo. El costo depende de tu
            departamento y lo ves antes de pagar.
          </p>
        </Faq>
        <Faq question="¿Cuánto tarda mi pedido?">
          <p>
            Lo despachamos dentro de <Pending>número de días hábiles</Pending> después de confirmado
            el pago. Luego depende del tiempo de viaje de Inter Rapidísimo hasta tu municipio.
          </p>
        </Faq>
        <Faq question="¿Cómo rastreo mi paquete?">
          <p>
            Cuando lo despachamos te enviamos por correo el número de guía. Escríbelo en “Sigue tu
            envío” en la página de{" "}
            <a href={CARRIER_TRACKING_PAGE_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
              Inter Rapidísimo
            </a>
            . También puedes ver el estado con el enlace de tu pedido.
          </p>
        </Faq>
      </Section>

      <Section title="Empaque discreto">
        <Faq question="¿Se nota qué hay en el paquete?">
          <p>
            No. Enviamos en empaque sin logos ni textos que revelen el contenido, con una descripción
            neutra en la guía. Los correos que te enviamos tampoco incluyen fotos de los productos.
          </p>
        </Faq>
      </Section>

      <Section title="Tallas">
        <Faq question="¿Cómo sé cuál es mi talla?">
          <p>
            Cada producto muestra sus tallas y colores disponibles. Si dudas entre dos tallas,
            escríbenos con tus medidas (contorno de busto, bajo busto, cintura y cadera) y te
            ayudamos a elegir.
          </p>
          <p>
            Guía de tallas general: <Pending>tabla de tallas de la tienda</Pending>
          </p>
        </Faq>
      </Section>

      <Section title="Pagos">
        <Faq question="¿Cómo pago?">
          <p>
            En la página segura de Wompi, con los medios que allí aparezcan. La tienda nunca ve ni
            guarda los datos de tu tarjeta.{" "}
            <Link href="/politicas/pagos" className={linkClass}>
              Más sobre pagos
            </Link>
            .
          </p>
        </Faq>
        <Faq question="Pagué pero mi pedido aparece pendiente">
          <p>
            Algunos medios, como PSE, tardan unos minutos en confirmarse. Revisa el enlace de tu
            pedido más tarde. Si sigue pendiente, escríbenos con tu número de pedido antes de pagar de
            nuevo.
          </p>
        </Faq>
        <Faq question="¿Puedo pagar contra entrega?">
          <p>
            Por ahora no. Todos los pedidos se pagan en línea con Wompi antes del despacho.
          </p>
        </Faq>
      </Section>

      <Section title="Cambios y devoluciones">
        <Faq question="¿Puedo cambiar una prenda?">
          <p>
            Por higiene, solo aceptamos cambios de prendas sin usar, sin lavar, con etiquetas y con su
            protector higiénico, dentro del plazo indicado en la política. Las condiciones completas
            están en{" "}
            <Link href="/politicas/envios" className={linkClass}>
              Envíos, cambios y devoluciones
            </Link>
            .
          </p>
        </Faq>
        <Faq question="Mi prenda llegó con un defecto">
          <p>
            Escríbenos con fotos y tu número de pedido y lo solucionamos sin costo para ti.
          </p>
        </Faq>
      </Section>

      <Section title="¿Otra pregunta?">
        <p>Escríbenos por WhatsApp y te respondemos.</p>
        <WhatsAppButton message="Hola, tengo una pregunta sobre la tienda." />
      </Section>
    </PolicyPage>
  );
}
