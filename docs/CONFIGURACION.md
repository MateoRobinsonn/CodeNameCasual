# Configuración de cuentas externas: guía paso a paso

Esta guía es para que la recorras junto con tu mamá, la vendedora y titular del
negocio. Todo lo que tiene que ver con dinero, datos de compradoras y contacto
debe quedar **a nombre de ella**, no del desarrollador.

Cómo usarla: marca cada casilla `[ ]` → `[x]` a medida que avanzan. Donde dice
**verificar**, confirma en la fuente oficial antes de seguir; los proveedores
cambian sus requisitos y pantallas con frecuencia.

Las variables de entorno van en `.env.local` (desarrollo, nunca se sube a git)
y en Vercel → Project → Settings → Environment Variables (pruebas y
producción). Solo las variables que empiezan por `NEXT_PUBLIC_` llegan al
navegador; todas las demás son secretas.

---

## 0. Antes de empezar

- [ ] Correo del negocio creado (por ejemplo, un Gmail exclusivo de la tienda) y con
      acceso de tu mamá. Se usará para Wompi, Resend y avisos de pedidos.
- [ ] Decidir el dominio de la tienda (por ejemplo `intimoycasual.co`) y comprarlo a
      nombre de ella o del negocio.
- [ ] Mientras no existan las llaves de Wompi, la tienda funciona en **modo de pago de
      prueba**: `PAYMENT_PROVIDER=simulated` lleva a la compradora a una página falsa
      de pago en `/pago-simulado`. Sirve para probar todo el flujo, pero **ningún
      pedido de ese modo es un pago real**.

---

## 1. Wompi (pagos)

Documentación oficial: <https://docs.wompi.co/docs/colombia/ambientes-y-llaves/> y <https://docs.wompi.co/docs/colombia/widget-checkout-web/>

### 1.1 Crear la cuenta de comercio a nombre de ella

- [ ] Registrarse en el Dashboard de Comercios: <https://comercios.wompi.co>, con el
      correo del negocio y los datos de **tu mamá** (persona natural) o de su empresa.
- [ ] Completar la vinculación. Normalmente piden (**verificar con Wompi**, los
      requisitos exactos los define Wompi según el tipo de comercio):
  - Documento de identidad de la titular (cédula) o, si es empresa, NIT y certificado
    de existencia y representación legal.
  - RUT.
  - Certificación de la cuenta bancaria donde recibirá el dinero, **a nombre de ella**
    (o de su empresa).
  - Descripción del negocio y de lo que vende, y la URL de la tienda.
- [ ] Preguntar a Wompi si la categoría "lencería y ropa interior" es aceptada sin
      restricciones, y anotar comisiones y tiempos de desembolso.
- [ ] Si Wompi no aprueba la categoría o la vinculación se demora, el código tiene un
      adaptador de pagos (`lib/payments/`) para cambiar a Mercado Pago Checkout Pro o
      Bold. Eso requiere desarrollo adicional.

### 1.2 Llaves de sandbox (pruebas)

Wompi tiene dos ambientes, cada uno con sus propias llaves
(<https://docs.wompi.co/docs/colombia/ambientes-y-llaves/>):

| Llave en Wompi | Prefijo sandbox | Prefijo producción | Variable de entorno |
| --- | --- | --- | --- |
| Llave pública | `pub_test_` | `pub_prod_` | `WOMPI_PUBLIC_KEY` |
| Secreto de integridad | `test_integrity_` | `prod_integrity_` | `WOMPI_INTEGRITY_SECRET` |
| Secreto de eventos | `test_events_` | `prod_events_` | `WOMPI_EVENTS_SECRET` |
| Llave privada | `prv_test_` | `prv_prod_` | `WOMPI_PRIVATE_KEY` (ver nota) |

- [ ] En el dashboard, ir a **Desarrolladores → Secretos para integración técnica**
      (o **Mi cuenta → Secretos para integración técnica**; el nombre del menú puede
      cambiar, **verificar**). Ahí están la llave pública, la privada, el secreto de
      eventos y el secreto de integridad. Asegurarse de estar en modo **sandbox / pruebas**.
- [ ] Copiar los valores a `.env.local` y a Vercel (entornos *Preview* y *Development*):

  ```
  PAYMENT_PROVIDER=wompi
  WOMPI_PUBLIC_KEY=pub_test_...
  WOMPI_INTEGRITY_SECRET=test_integrity_...
  WOMPI_EVENTS_SECRET=test_events_...
  ```

- [ ] **Nota sobre `WOMPI_PRIVATE_KEY`:** configúrala solo si el código de
      `lib/payments/` la usa (revisa `.env.example`) o si la documentación de Wompi la
      exige para consultar transacciones en el servidor. Es la llave más sensible:
      jamás en una variable `NEXT_PUBLIC_`, jamás en el navegador.
- Qué hace cada una: la llave pública identifica el comercio en el checkout; el
  secreto de integridad firma en el servidor el monto y la referencia de cada
  pedido (para que nadie pueda cambiar el precio); el secreto de eventos sirve para
  comprobar que los avisos de pago vienen realmente de Wompi.

### 1.3 URL de eventos (webhook)

- [ ] En el dashboard, en la configuración de eventos, poner la URL:

  ```
  https://<dominio>/api/pagos/wompi
  ```

  Wompi pide una URL de eventos **distinta por ambiente** (una para sandbox y otra para
  producción) (<https://docs.wompi.co/docs/colombia/eventos/>). Para sandbox puedes usar
  la URL de una *preview* o un dominio de pruebas de Vercel; para producción, el
  dominio final.
- [ ] Debe ser HTTPS y responder 200. Si falla, Wompi reintenta unas pocas veces
      (según su documentación, hasta 3 veces en 24 horas), así que no la dejes caída.
- La tienda marca un pedido como pagado **solo** cuando llega un evento válido de
  Wompi con el monto y la referencia correctos. La página de regreso ("pago exitoso")
  es solo informativa.

### 1.4 Probar en sandbox

Datos de prueba oficiales: <https://docs.wompi.co/docs/colombia/datos-de-prueba-en-sandbox/>
(**verificar ahí** antes de probar; estos valores los define Wompi y pueden cambiar).

Según esa página, al momento de escribir esta guía:

- Tarjeta **aprobada**: `4242 4242 4242 4242`; tarjeta **rechazada**:
  `4111 1111 1111 1111`. Cualquier fecha de vencimiento futura y cualquier CVC de 3
  dígitos. Otras tarjetas terminan en estado `ERROR`.
- Nequi: `3991111111` aprueba, `3992222222` rechaza.
- PSE y botón Bancolombia: el sandbox muestra opciones o una página para elegir el
  resultado.

Lista de pruebas:

- [ ] Pago aprobado → el pedido pasa a "pagado", el stock se descuenta una sola vez y
      llega el correo a la vendedora.
- [ ] Pago rechazado → el pedido no se marca pagado y la reserva se libera.
- [ ] Pago pendiente (PSE) → el pedido queda esperando hasta que llegue el evento.
- [ ] Evento repetido (Wompi reenvía el mismo aviso) → no se duplica nada.
- [ ] Dos compras simultáneas de la última unidad → solo una se lleva el producto.

### 1.5 Pasar a producción

- [ ] Cuenta de Wompi aprobada y cuenta bancaria verificada.
- [ ] En Vercel, entorno **Production**, poner las llaves `pub_prod_`,
      `prod_integrity_`, `prod_events_` (y `prv_prod_` si aplica) y
      `PAYMENT_PROVIDER=wompi`. Nunca mezclar llaves de prueba con las de producción.
- [ ] Configurar la URL de eventos de producción en el dashboard.
- [ ] Hacer una compra real pequeña y un reembolso (ver sección 7).

---

## 2. Correo transaccional (Resend)

Documentación: <https://resend.com/docs>

- [ ] Crear una cuenta en <https://resend.com> con el correo del negocio.
- [ ] Agregar y **verificar el dominio** de la tienda: Resend muestra unos registros DNS
      (SPF/DKIM, tipo TXT y MX) que hay que copiar en el proveedor del dominio. Hasta que
      aparezcan como verificados, los correos no salen o caen en spam.
- [ ] Crear una API key con permiso solo de envío ("Sending access").
- [ ] Variables (en `.env.local` y Vercel):

  ```
  EMAIL_PROVIDER=resend
  RESEND_API_KEY=re_...
  EMAIL_FROM="Íntimo y Casual <pedidos@tu-dominio>"
  EMAIL_REPLY_TO=correo-del-negocio@...
  SELLER_NOTIFICATION_EMAIL=correo-donde-tu-mama-recibe-los-avisos@...
  ```

- [ ] Probar: un pedido pagado en sandbox debe generar el aviso a la vendedora; al
      marcarlo como enviado con número de guía, el correo a la compradora.
- Si los correos no salen, el admin del pedido muestra la notificación como pendiente
  o fallida y permite reintentar.

---

## 3. WhatsApp Business

- [ ] Instalar **WhatsApp Business** con un número del negocio (no el personal de tu
      mamá, a menos que ella apruebe publicarlo).
- [ ] Configurar el perfil del negocio, horario y un mensaje de bienvenida.
- [ ] Variable, solo dígitos, con indicativo de país y sin `+`:

  ```
  NEXT_PUBLIC_WHATSAPP_NUMBER=573001234567
  ```

  Mientras esté vacía o tenga un formato inválido, el botón "Escríbenos" no aparece.
  Como es `NEXT_PUBLIC_`, hay que volver a desplegar después de cambiarla.

---

## 4. Inter Rapidísimo (envíos manuales)

No hay integración con la API de la transportadora: todo el despacho lo hace tu
mamá y la tienda solo registra el estado.

Flujo por cada pedido pagado:

1. Llega el correo "Pedido pagado" con el número de pedido y el enlace al admin.
2. En `/admin/pedidos/<pedido>` ver dirección y productos; marcar **Preparando**.
3. Empacar en empaque discreto (sin logos que revelen el contenido).
4. Llevar el paquete a un punto de Inter Rapidísimo o solicitar recogida, y pagar o
   acordar el envío. Guardar la guía.
5. En el admin, escribir el **número de guía** (y el costo real del envío, si se
   quiere llevar la cuenta) y marcar **Enviado**. La compradora recibe un correo con
   la guía y el enlace de rastreo; el sistema evita enviar el correo dos veces.
6. Cuando se confirme la entrega, marcar **Entregado**.

Rastreo:

- La página pública de rastreo es la sección "Sigue tu envío" de
  <https://www.interrapidisimo.com/>. Revisada en diciembre de 2026: **no acepta el
  número de guía en la URL** (el formulario consulta la guía en su servidor y redirige
  con un identificador interno), así que la tienda enlaza esa página y muestra el número
  de guía para copiarlo. **Verificar** de vez en cuando.
- `CARRIER_TRACKING_URL_TEMPLATE`: déjala **vacía**. Solo si Inter Rapidísimo publica
  un enlace que acepte la guía, ponlo con `{guia}` donde va el número, por ejemplo
  `https://ejemplo.interrapidisimo.com/rastreo?guia={guia}` (ejemplo inventado, no
  usar). También puedes pegar un enlace de rastreo a mano en cada pedido.

---

## 5. Tarifas de envío

- [ ] Entrar a `/admin/envios` y crear al menos la tarifa por defecto (`*`), que aplica
      a cualquier departamento sin tarifa propia.
- [ ] Agregar tarifas por departamento si el costo cambia según el destino (por
      ejemplo, más barata en el mismo departamento de origen).
- [ ] Basar las tarifas en lo que realmente cobra Inter Rapidísimo desde la ciudad de
      origen para un paquete típico. La compradora ve el valor antes de pagar, así que
      no se debe prometer una tarifa que no esté confirmada.
- Sin ninguna tarifa configurada, el checkout no deja crear pedidos.

---

## 6. Vercel (hosting)

- [ ] Crear el proyecto en Vercel conectado al repositorio de GitHub. Idealmente el
      equipo/cuenta de Vercel también lo controla el desarrollador, pero el dominio y
      las cuentas de pago son de tu mamá.
- [ ] Variables por entorno (Settings → Environment Variables):

  | Variable | Development / Preview | Production |
  | --- | --- | --- |
  | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | proyecto Supabase de pruebas | proyecto Supabase de producción |
  | `NEXT_PUBLIC_SITE_URL` | URL de la preview | `https://<dominio>` |
  | `ORDER_LINK_SECRET` | uno aleatorio | otro distinto, 32+ caracteres |
  | `PAYMENT_PROVIDER` | `simulated` o `wompi` (sandbox) | `wompi` |
  | `WOMPI_*` | llaves `test` | llaves `prod` |
  | `EMAIL_PROVIDER`, `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`, `SELLER_NOTIFICATION_EMAIL` | pruebas | reales |
  | `NEXT_PUBLIC_WHATSAPP_NUMBER` | opcional | número del negocio |
  | `CARRIER_TRACKING_URL_TEMPLATE` | vacía | vacía (ver sección 4) |
  | `CRON_SECRET` | uno aleatorio | otro distinto |
  | `NEXT_PUBLIC_DEMO_MODE` | `true` si se quiere el catálogo de demostración | `false` |

- [ ] `CRON_SECRET`: un valor aleatorio largo (por ejemplo
      `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`).
      Vercel lo envía como `Authorization: Bearer <CRON_SECRET>` al llamar
      `/api/cron/liberar-reservas`, que libera las reservas de stock vencidas. Revisar en
      Vercel → Cron Jobs que el trabajo aparezca y se ejecute; **verificar** cuántas
      ejecuciones permite el plan contratado.
- [ ] Dominio: Settings → Domains, apuntar el DNS y esperar el certificado HTTPS.
- [ ] Después de cambiar cualquier variable `NEXT_PUBLIC_`, volver a desplegar.

---

## 7. Lista de verificación antes del lanzamiento

- [ ] Revisión de **todas** las políticas (`/politicas/privacidad`, `/politicas/terminos`,
      `/politicas/envios`, `/politicas/pagos`) y de `/preguntas-frecuentes` con un asesor
      jurídico y contable en Colombia; reemplazar cada `[POR COMPLETAR]` y quitar el aviso
      de borrador (`draft` en `app/politicas/_components/policy-page.tsx`).
- [ ] `NEXT_PUBLIC_DEMO_MODE=false` en producción.
- [ ] Productos reales, con fotos propias, tallas, colores, precios y stock correctos;
      productos de ejemplo archivados.
- [ ] Al menos una tarifa de envío configurada.
- [ ] Administradora creada con `npm run bootstrap-admin`, contraseña fuerte y MFA
      activado si está disponible.
- [ ] Llaves de producción de Wompi, URL de eventos de producción y Resend con dominio
      verificado.
- [ ] Prueba en un Android real (Chrome) y en un portátil: catálogo, carrito, checkout,
      regreso del pago y página del pedido.
- [ ] **Compra real pequeña** con aprobación de tu mamá: verificar que el pedido queda
      pagado, que llega el correo, que el dinero aparece en Wompi; luego hacer el
      **reembolso** desde Wompi y marcar el pedido como reembolsado.
- [ ] Copias de seguridad de la base de datos activas en Supabase.

---

## 8. Decisiones pendientes con la vendedora

Tomadas de la sección "Decisions to confirm before live payments" de `AGENTS.md`:

- [ ] Identidad legal del comercio (persona natural o empresa), cuenta bancaria,
      elegibilidad en Wompi para este catálogo, comisiones y tiempos de desembolso.
- [ ] Ciudad de origen de los envíos, cobertura, valor del envío que se cobra en el
      checkout, tipo de empaque y si lleva los paquetes al punto o pide recogida.
- [ ] Cuenta de WhatsApp Business (o Messenger), correo/teléfono donde recibe los avisos,
      si las compradoras reciben correo o también SMS, y el proveedor de correo.
- [ ] Catálogo de productos, tallas, política de cambios y devoluciones para prendas
      íntimas, datos de contacto del negocio, marca y fotos.
- [ ] Impuestos, facturación (¿factura electrónica?) y cumplimiento de protección de datos
      con un asesor colombiano. El código no define reglas legales ni tributarias.
- [ ] Nombre que aparece como remitente en la guía y plazo de despacho que se promete.
