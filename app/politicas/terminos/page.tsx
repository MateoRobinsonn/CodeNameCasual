import type { Metadata } from "next";
import Link from "next/link";
import { AdvisorNote, List, Pending, PolicyPage, Section } from "../_components/policy-page";

export const metadata: Metadata = {
  title: "Términos y condiciones · Íntimo y Casual",
  description: "Condiciones de compra en la tienda en línea Íntimo y Casual.",
};

const linkClass = "text-primary underline underline-offset-4";

export default function TermsPage() {
  return (
    <PolicyPage
      path="/politicas/terminos"
      title="Términos y condiciones"
      updated="borrador, diciembre de 2026"
      intro={
        <p>
          Estos términos explican cómo funcionan las compras en la tienda en línea Íntimo y Casual.
          Al confirmar un pedido aceptas estas condiciones, junto con la{" "}
          <Link href="/politicas/privacidad" className={linkClass}>
            política de privacidad
          </Link>
          , la{" "}
          <Link href="/politicas/envios" className={linkClass}>
            política de envíos, cambios y devoluciones
          </Link>{" "}
          y la{" "}
          <Link href="/politicas/pagos" className={linkClass}>
            información de pagos
          </Link>
          .
        </p>
      }
    >
      <Section title="Quién vende">
        <List>
          <li>
            Vendedora: <Pending>nombre legal de la vendedora o razón social</Pending>
          </li>
          <li>
            Documento: <Pending>NIT o cédula de ciudadanía</Pending>
          </li>
          <li>
            Dirección: <Pending>dirección de contacto del negocio</Pending>
          </li>
          <li>
            Correo de atención: <Pending>correo del negocio</Pending>
          </li>
        </List>
      </Section>

      <Section title="Productos y precios">
        <List>
          <li>
            Mostramos para cada producto sus fotos, descripción, tallas, colores disponibles y
            precio en pesos colombianos (COP). Los colores pueden verse un poco distintos según la
            pantalla.
          </li>
          <li>
            El precio y la disponibilidad se confirman al crear el pedido. Si un precio cambió o una
            talla se agotó mientras comprabas, te lo mostramos antes de pagar.
          </li>
          <li>
            Precios con impuestos: <Pending>confirmar con el asesor contable cómo se informan los impuestos</Pending>
          </li>
        </List>
      </Section>

      <Section title="Cómo se hace un pedido">
        <List>
          <li>
            Eliges productos, revisas el carrito y completas tus datos de entrega. Antes de pagar ves
            el subtotal, el costo de envío y el total.
          </li>
          <li>
            Al confirmar, creamos el pedido y reservamos los productos durante 30 minutos mientras
            completas el pago en Wompi. Si el pago no se completa en ese tiempo, la reserva se libera.
          </li>
          <li>
            El pedido queda confirmado solo cuando Wompi nos informa que el pago fue aprobado. Ver la
            página de “pago exitoso” no basta; te confirmamos por correo.
          </li>
          <li>
            Puedes consultar el estado de tu pedido con el enlace privado que te enviamos por correo.
          </li>
        </List>
      </Section>

      <Section title="Pagos">
        <p>
          Los pagos se procesan en la página segura de Wompi. La tienda no recibe ni guarda datos de
          tarjetas. Más detalles en{" "}
          <Link href="/politicas/pagos" className={linkClass}>
            Pagos
          </Link>
          .
        </p>
      </Section>

      <Section title="Envíos">
        <p>
          Enviamos con Inter Rapidísimo a los destinos que cubre la transportadora, en empaque
          discreto. Los tiempos y costos se explican en{" "}
          <Link href="/politicas/envios" className={linkClass}>
            Envíos, cambios y devoluciones
          </Link>
          .
        </p>
      </Section>

      <Section title="Cambios, devoluciones, retracto y garantía">
        <p>
          Por tratarse de prendas íntimas, aplicamos reglas de higiene especiales para cambios y
          devoluciones. Las condiciones están en{" "}
          <Link href="/politicas/envios" className={linkClass}>
            Envíos, cambios y devoluciones
          </Link>
          .
        </p>
        <p>
          Nada en estos términos limita los derechos que te reconoce la ley colombiana como
          consumidora, incluido el Estatuto del Consumidor (Ley 1480 de 2011).
        </p>
        <AdvisorNote>
          confirmar cómo aplican a esta tienda el derecho de retracto en ventas a distancia, la
          reversión del pago y la garantía legal, y ajustar este texto.
        </AdvisorNote>
      </Section>

      <Section title="Facturación">
        <p>
          <Pending>cómo y cuándo se entrega la factura o documento equivalente, según defina el asesor contable</Pending>
        </p>
      </Section>

      <Section title="Uso del sitio">
        <List>
          <li>
            Las fotos, textos y la marca Íntimo y Casual pertenecen a la tienda o a sus proveedores y
            no pueden usarse sin autorización.
          </li>
          <li>
            Podemos cancelar un pedido si detectamos un error evidente de precio, un intento de fraude
            o si no podemos entregarlo; en ese caso te avisamos y, si ya pagaste, gestionamos el
            reembolso por el mismo medio de pago.
          </li>
        </List>
        <AdvisorNote>confirmar la redacción de la cancelación por error de precio o fraude.</AdvisorNote>
      </Section>

      <Section title="Atención y reclamos">
        <p>
          Escríbenos por WhatsApp con el botón “Escríbenos” al final de la página o al correo de
          atención indicado arriba. Si no quedas satisfecha con nuestra respuesta, puedes acudir a la
          Superintendencia de Industria y Comercio (SIC).
        </p>
      </Section>

      <Section title="Ley aplicable">
        <p>Estos términos se rigen por las leyes de la República de Colombia.</p>
      </Section>
    </PolicyPage>
  );
}
