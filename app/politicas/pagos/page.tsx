import type { Metadata } from "next";
import { AdvisorNote, List, Pending, PolicyPage, Section } from "../_components/policy-page";

export const metadata: Metadata = {
  title: "Pagos · Íntimo y Casual",
  description: "Cómo se pagan los pedidos en Íntimo y Casual: checkout seguro de Wompi.",
};

export default function PaymentsPolicyPage() {
  return (
    <PolicyPage
      path="/politicas/pagos"
      title="Pagos"
      updated="borrador, diciembre de 2026"
      intro={
        <p>
          Pagas en la página segura de Wompi, una pasarela de pagos colombiana. La tienda nunca ve
          ni guarda los datos de tu tarjeta o de tu cuenta bancaria.
        </p>
      }
    >
      <Section title="Cómo funciona">
        <List>
          <li>
            Al confirmar tu pedido ves el subtotal, el envío y el total en pesos colombianos (COP).
          </li>
          <li>
            Te llevamos a la página de pago de Wompi (checkout.wompi.co). Allí eliges el medio de
            pago y completas el pago.
          </li>
          <li>
            Wompi nos avisa directamente si el pago fue aprobado, rechazado o quedó pendiente. Tu
            pedido se confirma solo cuando Wompi aprueba el pago, y te enviamos un correo.
          </li>
          <li>
            Mientras pagas, reservamos tus productos durante 30 minutos. Si el pago no se completa,
            la reserva se libera y puedes intentarlo de nuevo.
          </li>
        </List>
      </Section>

      <Section title="Medios de pago">
        <p>
          Los medios disponibles son los que Wompi muestre en su página de pago para esta tienda (por
          ejemplo tarjetas, PSE, Nequi o botón Bancolombia).
        </p>
        <p>
          Medios habilitados: <Pending>confirmar con la cuenta de Wompi de la vendedora</Pending>
        </p>
      </Section>

      <Section title="Tus datos de pago están protegidos">
        <p>
          Íntimo y Casual no recibe, no ve y no guarda números de tarjeta, fechas de vencimiento,
          códigos de seguridad (CVV) ni claves bancarias. Esa información la manejas directamente
          con Wompi. Nosotros solo recibimos la referencia del pago, el valor y su estado.
        </p>
      </Section>

      <Section title="Pagos pendientes o rechazados">
        <List>
          <li>
            Algunos medios (por ejemplo PSE) pueden tardar en confirmarse. Puedes ver el estado en el
            enlace de tu pedido que te enviamos por correo.
          </li>
          <li>
            Si el pago es rechazado no se hace ningún cobro y el pedido no se despacha. Puedes
            intentarlo de nuevo.
          </li>
          <li>
            Si ves un cobro pero tu pedido no aparece como pagado, escríbenos con tu número de pedido
            antes de pagar otra vez.
          </li>
        </List>
      </Section>

      <Section title="Reembolsos">
        <p>
          Cuando corresponde un reembolso (por ejemplo, un pedido cancelado o una devolución
          aceptada), lo hacemos por el mismo medio de pago a través de Wompi. El tiempo en que lo
          veas reflejado depende de tu banco o entidad.
        </p>
        <AdvisorNote>
          confirmar el procedimiento y los plazos de reembolso y de reversión del pago que aplican a
          las ventas en línea.
        </AdvisorNote>
      </Section>

      <Section title="Quién recibe el pago">
        <p>
          Los pagos los recibe directamente la vendedora, titular de la cuenta de comercio en Wompi:{" "}
          <Pending>nombre legal de la vendedora o razón social</Pending>.
        </p>
      </Section>
    </PolicyPage>
  );
}
