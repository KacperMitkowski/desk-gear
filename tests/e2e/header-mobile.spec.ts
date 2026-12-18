import { expect, test } from "@playwright/test"

// Najwęższy popularny telefon: gość widzi w nagłówku wszystkie przyciski, razem z przełącznikiem języka.
test.use({ viewport: { width: 360, height: 740 } })

test("on a phone the guest header fits the screen without horizontal scrolling", async ({
  page,
}) => {
  await page.goto("/")

  const login = page.getByRole("banner").getByRole("link", { name: "Zaloguj się" })
  await expect(login).toBeInViewport({ ratio: 1 })
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
})
