import type { Metadata } from "next";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { CARRIER_TRACKING_PAGE_URL } from "@/lib/shipping";
import { AdvisorNote, List, Pending, PolicyPage, Section } from "../_components/policy-page";

export const metadata: Metadata = {
  title: "Envíos, cambios y devoluciones · Íntimo y Casual",
  description: "Envíos discretos con Inter Rapidísimo a Colombia, cambios y devoluciones.",
};

export default function ShippingPolicyPage() {
  return (
    <PolicyPage
      path="/politicas/envios"
      title="Envíos, cambios y devoluciones"
      updated="borrador, diciembre de 2026"
      intro={
        <p>
          Preparamos cada pedido a mano y lo enviamos con Inter Rapidísimo en un empaque discreto.
          Aquí te contamos cuánto cuesta, cuánto tarda y qué hacer si necesitas un cambio.
        </p>
      }
    >
      <Section title="Cobertura y costo del envío">
        <List>
          <li>
            Enviamos con Inter Rapidísimo a los municipios de Colombia que cubre la transportadora.
          </li>
          <li>
            El costo del envío depende de tu departamento y lo ves en el resumen antes de pagar, junto
            con el total. No cobramos nada adicional después del pago.
          </li>
          <li>
            Ciudad de origen de los envíos: <Pending>ciudad desde donde despacha la vendedora</Pending>
          </li>
        </List>
      </Section>

      <Section title="Tiempos">
        <List>
          <li>
            Preparamos y entregamos tu paquete a la transportadora dentro de{" "}
            <Pending>número de días hábiles</Pending> después de confirmado el pago.
          </li>
          <li>
            El tiempo de viaje depende de Inter Rapidísimo y de tu destino. Las ciudades principales
            suelen recibir antes que los municipios más alejados.
          </li>
        </List>
      </Section>

      <Section title="Número de guía y rastreo">
        <p>
          Cuando despachamos tu pedido te enviamos por correo el número de guía de Inter Rapidísimo y
          el enlace a tu pedido. Puedes rastrear el paquete escribiendo ese número en la sección
          “Sigue tu envío” de la página de{" "}
          <a
            href={CARRIER_TRACKING_PAGE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-4"
          >
            Inter Rapidísimo
          </a>
          .
        </p>
      </Section>

      <Section title="Empaque discreto">
        <p>
          El paquete va en una caja o bolsa sin logos ni textos que revelen su contenido. En la guía
          aparece como remitente <Pending>nombre que aparecerá como remitente</Pending> y una
          descripción neutra del contenido.
        </p>
      </Section>

      <Section title="Si no estás en casa o la dirección tiene un error">
        <p>
          Revisa bien tu dirección e indicaciones antes de pagar. Si la transportadora no logra
          entregar, se comunicará al celular que nos diste. Si el paquete vuelve a nosotros, te
          escribiremos para acordar un nuevo envío; el costo de reenvío{" "}
          <Pending>quién lo asume</Pending>.
        </p>
      </Section>

      <Section title="Cambios y devoluciones de prendas íntimas">
        <p>
          Por higiene y por respeto a todas nuestras clientas, las prendas íntimas solo pueden
          cambiarse o devolverse si cumplen estas condiciones (propuesta pendiente de confirmar por la
          vendedora):
        </p>
        <List>
          <li>
            Nos escribes dentro de los <Pending>número de días</Pending> días siguientes a recibir el
            pedido.
          </li>
          <li>
            La prenda está sin usar, sin lavar, con sus etiquetas y, si aplica, con el protector
            higiénico original.
          </li>
          <li>
            Panties, tangas y prendas sin protector higiénico:{" "}
            <Pending>si se aceptan o no cambios por talla</Pending>.
          </li>
          <li>
            Cambio por otra talla o color, sujeto a disponibilidad, o devolución del dinero:{" "}
            <Pending>qué opciones ofrece la tienda</Pending>.
          </li>
          <li>
            Costo del envío de vuelta: <Pending>quién lo asume en cada caso</Pending>.
          </li>
        </List>
        <p>
          Si la prenda llegó defectuosa, dañada o no corresponde a lo que pediste, escríbenos con
          fotos y tu número de pedido: lo solucionamos sin costo para ti.
        </p>
        <AdvisorNote>
          esta política de higiene es una propuesta. Confirmar cómo aplican a la ropa interior el
          derecho de retracto en ventas a distancia, la reversión del pago y la garantía legal del
          Estatuto del Consumidor (Ley 1480 de 2011), y ajustar plazos y excepciones.
        </AdvisorNote>
      </Section>

      <Section title="Retracto y garantía">
        <p>
          Tus derechos como consumidora, incluidos el derecho de retracto y la garantía legal que
          establece el Estatuto del Consumidor (Ley 1480 de 2011), se respetan en los términos que fija
          la ley. Si quieres ejercerlos, escríbenos con tu número de pedido.
        </p>
      </Section>

      <Section title="Cómo pedir un cambio o devolución">
        <p>
          Escríbenos por WhatsApp o al correo <Pending>correo del negocio</Pending> con tu número de
          pedido, la prenda y el motivo. Te indicamos cómo enviarla y, una vez la recibamos y
          revisemos, hacemos el cambio o el reembolso por el mismo medio de pago.
        </p>
        <WhatsAppButton message="Hola, quiero pedir un cambio o devolución de mi pedido." />
      </Section>
    </PolicyPage>
  );
}
