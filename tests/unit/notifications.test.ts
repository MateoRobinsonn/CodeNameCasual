// Unit tests for order emails: templates, provider choice, Resend adapter and
// claim rules. Runs with Node's built-in test runner and type stripping, no
// extra dependencies: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderTemplate, type TemplateOrder } from "../../lib/notifications/templates.ts";
import {
  ConsoleEmailSender,
  ResendEmailSender,
  getEmailSender,
  isPlausibleEmail,
  resolveEmailSender,
} from "../../lib/notifications/senders.ts";
import { decideClaim, STALE_CLAIM_MINUTES } from "../../lib/notifications/claim.ts";
import type { NotificationTemplate } from "../../lib/notifications/types.ts";

const links = {
  orderStatusUrl: "https://tienda.example.co/pedido/IYC-1001?t=abc123",
  adminOrderUrl: "https://tienda.example.co/admin/pedidos/0b6c2a4e-0000-4000-8000-000000000001",
};

function order(overrides: Partial<TemplateOrder> = {}): TemplateOrder {
  return {
    id: "0b6c2a4e-0000-4000-8000-000000000001",
    order_number: "IYC-1001",
    buyer_name: "Ana María Pérez",
    buyer_email: "ana@example.com",
    subtotal_cop_minor: 12_000_000,
    shipping_cop_minor: 1_500_000,
    total_cop_minor: 13_500_000,
    items: [
      { product_name: "Brasier de encaje Rosa", size: "34B", color: "Negro", quantity: 2, price_cop_minor: 4_500_000 },
      { product_name: "Panty tanga algodón", size: "M", color: "Vino", quantity: 1, price_cop_minor: 3_000_000 },
    ],
    shipment: { guide_number: "240012345678", tracking_url: "https://rastreo.example.co/?guia=240012345678" },
    ...overrides,
  };
}

const TEMPLATES: NotificationTemplate[] = ["order_confirmed", "order_shipped", "seller_order_paid"];

function preheader(html: string) {
  const match = /<div style="display:none[^"]*">([^<]*)<\/div>/.exec(html);
  assert.ok(match, "preheader present");
  return match[1];
}

test("buyer name and product names are HTML-escaped", () => {
  const evil = order({
    buyer_name: `<script>alert("x")</script> <img src=x onerror=alert(1)>`,
    items: [{ product_name: `<b onmouseover="steal()">Top</b>`, size: "M", color: "<i>Rojo</i>", quantity: 1, price_cop_minor: 100 }],
  });
  for (const template of TEMPLATES) {
    const { html } = renderTemplate(template, evil, links);
    assert.ok(!html.includes("<script"), `${template}: no raw <script>`);
    assert.ok(!html.includes("<img"), `${template}: no raw <img>`);
    assert.ok(!html.includes("<b onmouseover"), `${template}: no raw product markup`);
    assert.ok(!html.includes("<i>Rojo"), `${template}: no raw color markup`);
    if (template !== "order_shipped") {
      assert.ok(html.includes("&lt;b onmouseover=&quot;steal()&quot;&gt;Top&lt;/b&gt;"), `${template}: product escaped`);
    }
  }
  const confirmed = renderTemplate("order_confirmed", evil, links).html;
  assert.ok(confirmed.includes("&lt;script&gt;"), "buyer name shown escaped");
});

test("seller email leaves out the buyer's address, phone, name and email", () => {
  const withContact = {
    ...order(),
    buyer_phone: "3001234567",
    buyer_address: "Calle 10 # 43-21 Apto 502",
    buyer_municipality: "Envigado",
  } as TemplateOrder;
  const { html, text, subject } = renderTemplate("seller_order_paid", withContact, links);
  for (const secret of ["3001234567", "Calle 10", "Envigado", "Ana", "Pérez", "ana@example.com"]) {
    assert.ok(!html.includes(secret), `html must not contain ${secret}`);
    assert.ok(!text.includes(secret), `text must not contain ${secret}`);
  }
  assert.equal(subject, "Nuevo pedido pagado IYC-1001");
  // What she does need: order number, items, sizes, colors, quantities, total, admin link.
  for (const needed of ["IYC-1001", "Brasier de encaje Rosa", "Talla 34B", "Color Negro", "2 × Brasier", links.adminOrderUrl]) {
    assert.ok(text.includes(needed), `text should include ${needed}`);
  }
  assert.ok(html.includes(links.adminOrderUrl));
  assert.match(text, /Total: \$\s?135\.000/);
});

test("subjects and inbox previews are discreet", () => {
  const forbidden =
    /lencer|brasier|\bbra\b|bralette|panty|panties|tanga|hilo|cachetero|ropa interior|interior|[íi]ntim|sexy|encaje|body|sost[eé]n|calz[oó]n|boxer/i;
  for (const template of TEMPLATES) {
    const { subject, html } = renderTemplate(template, order(), links);
    assert.doesNotMatch(subject, forbidden, `${template} subject: ${subject}`);
    assert.doesNotMatch(preheader(html), forbidden, `${template} preview`);
    assert.ok(subject.includes("IYC-1001"), `${template} subject names the order`);
  }
  assert.equal(renderTemplate("order_confirmed", order(), links).subject, "Pedido IYC-1001 confirmado");
  assert.equal(renderTemplate("order_shipped", order(), links).subject, "Pedido IYC-1001 enviado");
});

test("shipped email includes the guide number and tracking link", () => {
  const { html, text } = renderTemplate("order_shipped", order(), links);
  assert.ok(html.includes("240012345678"));
  assert.ok(text.includes("Número de guía (Inter Rapidísimo): 240012345678"));
  assert.ok(html.includes('href="https://rastreo.example.co/?guia=240012345678"'));
  assert.ok(text.includes("https://rastreo.example.co/?guia=240012345678"));
  assert.ok(html.includes(links.orderStatusUrl.replace(/&/g, "&amp;")));
  assert.ok(text.includes(links.orderStatusUrl));
});

test("shipped email without a tracking link points to Inter Rapidísimo", () => {
  const { html, text } = renderTemplate(
    "order_shipped",
    order({ shipment: { guide_number: "999888", tracking_url: null } }),
    links,
  );
  assert.ok(text.includes("999888"));
  assert.match(text, /consultar el estado del envío con este número de guía en la página de Inter Rapidísimo/);
  assert.ok(!html.includes("Rastrear mi envío"));
});

test("unsafe tracking links are dropped", () => {
  const { html, text } = renderTemplate(
    "order_shipped",
    order({ shipment: { guide_number: "999888", tracking_url: "javascript:alert(1)" } }),
    links,
  );
  assert.ok(!html.includes("javascript:"));
  assert.ok(!text.includes("javascript:"));
});

test("order confirmation lists items, totals, next steps and the private link", () => {
  const { html, text } = renderTemplate("order_confirmed", order(), links);
  assert.ok(text.startsWith("¡Hola, Ana!"));
  assert.ok(text.includes("- 2 × Brasier de encaje Rosa (Talla 34B · Color Negro)"));
  assert.match(text, /Envío: \$\s?15\.000/);
  assert.match(text, /Total: \$\s?135\.000/);
  assert.ok(text.includes("Inter Rapidísimo"));
  assert.ok(text.includes("número de guía"));
  assert.ok(text.includes(`Ver mi pedido: ${links.orderStatusUrl}`));
  assert.ok(html.startsWith("<!DOCTYPE html>"));
  assert.ok(html.includes('<meta name="viewport"'));
  assert.ok(html.includes('lang="es-CO"'));
});

// ---------------------------------------------------------------------------
// Provider choice
// ---------------------------------------------------------------------------

test("getEmailSender picks the provider from the environment", () => {
  const resend = { RESEND_API_KEY: "re_test", EMAIL_FROM: "Íntimo y Casual <pedidos@example.co>" };
  assert.equal(getEmailSender({ NODE_ENV: "production" }), null, "nothing configured in production");
  assert.equal(resolveEmailSender({ NODE_ENV: "production" }).reason, "Proveedor de correo no configurado");
  assert.equal(getEmailSender({ NODE_ENV: "development" })?.name, "console", "dev falls back to console");
  assert.equal(getEmailSender({ NODE_ENV: "test" }), null);
  assert.equal(getEmailSender({ NODE_ENV: "production", EMAIL_PROVIDER: "console" })?.name, "console");
  assert.equal(getEmailSender({ NODE_ENV: "production", ...resend })?.name, "resend", "auto: key set");
  assert.equal(getEmailSender({ NODE_ENV: "development", ...resend })?.name, "resend");
  assert.equal(getEmailSender({ NODE_ENV: "production", EMAIL_PROVIDER: "resend", ...resend })?.name, "resend");
  assert.equal(getEmailSender({ NODE_ENV: "development", EMAIL_PROVIDER: "resend" }), null, "explicit resend never falls back");
  assert.match(resolveEmailSender({ EMAIL_PROVIDER: "resend" }).reason ?? "", /RESEND_API_KEY/);
  assert.match(resolveEmailSender({ RESEND_API_KEY: "re_test" }).reason ?? "", /EMAIL_FROM/);
  assert.match(resolveEmailSender({ RESEND_API_KEY: "re_test", EMAIL_FROM: "not an email" }).reason ?? "", /EMAIL_FROM/);
  assert.match(resolveEmailSender({ ...resend, EMAIL_REPLY_TO: "nope" }).reason ?? "", /EMAIL_REPLY_TO/);
  assert.match(resolveEmailSender({ EMAIL_PROVIDER: "sendgrid" }).reason ?? "", /no es válido/);
  assert.equal(getEmailSender({ RESEND_API_KEY: "re_test", EMAIL_FROM: "pedidos@example.co" })?.name, "resend");
});

test("isPlausibleEmail", () => {
  assert.ok(isPlausibleEmail("ventas@tienda.co"));
  for (const bad of ["", "ventas", "ventas@", "a@b", "a b@c.co", "a@b.co, c@d.co", "<a@b.co>"]) {
    assert.ok(!isPlausibleEmail(bad), bad);
  }
});

// ---------------------------------------------------------------------------
// Resend adapter (fetch mocked; nothing leaves the machine)
// ---------------------------------------------------------------------------

const message = { to: "ana@example.com", subject: "Pedido IYC-1001 confirmado", text: "hola", html: "<p>hola</p>" };

test("ResendEmailSender posts the documented request and returns the id", async () => {
  let call: { url: string; init: RequestInit } | undefined;
  const sender = new ResendEmailSender({
    apiKey: "re_secret",
    from: "Íntimo y Casual <pedidos@example.co>",
    replyTo: "ventas@example.co",
    fetch: (async (url: string, init: RequestInit) => {
      call = { url, init };
      return Response.json({ id: "49a3999c-0ce1-4ea6-ab68-afcd6dc2e794" });
    }) as typeof fetch,
  });
  const result = await sender.send({ ...message, idempotencyKey: "iyc-notification-x-1" });
  assert.equal(result.providerMessageId, "49a3999c-0ce1-4ea6-ab68-afcd6dc2e794");
  assert.ok(call);
  assert.equal(call.url, "https://api.resend.com/emails");
  assert.equal(call.init.method, "POST");
  const headers = call.init.headers as Record<string, string>;
  assert.equal(headers.Authorization, "Bearer re_secret");
  assert.equal(headers["Content-Type"], "application/json");
  assert.equal(headers["Idempotency-Key"], "iyc-notification-x-1");
  assert.ok(call.init.signal, "request has a timeout signal");
  assert.deepEqual(JSON.parse(String(call.init.body)), {
    from: "Íntimo y Casual <pedidos@example.co>",
    to: ["ana@example.com"],
    subject: message.subject,
    html: message.html,
    text: message.text,
    reply_to: "ventas@example.co",
  });
});

test("ResendEmailSender turns error responses into a useful message without the key", async () => {
  const sender = new ResendEmailSender({
    apiKey: "re_secret",
    from: "pedidos@example.co",
    fetch: (async () =>
      Response.json(
        { statusCode: 403, name: "validation_error", message: "The example.co domain is not verified." },
        { status: 403 },
      )) as typeof fetch,
  });
  await assert.rejects(sender.send(message), (error: Error) => {
    assert.equal(error.message, "Resend respondió 403 (validation_error): The example.co domain is not verified.");
    assert.ok(!error.message.includes("re_secret"));
    return true;
  });

  const html500 = new ResendEmailSender({
    apiKey: "re_secret",
    from: "pedidos@example.co",
    fetch: (async () => new Response("<html>oops</html>", { status: 502, statusText: "Bad Gateway" })) as typeof fetch,
  });
  await assert.rejects(html500.send(message), /Resend respondió 502: Bad Gateway/);
});

test("ResendEmailSender times out", async () => {
  const sender = new ResendEmailSender({
    apiKey: "re_secret",
    from: "pedidos@example.co",
    timeoutMs: 20,
    fetch: ((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      })) as typeof fetch,
  });
  await assert.rejects(sender.send(message), /Resend no respondió/);
});

test("ConsoleEmailSender logs the email and returns a console id", async () => {
  const lines: string[] = [];
  const { providerMessageId } = await new ConsoleEmailSender((t) => lines.push(t)).send(message);
  assert.match(providerMessageId, /^console:[0-9a-f-]{36}$/);
  assert.ok(lines[0].includes("Asunto: Pedido IYC-1001 confirmado"));
  assert.ok(lines[0].includes("hola"));
});

// ---------------------------------------------------------------------------
// Claim rules
// ---------------------------------------------------------------------------

test("claim rules: sent, in progress, stale sending, retry after failure", () => {
  const now = new Date("2026-12-16T15:00:00Z");
  const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000).toISOString();
  const row = { id: "n1", attempts: 1, updated_at: minutesAgo(1) };

  assert.deepEqual(decideClaim({ ...row, status: "sent" }, now), { action: "already_sent" });
  assert.deepEqual(decideClaim({ ...row, status: "sending" }, now), { action: "in_progress" });
  assert.deepEqual(
    decideClaim({ ...row, status: "sending", updated_at: minutesAgo(STALE_CLAIM_MINUTES - 1) }, now),
    { action: "in_progress" },
  );

  const stale = decideClaim({ ...row, status: "sending", updated_at: minutesAgo(STALE_CLAIM_MINUTES + 1) }, now);
  assert.equal(stale.action, "reclaim_stale");
  // Reuses the crashed attempt's key so the provider can drop a duplicate.
  assert.equal(stale.action === "reclaim_stale" && stale.idempotencyKey, "iyc-notification-n1-1");
  assert.equal(stale.action === "reclaim_stale" && stale.staleBefore, minutesAgo(STALE_CLAIM_MINUTES));

  assert.deepEqual(decideClaim({ ...row, status: "failed" }, now), {
    action: "claim",
    idempotencyKey: "iyc-notification-n1-2",
  });
  assert.deepEqual(decideClaim({ ...row, attempts: 0, status: "pending" }, now), {
    action: "claim",
    idempotencyKey: "iyc-notification-n1-1",
  });
});
