import type { Metadata } from "next";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { AdvisorNote, List, Pending, PolicyPage, Section } from "../_components/policy-page";

export const metadata: Metadata = {
  title: "Política de privacidad · Íntimo y Casual",
  description: "Cómo tratamos tus datos personales cuando compras en Íntimo y Casual.",
};

export default function PrivacyPolicyPage() {
  return (
    <PolicyPage
      path="/politicas/privacidad"
      title="Política de privacidad"
      updated="borrador, diciembre de 2026"
      intro={
        <p>
          En Íntimo y Casual cuidamos tu información tanto como tu compra. Esta política explica qué
          datos personales pedimos, para qué los usamos, con quién los compartimos y cómo puedes
          ejercer tus derechos como titular de esos datos.
        </p>
      }
    >
      <Section title="Responsable del tratamiento">
        <List>
          <li>
            Nombre o razón social: <Pending>nombre legal de la vendedora o del negocio</Pending>
          </li>
          <li>
            Documento: <Pending>NIT o cédula de ciudadanía</Pending>
          </li>
          <li>
            Dirección: <Pending>dirección de contacto del negocio</Pending>
          </li>
          <li>
            Correo para asuntos de datos personales: <Pending>correo del negocio</Pending>
          </li>
          <li>
            Teléfono / WhatsApp del negocio: <Pending>número de WhatsApp Business</Pending>
          </li>
        </List>
      </Section>

      <Section title="Marco legal">
        <p>
          Tratamos los datos personales de acuerdo con el régimen colombiano de protección de datos
          personales (habeas data), principalmente la Ley 1581 de 2012 y sus normas reglamentarias.
        </p>
        <AdvisorNote>
          confirmar las obligaciones que aplican a este negocio (por ejemplo, si debe inscribir bases
          de datos ante la Superintendencia de Industria y Comercio), el texto de la autorización que
          acepta la compradora al pagar y los plazos de respuesta a consultas y reclamos.
        </AdvisorNote>
      </Section>

      <Section title="Qué datos recogemos y para qué">
        <p>Solo pedimos lo necesario para entregarte tu pedido y atenderte:</p>
        <List>
          <li>
            <strong>Nombre y celular:</strong> para la guía de envío y para que la transportadora
            pueda contactarte si hace falta.
          </li>
          <li>
            <strong>Correo electrónico:</strong> para enviarte la confirmación del pedido, el número
            de guía y el enlace para consultar el estado.
          </li>
          <li>
            <strong>Departamento, municipio, dirección e indicaciones de entrega:</strong> para
            calcular el envío y despachar el paquete.
          </li>
          <li>
            <strong>Productos, tallas, colores, valores y estado del pedido y del pago:</strong> para
            preparar el pedido, atender cambios o reclamos y llevar nuestras cuentas.
          </li>
        </List>
        <p>
          No pedimos tu número de documento, fecha de nacimiento ni otros datos que no necesitemos.
          No usamos tus datos para publicidad sin tu autorización.
        </p>
      </Section>

      <Section title="Pagos: no vemos tu tarjeta">
        <p>
          El pago se hace en la página segura de Wompi. Íntimo y Casual nunca recibe ni guarda
          números de tarjeta, códigos de seguridad (CVV) ni claves bancarias. Wompi nos informa
          únicamente el resultado del pago (aprobado, rechazado o pendiente), su referencia y el
          valor. Los datos que entregas directamente a Wompi se rigen por sus propias políticas.
        </p>
      </Section>

      <Section title="Con quién compartimos tus datos">
        <p>Solo con quienes necesitamos para completar tu compra:</p>
        <List>
          <li>
            <strong>Inter Rapidísimo</strong> (transportadora): nombre, celular, municipio y
            dirección, que van en la guía del paquete.
          </li>
          <li>
            <strong>Wompi</strong> (pasarela de pagos): la referencia y el valor del pedido.
          </li>
          <li>
            <strong>Proveedores tecnológicos</strong> que alojan la tienda, la base de datos y el
            envío de correos, que procesan la información por cuenta nuestra.
          </li>
        </List>
        <p>No vendemos ni alquilamos tus datos personales.</p>
        <AdvisorNote>
          algunos proveedores tecnológicos (alojamiento web, base de datos y correo) pueden guardar
          la información fuera de Colombia. Confirmar cómo informarlo y qué requisitos aplican a esa
          transferencia o transmisión internacional.
        </AdvisorNote>
      </Section>

      <Section title="Cuánto tiempo guardamos tus datos">
        <p>
          Guardamos los datos de cada pedido mientras sean necesarios para entregarlo, atender
          garantías, cambios o reclamos, y cumplir obligaciones contables y tributarias. Después, los
          eliminamos o los anonimizamos.
        </p>
        <p>
          Plazo de conservación: <Pending>plazo definido con el asesor contable y jurídico</Pending>
        </p>
      </Section>

      <Section title="Tus derechos">
        <p>Como titular de tus datos puedes, entre otros:</p>
        <List>
          <li>Conocer, actualizar y corregir tus datos personales.</li>
          <li>Saber para qué los usamos y pedir prueba de la autorización que nos diste.</li>
          <li>
            Pedir que eliminemos tus datos o revocar tu autorización, cuando no exista un deber legal
            o contractual de conservarlos.
          </li>
          <li>
            Presentar quejas ante la Superintendencia de Industria y Comercio (SIC) si consideras que
            no hemos respetado tus derechos.
          </li>
        </List>
        <p>
          Para ejercerlos, escríbenos al correo indicado arriba o por WhatsApp, indicando tu nombre,
          tu número de pedido y lo que necesitas. Te responderemos dentro de los plazos que fija la
          ley.
        </p>
        <WhatsAppButton message="Hola, quiero hacer una consulta sobre mis datos personales." />
      </Section>

      <Section title="Navegación, carrito y cookies">
        <p>
          Tu carrito se guarda solo en tu navegador (almacenamiento local de tu dispositivo) para que
          no lo pierdas al cerrar la página; no lo recibimos hasta que confirmas la compra. No usamos
          cookies de publicidad ni herramientas de seguimiento de terceros. El panel de
          administración usa cookies técnicas de inicio de sesión solo para la vendedora.
        </p>
      </Section>

      <Section title="Discreción">
        <p>
          Sabemos que compras algo personal. Los correos que te enviamos tienen asuntos neutros, el
          paquete va sin marcas que revelen su contenido y el enlace para consultar tu pedido es
          privado: solo funciona con el código que te llega por correo.
        </p>
      </Section>

      <Section title="Cambios a esta política">
        <p>
          Si cambiamos esta política publicaremos la nueva versión en esta página con su fecha de
          actualización.
        </p>
      </Section>
    </PolicyPage>
  );
}
