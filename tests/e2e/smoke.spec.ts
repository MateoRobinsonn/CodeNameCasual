import { test, expect, type Page } from "@playwright/test";

// Page-stability smoke tests: every buyer-facing page must load, render its
// header/heading/footer, throw no browser errors and fit a phone screen.
// They never place orders or touch the admin's data.

const PUBLIC_PAGES = [
  { path: "/", heading: "Lencería pensada para ti" },
  { path: "/productos", heading: "Catálogo" },
  { path: "/productos?q=encaje&categoria=Conjuntos&orden=precio-asc", heading: "Catálogo" },
  { path: "/productos?q=zzzz-nada&orden=no-valido", heading: "Catálogo" },
  { path: "/carrito", heading: "Carrito" },
  { path: "/finalizar-compra", heading: "Finalizar compra" },
  { path: "/politicas/privacidad", heading: "Política de privacidad" },
  { path: "/politicas/terminos", heading: "Términos y condiciones" },
  { path: "/politicas/envios", heading: "Envíos, cambios y devoluciones" },
  { path: "/politicas/pagos", heading: "Pagos" },
  { path: "/preguntas-frecuentes", heading: "Preguntas frecuentes" },
];

/** Collects uncaught exceptions and console errors (e.g. failed image loads). */
function collectBrowserErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  return errors;
}

for (const { path, heading } of PUBLIC_PAGES) {
  test(`${path} renders without errors`, async ({ page }) => {
    const errors = collectBrowserErrors(page);

    const response = await page.goto(path);
    expect(response?.status(), "HTTP status").toBeLessThan(400);

    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page.getByRole("link", { name: /Íntimo y Casual/ }).first()).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();

    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, "page scrolls sideways").toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test("unknown product returns the 404 page", async ({ page }) => {
  const response = await page.goto("/productos/no-existe-este-producto");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("link", { name: "Ver catálogo" })).toBeVisible();
});

test("order page without its private token is a 404", async ({ page }) => {
  const response = await page.goto("/pedido/IYC-000001");
  expect(response?.status()).toBe(404);
});

test("admin area never errors for signed-out visitors", async ({ page }) => {
  const response = await page.goto("/admin");
  expect(response?.status()).toBeLessThan(500);
  // Either the sign-in form (Supabase configured) or the setup notice (CI).
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("responses carry the security headers", async ({ request }) => {
  const response = await request.get("/");
  const headers = response.headers();
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  const csp = headers["content-security-policy"];
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toMatch(/form-action 'self' https:\/\/checkout\.wompi\.co/);
});

test("a product can be added to the cart", async ({ page }) => {
  await page.goto("/productos");
  const firstProduct = page.locator('main a[href^="/productos/"]').first();
  test.skip((await firstProduct.count()) === 0, "No published products (CI runs without Supabase).");

  await firstProduct.click();
  const addButton = page.getByRole("button", { name: "Agregar al carrito" });
  test.skip(!(await addButton.isEnabled()), "First product is out of stock.");
  await addButton.click();
  await expect(page.getByRole("button", { name: /Agregado/ })).toBeVisible();

  await page.getByRole("link", { name: /Carrito/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Carrito" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Continuar" })).toBeVisible();
});

test("policy pages show the draft notice and the footer links to them", async ({ page }) => {
  for (const path of ["/politicas/privacidad", "/politicas/terminos", "/politicas/envios", "/politicas/pagos"]) {
    await page.goto(path);
    await expect(page.getByRole("note").filter({ hasText: "Borrador para revisión" })).toBeVisible();
  }
  const footer = page.getByRole("contentinfo");
  await footer.getByRole("link", { name: "Preguntas frecuentes" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Preguntas frecuentes" })).toBeVisible();
});

test("FAQ answers open on tap", async ({ page }) => {
  await page.goto("/preguntas-frecuentes");
  const question = page.getByText("¿Se nota qué hay en el paquete?");
  await question.click();
  await expect(page.getByText(/Enviamos en empaque sin logos/)).toBeVisible();
});

test("payment webhook rejects unsigned events", async ({ request }) => {
  const response = await request.post("/api/pagos/wompi", {
    data: {
      event: "transaction.updated",
      data: { transaction: { id: "1", reference: "iyc_x", status: "APPROVED", amount_in_cents: 1, currency: "COP" } },
      signature: { properties: ["transaction.id"], checksum: "00" },
      timestamp: 1,
    },
  });
  // 401 with Wompi configured (bad checksum), 503 without it (CI). Never 2xx.
  expect([401, 503]).toContain(response.status());
});

test("reservation cron requires its secret", async ({ request }) => {
  const response = await request.get("/api/cron/liberar-reservas", {
    headers: { authorization: "Bearer wrong-secret" },
  });
  expect(response.status()).toBe(401);
});

test("simulated checkout without a signed link is a 404", async ({ page }) => {
  const response = await page.goto("/pago-simulado?ref=iyc_x&amount=100&back=/&exp=99999999999999&sig=nope");
  expect(response?.status()).toBe(404);
});

test("catalog search is URL-driven and shows an empty state when nothing matches", async ({ page }) => {
  await page.goto("/productos");
  const search = page.getByRole("searchbox", { name: "Buscar productos" });
  await search.fill("zzzz-no-existe");
  await search.press("Enter");
  await expect(page).toHaveURL(/[?&]q=zzzz-no-existe/);
  await expect(search).toHaveValue("zzzz-no-existe");
  // "No results" when the catalog has products, "coming soon" when it's empty (CI).
  await expect(page.getByText(/No encontramos productos|Pronto publicaremos/)).toBeVisible();
  await expect(page.locator('main a[href^="/productos/"]')).toHaveCount(0);
});

test("catalog category chips and sort links filter through the URL", async ({ page }) => {
  await page.goto("/productos");
  const nav = page.getByRole("navigation", { name: "Categorías" });
  test.skip((await nav.count()) === 0, "No categories (CI runs without Supabase).");

  const chip = nav.getByRole("link").nth(1);
  const category = (await chip.textContent())?.trim() ?? "";
  await chip.click();
  await expect(page).toHaveURL(/[?&]categoria=/);
  await expect(nav.getByRole("link", { name: category, exact: true })).toHaveAttribute("aria-current", "page");
  const cards = page.locator('main a[href^="/productos/"]');
  await expect(cards.first()).toBeVisible();

  await page.getByRole("link", { name: "Menor precio" }).click();
  await expect(page).toHaveURL(/orden=precio-asc/);
  await expect(page).toHaveURL(/[?&]categoria=/);
});

test("product page shows details, size guide and discreet packaging note", async ({ page }) => {
  await page.goto("/productos");
  const firstProduct = page.locator('main a[href^="/productos/"]').first();
  test.skip((await firstProduct.count()) === 0, "No published products (CI runs without Supabase).");

  const errors = collectBrowserErrors(page);
  await firstProduct.click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Empaque discreto, sin marcas del contenido")).toBeVisible();

  const sizeGuide = page.getByText("Guía de tallas", { exact: true });
  if (await sizeGuide.count()) {
    await sizeGuide.click();
    await expect(page.getByRole("table")).toBeVisible();
  }

  expect(await page.locator('meta[property="og:title"]').getAttribute("content")).toBeTruthy();
  await page.waitForLoadState("networkidle");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "page scrolls sideways").toBeLessThanOrEqual(0);
  // Seed photos may not be in Storage yet (before `npm run seed:images`);
  // those fall back to the line-art placeholder and aren't page errors.
  expect(errors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
});
