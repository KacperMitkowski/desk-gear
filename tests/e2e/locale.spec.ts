import { expect, test } from "@playwright/test"

// Pierwsza wizyta: bez ciasteczka języka (konfiguracja Playwright daje domyślnie `__dg_locale=pl`) i z `Accept-Language: en`.
test.use({
  storageState: { cookies: [], origins: [] },
  extraHTTPHeaders: { "Accept-Language": "en" },
})

test("first visit with Accept-Language en shows the shop in English without saving a cookie", async ({
  page,
  context,
}) => {
  await page.goto("/")

  // R15: teksty nagłówka i strony głównej po angielsku.
  await expect(page.getByRole("heading", { name: "DESKGEAR" })).toBeVisible()
  await expect(page.getByRole("banner").getByRole("link", { name: "Keyboards" })).toBeVisible()
  await expect(page.getByRole("main").getByText("Under construction")).toBeVisible()
  await expect(page.getByRole("main").getByRole("link", { name: "Browse products" })).toBeVisible()

  // R11.1: język dokumentu.
  await expect(page.locator("html")).toHaveAttribute("lang", "en")

  // R7: adres bez prefiksu języka.
  expect(new URL(page.url()).pathname).toBe("/")

  // R3: wykrycie z nagłówka niczego nie zapisuje.
  const cookies = await context.cookies()
  expect(cookies.map((cookie) => cookie.name)).not.toContain("__dg_locale")
})
